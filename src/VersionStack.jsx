import { useEffect, useRef, useState } from 'react';
import './version-stack.css';
import { reducedMotion, tick } from './settings';

const years = [2021, 2021, 2021, 2021, 2021, 2021, 2022, 2022, 2022, 2023, 2023, 2024, 2024, 2024, 2024, 2025, 2026, 'Current'];
const count = years.length;
const clampIndex = n => Math.max(0, Math.min(count - 1, n));

function CurrentPreview() {
  return <div className="current-preview">
    <div>Work　 About</div>
    <div>Clément designs and builds web experiences that are<br />accessible, intentional, and beautiful.</div>
    <img src="/work-2/ibm.webp" alt="" />
    <img src="/work-2/replit.webp" alt="" />
  </div>;
}

export default function VersionStack() {
  const [index, setIndex] = useState(count - 1);
  const stack = useRef(null);
  const drag = useRef(null);
  const moved = useRef(false);
  const sounded = useRef(index);
  // Which card behind the front one the pointer is resting on: 1 or 2 back, or 0 for none.
  const [peek, setPeek] = useState(0);
  const opens = index - peek;
  const at = useRef(index);
  at.current = index;

  // Past the first or last card the stack gives a little, like the pill switches do at their
  // ends: it follows a drag with resistance, takes a nudge from a flick of the wheel in
  // proportion to its speed, and springs back when let go.
  const pull = useRef({ x: 0, v: 0, t: 0, frame: 0, held: false });
  function paintPull() {
    const p = pull.current, node = stack.current;
    if (!node) return;
    node.style.setProperty('--pull', p.x.toFixed(2) + 'px');
    node.toggleAttribute('data-pulling', p.held || p.x !== 0 || p.frame !== 0);
  }
  function settlePull() {
    const p = pull.current;
    if (p.frame || p.held) return;
    let last = performance.now();
    function step(now) {
      const dt = Math.min(32, Math.max(1, now - last)) / 1000;
      last = now;
      // A damped spring, just under critical: it eases home without snapping or wobbling.
      p.v += (-140 * p.x - 21 * p.v) * dt;
      p.x += p.v * dt;
      // A backstop only; the fading push below is what keeps it from ever resting here.
      if (Math.abs(p.x) > 22) { p.x = Math.sign(p.x) * 22; p.v = 0; }
      if (p.held) { p.frame = 0; return; }
      if (Math.abs(p.x) < .1 && Math.abs(p.v) < 4) p.x = p.v = p.frame = 0;
      else p.frame = requestAnimationFrame(step);
      paintPull();
    }
    p.frame = requestAnimationFrame(step);
    paintPull();
  }
  function kickPull(speed) {
    const p = pull.current;
    if (p.held || reducedMotion.matches) return;
    // The further it is already stretched, the less each push adds. A long coasting scroll
    // then leans it out and lets it sink back as the scroll fades, instead of pinning it.
    const outward = speed * p.x >= 0;
    const room = outward ? Math.max(0, 1 - Math.abs(p.x) / 22) ** 2 : 1;
    p.v += speed * room;
    settlePull();
  }
  function holdPull(x, time) {
    const p = pull.current;
    cancelAnimationFrame(p.frame);
    p.frame = 0;
    p.held = true;
    if (reducedMotion.matches) x = 0;
    const dt = time - p.t;
    if (dt > 0 && dt < 120) p.v = .6 * p.v + .4 * (x - p.x) / dt * 1000;
    p.x = x;
    p.t = time;
    paintPull();
  }
  function releasePull() {
    const p = pull.current;
    p.held = false;
    if (p.x || p.v) settlePull();
    else paintPull();
  }
  useEffect(() => () => cancelAnimationFrame(pull.current.frame), []);

  // Each card that passes ticks: a touch higher toward newer versions, lower toward older ones.
  useEffect(() => {
    if (index === sounded.current) return;
    tick('pass', index > sounded.current ? 1.12 : .88);
    sounded.current = index;
    setPeek(0);
  }, [index]);

  useEffect(() => {
    const node = stack.current;
    let last = -Infinity, total = 0;
    function wheel(event) {
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      if (drag.current) return;
      const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      // Scrolling on past either end pushes the stack instead, harder the faster the scroll.
      if ((delta > 0 && at.current === count - 1) || (delta < 0 && at.current === 0)) {
        total = 0;
        kickPull(-(event.deltaMode ? Math.sign(delta) * 60 : delta) * 2.2);
        return;
      }
      if (event.timeStamp - last > 150 || delta * total < 0) total = 0;
      last = event.timeStamp;
      total += event.deltaMode ? Math.sign(delta) * 90 : delta;
      if (Math.abs(total) >= 80) {
        const step = Math.sign(total);
        setIndex(i => clampIndex(i + step));
        total = 0;
      }
    }
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, []);

  function start(event) {
    if (!event.isPrimary || event.button !== 0) return;
    moved.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, index };
    stack.current.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const origin = drag.current;
    if (origin?.id !== event.pointerId) return;
    const dx = event.clientX - origin.x, dy = event.clientY - origin.y;
    if (Math.hypot(dx, dy) < 5 && !moved.current) return;
    moved.current = true;
    origin.axis ??= Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
    const distance = origin.axis === 'y' ? dy : dx;
    const ideal = origin.index - distance / 42;
    const bounded = clampIndex(Math.round(ideal));
    // Distance dragged beyond the first or last card, signed the way the pointer is moving.
    let over = ideal < 0 ? -ideal * 42 : ideal > count - 1 ? (count - 1 - ideal) * 42 : 0;
    if (Math.abs(over) > 120) {
      // Only so much slack: beyond it the drag is forgotten, so reversing never has far to come back.
      origin[origin.axis] += Math.sign(over) * (Math.abs(over) - 120);
      over = Math.sign(over) * 120;
    }
    holdPull(over ? Math.sign(over) * 18 * (1 - 1 / (1 + Math.abs(over) / 40)) : 0, event.timeStamp);
    setIndex(bounded);
  }
  // Resting the mouse on the strip of a card behind lifts that card out at an angle,
  // and a click then opens that version instead of the front one.
  function peekAt(event) {
    if (event.pointerType !== 'mouse' || drag.current) return;
    // Read the strip from where the cards rest, not from what is under the pointer: a lifted
    // card covers the strip above it, and the one behind must stay reachable.
    const box = stack.current.getBoundingClientRect();
    const front = box.height - stack.current.querySelector('[data-depth="0"]').offsetHeight;
    const y = event.clientY - box.top;
    const depth = y >= front || y < 0 ? 0 : y >= front - 19 ? 1 : 2;
    const next = Math.min(depth, index);
    if (next && next !== peek) tick('hover');
    setPeek(next);
  }
  function key(event) {
    const step = { ArrowUp: 1, ArrowLeft: 1, ArrowDown: -1, ArrowRight: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    if (clampIndex(index + step) === index) kickPull(-step * 150);
    setIndex(i => clampIndex(i + step));
  }
  return <a className="version-stack" ref={stack} draggable={false} target="_blank" rel="noopener noreferrer"
    href={opens === count - 1 ? '/' : 'https://v' + (opens + 1) + '.clementroze.com/'}
    aria-label={`Open version ${opens + 1}, ${years[opens]}. Drag, scroll or use arrow keys to browse versions.`}
    onPointerDown={start} onPointerMove={move} onLostPointerCapture={() => { drag.current = null; releasePull(); }}
    onMouseMove={event => peekAt({ pointerType: 'mouse', clientY: event.clientY })} onPointerLeave={() => setPeek(0)}
    onKeyDown={key} onClick={event => {
      if (event.detail && moved.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    }}>
    {[-1, 0, 1, 2, 3].map(depth => {
      const i = index - depth;
      if (i < 0 || i >= count) return null;
      return <div key={i} aria-hidden="true" className="version-card" data-depth={depth}
        data-peek={peek && depth === peek ? '' : undefined}
        style={{ '--depth': depth }}>
        {i === count - 1 ? <CurrentPreview /> : <img alt="" src={'/versions/' + (i + 1) + '.jpg'} />}
        <div>Version {i + 1}<br /><small>{years[i]}</small></div>
      </div>;
    })}
  </a>;
}
