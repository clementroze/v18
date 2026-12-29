import { useEffect, useRef, useState } from 'react';
import './version-stack.css';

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

  useEffect(() => {
    const node = stack.current;
    let last = -Infinity, total = 0;
    function wheel(event) {
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      if (drag.current) return;
      const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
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
    const next = origin.index - Math.round(distance / 42);
    const bounded = clampIndex(next);
    if (next !== bounded) {
      // Reverse immediately without having to drag back through the overshoot.
      origin[origin.axis] += distance;
      origin.index = bounded;
    }
    setIndex(bounded);
  }
  function key(event) {
    const step = { ArrowUp: 1, ArrowLeft: 1, ArrowDown: -1, ArrowRight: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setIndex(i => clampIndex(i + step));
  }
  return <a className="version-stack" ref={stack} draggable={false} target="_blank" rel="noopener noreferrer"
    href={index === count - 1 ? '/' : 'https://v' + (index + 1) + '.clementroze.com/'}
    aria-label={`Open version ${index + 1}, ${years[index]}. Drag, scroll or use arrow keys to browse versions.`}
    onPointerDown={start} onPointerMove={move} onLostPointerCapture={() => { drag.current = null; }}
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
        style={{ '--depth': depth }}>
        {i === count - 1 ? <CurrentPreview /> : <img alt="" src={'/versions/' + (i + 1) + '.jpg'} />}
        <div>Version {i + 1}<br /><small>{years[i]}</small></div>
      </div>;
    })}
  </a>;
}
