const closeScale = .5;
// Ctrl+wheel has no end event. Allow a short pause between trackpad samples.
const wheelGap = 220;

function distance(touches) {
  const [a, b] = touches;
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

// Listen above the reader and canvas so the remainder of a closing pinch
// can't zoom the canvas after the route changes.
export default function listenForStudyPinch(page, close) {
  const events = new AbortController();
  const options = { capture: true, passive: false, signal: events.signal };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let gesture = null;
  let wheelTimer;
  let rebound;
  const atNormalZoom = () => Math.abs((window.visualViewport?.scale ?? 1) - 1) < .005;

  function reset(content) {
    content.style.removeProperty('scale');
    content.style.removeProperty('opacity');
    content.style.removeProperty('transform-origin');
  }

  function finish() {
    clearTimeout(wheelTimer);
    wheelTimer = null;
    const current = gesture;
    gesture = null;
    if (!current || current.closing) return;

    // Restore the underlying styles immediately, even if the animation is interrupted.
    const { content } = current;
    const { scale, opacity, transformOrigin } = content.style;
    if (!opacity) return;
    reset(content);
    if (reduced.matches || !content.isConnected) return;
    rebound = content.animate([
      { scale, opacity, transformOrigin },
      { scale: 1, opacity: 1, transformOrigin },
    ], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
    rebound.onfinish = () => { rebound = null; };
  }

  function anchor() {
    const { content, reader, x, y } = gesture;
    content.style.transformOrigin = x + 'px ' + (y + reader.scrollTop) + 'px';
  }

  page.addEventListener('scroll', event => {
    if (gesture?.reader === event.target && gesture.content.style.opacity) anchor();
  }, options);

  function begin(type, event, initial = 1) {
    finish();
    const content = page.querySelector('.study-content');
    if (!content || !atNormalZoom() || initial <= 0 ||
        document.fullscreenElement || page.querySelector('dialog[open], .cs-video[popover]')) return;
    const reader = content.closest('.case-study');
    rebound?.cancel();
    const [a, b] = type === 'touch' ? event.touches : [];
    const cx = a ? (a.clientX + b.clientX) / 2 : event.clientX;
    const cy = a ? (a.clientY + b.clientY) / 2 : event.clientY;
    const rect = reader.getBoundingClientRect();
    const x = cx || cy ? cx - rect.left : rect.width / 2;
    const y = cx || cy ? cy - rect.top : rect.height / 2;
    gesture = { type, reader, content, x, y, initial, scale: 1, claimed: false, closing: false };
  }

  function update(event, scale) {
    if (!gesture.closing) {
      // Leave an outward pinch, or a gesture returning from magnification,
      // entirely to the browser until the fingers lift.
      if (!atNormalZoom() || (!gesture.claimed && scale > 1) || !Number.isFinite(scale)) {
        finish();
        return;
      }
      if (scale === 1 && gesture.scale === 1) return;
      gesture.claimed = true;
      gesture.scale = scale;
    }
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    if (gesture.closing) return;

    const { content } = gesture;
    const next = Math.max(closeScale, Math.min(1, scale));
    if (next === 1) {
      reset(content);
      return;
    }
    if (!content.style.opacity) anchor();
    // Ease into the first part of the pull and meet the fingers at half size.
    const progress = (1 - next) / (1 - closeScale);
    const pull = progress * (.84 + .16 * progress);
    if (!reduced.matches) content.style.scale = 1 - (1 - closeScale) * pull;
    content.style.opacity = 1 - .4 * pull;
    if (next <= closeScale) {
      gesture.closing = true;
      close();
    }
  }

  // Chromium and Firefox expose trackpad pinches as pixel-mode Ctrl+wheel.
  page.addEventListener('wheel', event => {
    if (!event.ctrlKey || event.deltaMode !== 0 || !event.deltaY) return;
    if (gesture && gesture.type !== 'wheel') return;
    if (!wheelTimer) begin('wheel', event);
    if (gesture?.type === 'wheel') update(event, gesture.scale * Math.exp(-event.deltaY * .01));
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(finish, wheelGap);
  }, options);

  // Safari's trackpad events already report scale relative to gesturestart.
  page.addEventListener('gesturestart', event => {
    if (gesture?.type !== 'touch') begin('safari', event);
  }, options);
  page.addEventListener('gesturechange', event => {
    if (gesture?.type === 'safari') update(event, event.scale);
  }, options);
  window.addEventListener('gestureend', () => {
    if (gesture?.type === 'safari') finish();
  }, options);

  page.addEventListener('touchstart', event => {
    if (event.touches.length === 2) begin('touch', event, distance(event.touches));
    else finish();
  }, options);
  page.addEventListener('touchmove', event => {
    if (gesture?.type === 'touch' && event.touches.length === 2) {
      update(event, distance(event.touches) / gesture.initial);
    }
  }, options);
  for (const type of ['touchend', 'touchcancel', 'pagehide']) {
    window.addEventListener(type, finish, options);
  }
  window.addEventListener('blur', finish, { signal: events.signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish();
  }, options);
  return () => {
    clearTimeout(wheelTimer);
    rebound?.cancel();
    if (gesture) reset(gesture.content);
    events.abort();
  };
}
