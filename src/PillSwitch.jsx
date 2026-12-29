import { useLayoutEffect, useRef } from 'react';

export default function PillSwitch({ label, navigation = false, children }) {
  const Tag = navigation ? 'nav' : 'div';
  const ref = useRef(null);
  const drag = useRef(null);

  function start(event) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const nav = event.currentTarget;
    nav.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, start: event.clientX, button: event.target.closest('button') };
  }

  function move(event) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    const nav = event.currentTarget;
    if (!nav.hasAttribute('data-dragging') && Math.abs(event.clientX - gesture.start) < 3) return;
    nav.setAttribute('data-dragging', '');
    const rect = nav.getBoundingClientRect();
    const local = (event.clientX - rect.left) * nav.offsetWidth / rect.width - nav.clientLeft;
    // Keep the ends reachable when the section list overflows on narrow screens.
    const edge = Math.min(24, nav.clientWidth / 4);
    nav.scrollLeft += Math.min(0, local - edge) + Math.max(0, local - nav.clientWidth + edge);
    const x = local + nav.scrollLeft;
    const buttons = [...nav.children];
    const center = b => b.offsetLeft + b.offsetWidth / 2;
    const right = buttons.find(b => center(b) >= x) || buttons.at(-1);
    const left = right.previousElementSibling || right;
    const t = left === right ? 0 : Math.min(1, (x - center(left)) / (center(right) - center(left)));
    const width = left.offsetWidth + (right.offsetWidth - left.offsetWidth) * t;
    const position = left.offsetLeft + (right.offsetLeft - left.offsetLeft) * t;
    nav.style.setProperty('--drag-left', position - 2 + 'px');
    nav.style.setProperty('--drag-width', width + 'px');
    gesture.button = x < right.offsetLeft ? left : right;
  }

  function finish(event) {
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.removeAttribute('data-dragging');
    // Capture routes the browser click to the container. Activate only the release target.
    if (event.type === 'pointerup') gesture.button?.click();
  }

  const active = children.findIndex(item => item.props['aria-current'] || item.props['aria-pressed']);
  useLayoutEffect(() => {
    if (!navigation) return;
    const nav = ref.current;
    const link = nav.children[active];
    if (!link) return;
    function align() {
      nav.style.setProperty('--left', link.offsetLeft - 2 + 'px');
      nav.style.setProperty('--width', link.offsetWidth + 'px');
      nav.scrollLeft = link.offsetLeft + (link.offsetWidth - nav.clientWidth) / 2;
    }
    align();
    window.addEventListener('resize', align);
    return () => window.removeEventListener('resize', align);
  }, [navigation, active]);
  return <Tag ref={ref} className={navigation ? 'pill-switch section-switch' : 'pill-switch work-switch'}
    onPointerDown={start} onPointerMove={move} onPointerUp={finish}
    onPointerCancel={finish} onLostPointerCapture={finish}
    role={navigation ? undefined : 'group'} aria-label={label}
    style={{ '--selected': Math.max(0, active) }}>
    {children}
  </Tag>;
}
