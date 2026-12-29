import { cloneElement, useLayoutEffect, useRef } from 'react';
import { reducedMotion, tick } from './settings';

export default function PillSwitch({ label, navigation = false, variant = 'work-switch', children }) {
  const Tag = navigation ? 'nav' : 'div';
  const ref = useRef(null);
  const drag = useRef(null);

  // The selector and the label it sits under shrink together while pressed.
  function hold(nav, button) {
    for (const child of nav.children) child.toggleAttribute('data-held', child === button);
  }

  function start(event) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const nav = event.currentTarget;
    nav.setPointerCapture(event.pointerId);
    const button = event.target.closest('button');
    drag.current = { id: event.pointerId, start: event.clientX, x: event.clientX, button, frame: 0 };
    nav.setAttribute('data-pressed', '');
    hold(nav, button);
  }

  function move(event) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    gesture.x = event.clientX;
    // A finger wobbles more than a mouse before it means to drag.
    if (gesture.frame || Math.abs(event.clientX - gesture.start) < (event.pointerType === 'mouse' ? 3 : 6)) return;
    const nav = event.currentTarget;
    const buttons = [...nav.children];
    const center = b => b.offsetLeft + b.offsetWidth / 2;
    // Start from where the selector rests so it glides to the finger instead of jumping.
    const resting = buttons[active] || gesture.button || buttons[0];
    gesture.left = resting.offsetLeft - 2;
    gesture.width = resting.offsetWidth;
    gesture.bend = 0;
    const elastic = !reducedMotion.matches;
    nav.style.setProperty('--drag-left', gesture.left + 'px');
    nav.style.setProperty('--drag-width', gesture.width + 'px');
    nav.setAttribute('data-dragging', '');
    let last = performance.now();
    // Follow once per frame rather than once per event: touch events arrive unevenly.
    function step(now) {
      if (drag.current !== gesture) return;
      const elapsed = Math.min(64, Math.max(0, now - last));
      last = now;
      const rect = nav.getBoundingClientRect();
      const local = (gesture.x - rect.left) * nav.offsetWidth / rect.width - nav.clientLeft;
      // Keep the ends reachable when the section list overflows on narrow screens,
      // and keep scrolling while the finger rests at an edge.
      const edge = Math.min(24, nav.clientWidth / 4);
      nav.scrollLeft += (Math.min(0, local - edge) + Math.max(0, local - nav.clientWidth + edge)) * Math.min(1, elapsed / 90);
      const x = local + nav.scrollLeft;
      const right = buttons.find(b => center(b) >= x) || buttons.at(-1);
      const left = right.previousElementSibling || right;
      const t = left === right ? 0 : Math.min(1, (x - center(left)) / (center(right) - center(left)));
      const width = left.offsetWidth + (right.offsetWidth - left.offsetWidth) * t;
      const position = left.offsetLeft + (right.offsetLeft - left.offsetLeft) * t - 2;
      const ease = 1 - Math.exp(-elapsed / 38);
      gesture.left += (position - gesture.left) * ease;
      gesture.width += (width - gesture.width) * ease;
      nav.style.setProperty('--drag-left', gesture.left + 'px');
      nav.style.setProperty('--drag-width', gesture.width + 'px');
      const button = x < right.offsetLeft ? left : right;
      if (button !== gesture.button) {
        hold(nav, gesture.button = button);
        tick('pass');
      }
      // Dragged past an end with nothing left to scroll: the whole switch stretches a
      // little that way, with resistance, so the selector pushes the edge out rather
      // than poking through it. The far edge stays put.
      const over = local < 0 ? local : Math.max(0, local - nav.clientWidth);
      const atEnd = over < 0 ? nav.scrollLeft <= 0 : nav.scrollLeft >= nav.scrollWidth - nav.clientWidth - 1;
      const pull = elastic && over && atEnd ? Math.sign(over) * 9 * (1 - 1 / (1 + Math.abs(over) / 18)) : 0;
      gesture.bend += (pull - gesture.bend) * (1 - Math.exp(-elapsed / 55));
      const reach = Math.abs(gesture.bend);
      if (reach > .05) {
        nav.style.transformOrigin = (gesture.bend > 0 ? 'left' : 'right') + ' center';
        nav.style.scale = (1 + reach / nav.offsetWidth) + ' ' + (1 - reach / nav.offsetHeight * .12);
      } else if (nav.style.scale) {
        nav.style.scale = nav.style.transformOrigin = '';
      }
      gesture.frame = requestAnimationFrame(step);
    }
    gesture.frame = requestAnimationFrame(step);
  }

  function finish(event) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    drag.current = null;
    cancelAnimationFrame(gesture.frame);
    const nav = event.currentTarget;
    nav.removeAttribute('data-dragging');
    nav.removeAttribute('data-pressed');
    hold(nav, null);
    // Let go of a stretched switch and it springs back, a touch past its shape, then settles.
    if (nav.style.scale) {
      const from = nav.style.scale;
      nav.style.scale = '';
      const spring = nav.animate({ scale: [from, '1 1'] }, { duration: 620, easing: 'cubic-bezier(.3, 2.2, .45, 1)' });
      spring.onfinish = () => { if (!nav.style.scale) nav.style.transformOrigin = ''; };
    }
    // Capture routes the browser click to the container. Activate only the release target.
    if (event.type !== 'pointerup') return;
    // A drag already ticked on each option it passed, so letting go lands silently.
    quiet.current = Boolean(gesture.frame);
    gesture.button?.click();
    quiet.current = false;
  }

  // A click or a key press on a new option sounds. Scrolling the page to it does not come through here.
  const quiet = useRef(false);
  function chosen(event) {
    const button = event.target.closest('button');
    if (quiet.current) return;
    if (button && !button.hasAttribute('aria-current') && button.getAttribute('aria-pressed') !== 'true') tick();
  }

  // One Tab stop per switch. Arrow keys choose the next option outright, Home and End the ends,
  // so the selector itself shows where the keyboard is and no focus ring is needed.
  function arrows(event) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step && event.key !== 'Home' && event.key !== 'End') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const options = [...event.currentTarget.children];
    if (!options.includes(document.activeElement)) return;
    // Step from the chosen option: on About, scrolling can move it away from where focus was left.
    const from = active < 0 ? options.indexOf(document.activeElement) : active;
    event.preventDefault();
    const to = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
      : Math.max(0, Math.min(options.length - 1, from + step));
    options[to].focus({ preventScroll: true });
    if (to !== from) options[to].click();
  }

  const active = children.findIndex(item => item.props['aria-current'] || item.props['aria-pressed']);
  const previous = useRef(active);
  useLayoutEffect(() => {
    const nav = ref.current;
    const link = nav.children[active];
    if (!link) return;
    // The selector stretches toward where it is going, so it needs to know which way that is.
    if (active !== previous.current) nav.dataset.dir = active < previous.current ? 'back' : 'forward';
    previous.current = active;
    function align() {
      nav.style.setProperty('--left', link.offsetLeft - 2 + 'px');
      nav.style.setProperty('--width', link.offsetWidth + 'px');
      if (navigation) nav.scrollLeft = link.offsetLeft + (link.offsetWidth - nav.clientWidth) / 2;
    }
    align();
    window.addEventListener('resize', align);
    return () => window.removeEventListener('resize', align);
  }, [navigation, active]);
  return <Tag ref={ref} className={navigation ? 'pill-switch section-switch' : 'pill-switch ' + variant}
    onPointerDown={start} onPointerMove={move} onPointerUp={finish}
    onPointerCancel={finish} onLostPointerCapture={finish} onKeyDown={arrows}
    onClick={chosen} role={navigation ? undefined : 'group'} aria-label={label}>
    {children.map((item, index) => cloneElement(item, { tabIndex: index === Math.max(0, active) ? 0 : -1 }))}
  </Tag>;
}
