import { useEffect, useRef } from 'react';

const touchReleaseDistance = 72;
const pointerReleaseDistance = 22;

export default function usePullToClose(onClose) {
  const reader = useRef(null);
  useEffect(() => {
    const page = reader.current;
    // Gallery pieces share the page transition, but only article covers can be dragged.
    const cover = page.querySelector('.study-intro .case-cover');
    if (!cover) return;
    let x = 0, y = 0;
    let finger = null, pointer = null, closing = false;

    function pull(dx, dy) {
      x = dx;
      y = dy;
      const length = Math.hypot(x, y);
      const travel = Math.max(0, length - (pointer ? 2 : 5));
      const resistance = pointer ? 85 : 135;
      const gain = 80 * (1 - Math.exp(-travel / resistance)) / (length || 1);
      cover.toggleAttribute('data-pulling', Boolean(x || y));
      cover.style.setProperty('--pull-x', x * gain + 'px');
      cover.style.setProperty('--pull-y', y * gain + 'px');
    }

    function dismiss() {
      if (closing || !(x || y)) return;
      closing = true;
      // Keep the cover at its pulled position for the shared transition's first frame.
      onClose();
    }

    function down(event) {
      if (closing || page.querySelector('dialog[open]')) return;
      if (event.pointerType === 'touch' || !event.isPrimary || event.button !== 0) return;
      pull(0, 0);
      event.preventDefault();
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      cover.setPointerCapture(event.pointerId);
    }
    function drag(event) {
      if (pointer?.id !== event.pointerId) return;
      const dy = event.clientY - pointer.y;
      if (dy > 0) pull(event.clientX - pointer.x, dy);
      else pull(0, 0);
    }
    function release(event) {
      if (pointer?.id !== event.pointerId) return;
      if (event.type === 'pointerup') drag(event);
      pointer = null;
      if (event.type === 'pointerup' && y >= pointerReleaseDistance && y >= Math.abs(x) * .35) dismiss();
      else pull(0, 0);
    }
    function startTouch(event) {
      if (closing) return;
      pull(0, 0);
      finger = event.touches.length === 1 ? event.touches[0] : null;
    }
    function moveTouch(event) {
      if (!finger || closing) return;
      const dy = event.touches[0].clientY - finger.clientY;
      if (dy === 0 && !y) return;
      if (event.touches.length !== 1 || dy <= 0) {
        finger = null;
        pull(0, 0);
        return;
      }
      if (event.cancelable) event.preventDefault();
      pull(event.touches[0].clientX - finger.clientX, dy);
    }
    function endTouch(event) {
      if (!finger) return;
      finger = null;
      if (event.type === 'touchend' && y >= touchReleaseDistance) dismiss();
      else pull(0, 0);
    }

    const events = new AbortController();
    const options = { signal: events.signal };
    cover.addEventListener('pointerdown', down, options);
    cover.addEventListener('pointermove', drag, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) cover.addEventListener(type, release, options);
    cover.addEventListener('touchstart', startTouch, { ...options, passive: true });
    cover.addEventListener('touchmove', moveTouch, { ...options, passive: false });
    cover.addEventListener('touchend', endTouch, options);
    cover.addEventListener('touchcancel', endTouch, options);
    return () => events.abort();
  }, [onClose]);
  return reader;
}
