import { useEffect, useRef, useState } from 'react';
import { reducedMotion, tick as sound } from './settings';

// v17's pill rail, with the desktop and mobile scrubbers sharing one scroll owner.
export default function StudyNavigator({ reader, contents }) {
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 768px)').matches);
  const [phase, setPhase] = useState('hidden');
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(null);
  const [pressed, setPressed] = useState(false);
  const track = useRef(null);
  const drag = useRef(null);
  const moved = useRef(false);
  const animation = useRef(0);
  const positions = useRef([]);
  const prefix = mobile ? 'projects-nav-m' : 'projects-nav';
  const sounded = useRef(0);

  // Scrubbing the rail ticks once per section passed, the same tick as dragging a pill switch.
  // Reading down the page moves the rail too, and that stays silent.
  useEffect(() => {
    if (drag.current && moved.current && active !== sounded.current) sound('pass');
    sounded.current = active;
  }, [active]);

  useEffect(() => {
    const media = matchMedia('(max-width: 768px)');
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    const pane = reader.current;
    const elements = contents.map(({ id }) => document.getElementById(id));
    const article = pane.querySelector('article');
    const end = pane.querySelector('footer');
    const offset = mobile ? 88 : 110;
    const pills = [...track.current.querySelectorAll('[data-pill]')];
    let raf = 0;
    function paint() {
      raf = 0;
      const y = pane.scrollTop;
      const top = pane.getBoundingClientRect().top;
      const height = pane.clientHeight;
      const tops = elements.map(el => Math.max(0, el.getBoundingClientRect().top - top + y - offset));
      positions.current = tops;
      let index = Math.max(0, tops.findLastIndex(section => y + 1 >= section));
      const span = tops[index + 1] - tops[index];
      const progress = index + (span > 0 ? Math.max(0, (y - tops[index]) / span) : 0);
      setActive(Math.round(progress));
      pills.forEach((pill, i) => {
        const weight = Math.max(0, 1 - Math.abs(progress - i));
        pill.style[mobile ? 'width' : 'height'] = (6 + 14 * weight) + 'px';
        pill.style.setProperty('--pill-alpha', (0.35 + 0.65 * weight).toFixed(2));
      });
      const visible = elements[0].getBoundingClientRect().top - top <= height * .7 &&
        (!end || end.getBoundingClientRect().top - top > height * .9);
      setPhase(previous => visible ? 'entering' : previous === 'hidden' ? previous : 'exiting');
    }
    const update = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const stop = () => cancelAnimationFrame(animation.current);
    paint();
    const resize = new ResizeObserver(update);
    resize.observe(pane);
    resize.observe(article);
    pane.addEventListener('scroll', update, { passive: true });
    pane.addEventListener('wheel', stop, { passive: true });
    pane.addEventListener('touchstart', stop, { passive: true });
    return () => {
      resize.disconnect();
      cancelAnimationFrame(raf);
      stop();
      pane.removeEventListener('scroll', update);
      pane.removeEventListener('wheel', stop);
      pane.removeEventListener('touchstart', stop);
    };
  }, [reader, contents, mobile]);

  function jump(index) {
    const pane = reader.current;
    const start = pane.scrollTop;
    const end = Math.min(positions.current[index], pane.scrollHeight - pane.clientHeight);
    cancelAnimationFrame(animation.current);
    if (reducedMotion.matches) { pane.scrollTop = end; return; }
    const delta = end - start;
    const duration = Math.min(1400, Math.max(520, 420 + Math.sqrt(Math.abs(delta)) * 22));
    const begin = performance.now();
    function step(now) {
      const t = Math.min(1, (now - begin) / duration);
      pane.scrollTop = start + delta * (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
      if (t < 1) animation.current = requestAnimationFrame(step);
    }
    animation.current = requestAnimationFrame(step);
  }

  function down(event) {
    if (!event.isPrimary || event.button !== 0) return;
    cancelAnimationFrame(animation.current);
    moved.current = false;
    const buttons = track.current.children;
    const axis = mobile ? 'left' : 'top';
    const travel = buttons[buttons.length - 1].getBoundingClientRect()[axis] - buttons[0].getBoundingClientRect()[axis];
    const tops = positions.current;
    drag.current = { id: event.pointerId, start: mobile ? event.clientX : event.clientY, scroll: reader.current.scrollTop,
      scale: (tops.at(-1) - tops[0]) / Math.max(1, travel) };
    setPressed(true);
  }
  function move(event) {
    const grip = drag.current;
    if (grip?.id !== event.pointerId) return;
    const delta = (mobile ? event.clientX : event.clientY) - grip.start;
    if (!moved.current && Math.abs(delta) <= 3) return;
    moved.current = true;
    track.current.setPointerCapture(event.pointerId);
    grip.target = Math.max(0, Math.min(positions.current.at(-1), grip.scroll + delta * grip.scale));
    function tick() {
      if (drag.current !== grip) return;
      const pane = reader.current;
      const distance = grip.target - pane.scrollTop;
      pane.scrollTop += Math.abs(distance) < 2 ? distance : distance * .28;
      if (Math.abs(distance) >= 2) animation.current = requestAnimationFrame(tick);
    }
    cancelAnimationFrame(animation.current);
    tick();
  }
  function release(event) {
    const grip = drag.current;
    if (grip?.id !== event.pointerId) return;
    drag.current = null;
    setPressed(false);
    if (mobile && moved.current && event.type === 'pointerup') {
      const tops = positions.current;
      jump(tops.reduce((best, y, i) => Math.abs(y - grip.target) < Math.abs(tops[best] - grip.target) ? i : best, 0));
    }
  }
  return <aside className={prefix + ' ' + prefix + '--light' + ' ' + prefix + '--' + phase}
    aria-label="Section navigation" inert={phase !== 'entering'} aria-hidden={phase !== 'entering'}>
    <div ref={track} className={prefix + '__track' + (pressed ? ' ' + prefix + '__track--pressed' : '') +
      (hover !== null ? ' ' + prefix + '__track--hover' : '')} style={{ touchAction: 'none' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release}
      onLostPointerCapture={release} onMouseLeave={() => setHover(null)}>
      {contents.map(({ id, title }, i) => <button key={id} type="button" className={prefix + '__dot-wrap'}
        aria-label={title} aria-current={active === i ? 'step' : undefined}
        style={{ animationDelay: (phase === 'exiting' ? (contents.length - 1 - i) * 35 : i * 50) + 'ms' }}
        onMouseEnter={() => setHover(i)} onClick={event => {
          if (event.detail && moved.current) return;
          if (active !== i) sound();
          jump(i);
        }}>
        {!mobile && <span className="projects-nav__label">{title}</span>}
        <span data-pill="" className={prefix + '__pill' + (hover === i ? ' ' + prefix + '__pill--hover' : '')} />
      </button>)}
    </div>
  </aside>;
}
