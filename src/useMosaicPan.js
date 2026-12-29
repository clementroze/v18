import { useEffect, useRef } from 'react';

const zoomLimits = { min: .7, max: 1.6 };
const maxZoomStretch = .035;
const flickWindow = 100;
const maxFlickSpeed = 2.4; // CSS pixels per millisecond
const glideProjection = 135; // milliseconds of travel at release speed
const springDuration = 560;
const greetingThreshold = 600;
export const layoutSwitchThreshold = 64;

function axis() {
  return { position: 0, min: 0, max: 0 };
}

function clamp(axis, value) {
  return Math.max(axis.min, Math.min(axis.max, value));
}

function moveAxis(axis, delta, reduced) {
  // Map finger travel to a bounded stretch, and undo the mapping on reversal.
  const limit = 80;
  const edge = clamp(axis, axis.position);
  const stretch = Math.min(limit - .01, Math.abs(axis.position - edge));
  const raw = edge + Math.sign(axis.position - edge) * stretch / (.45 * (1 - stretch / limit));
  const next = raw + delta;
  const bound = clamp(axis, next);
  const excess = next - bound;
  axis.position = reduced ? bound : bound + excess * .45 / (1 + Math.abs(excess) * .45 / limit);
}

function panSpring(axis, velocity) {
  const target = clamp(axis, axis.position + velocity * glideProjection);
  const offset = axis.position - target;
  // A damped spring starts at the drag velocity and overshoots just once.
  // Evaluate from elapsed time so the landing is the same at any refresh rate.
  const decay = .0125;
  const frequency = .0105;
  const initialSpeed = offset * velocity > 0 ? 0 : velocity;
  const sine = (initialSpeed + decay * offset) / frequency;
  return elapsed => {
    if (elapsed >= springDuration) return target;
    const angle = frequency * elapsed;
    return target + Math.exp(-decay * elapsed) * (offset * Math.cos(angle) + sine * Math.sin(angle));
  };
}

export default function useMosaicPan(artworkStart, offsets) {
  const ref = useRef(null);
  useEffect(() => {
    const plane = ref.current;
    const viewport = plane.parentElement;
    const intro = viewport.querySelector('.intro');
    const greeting = viewport.querySelector('.canvas-greeting');
    const surface = viewport.parentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const x = axis(), y = axis();
    let pointer = null, lastX = 0, lastY = 0;
    const dragSamples = [];
    let startX = 0, startY = 0, dragging = false;
    let frame = 0, wheelTimer;
    let topPull = 0, greetingTimer;

    let scale = 1.3;
    x.position = viewport.clientWidth * (1 - scale) / 2;
    let zoomExcess = 0, zoomFrame = 0, zoomTimer;
    let zoomX = 0, zoomY = 0;
    let previousGestureScale = null;
    let extent;
    let canvasTop = 0;

    const header = surface.parentElement.querySelector(':scope > header');

    function paint() {
      offsets.current.grid = -y.position;
      surface.toggleAttribute('data-scrolled', offsets.current.grid >= layoutSwitchThreshold);
      header.style.setProperty('--work-nav-shade', Math.min(1, Math.max(0, -y.position / 64)));
      intro.style.transform = 'translateY(' + y.position + 'px)';
      plane.style.transform = 'translate3d(' + x.position + 'px, ' + y.position + 'px, 0) scale(' + scale + ')';
    }
    function stop() {
      cancelAnimationFrame(frame);
      clearTimeout(wheelTimer);
    }
    function updateBounds() {
      x.min = viewport.clientWidth - extent.right * scale;
      x.max = -extent.left * scale;
      if (x.min > x.max) x.min = x.max = (x.min + x.max) / 2;
      y.min = Math.min(-canvasTop, viewport.clientHeight - canvasTop - extent.bottom * scale);
    }
    function measure() {
      stop();
      canvasTop = plane.offsetTop;
      const origin = plane.getBoundingClientRect();
      const boxes = [...plane.querySelectorAll('.mosaic li')].map(tile => tile.getBoundingClientRect());
      extent = {
        left: (Math.min(...boxes.map(box => box.left)) - origin.left) / scale,
        right: (Math.max(...boxes.map(box => box.right)) - origin.left) / scale,
        bottom: (Math.max(...boxes.map(box => box.bottom)) - origin.top) / scale,
      };
      updateBounds();
      x.position = clamp(x, x.position);
      y.position = clamp(y, y.position);
      paint();
    }
    function applyScale(next, px, py) {
      const ratio = next / scale;
      scale = next;
      updateBounds();
      x.position = clamp(x, px - (px - x.position) * ratio);
      const localY = py - canvasTop;
      y.position = clamp(y, localY - (localY - y.position) * ratio);
      paint();
    }
    function stopZoomReturn() {
      cancelAnimationFrame(zoomFrame);
      clearTimeout(zoomTimer);
    }
    function releaseZoom() {
      stopZoomReturn();
      zoomExcess = 0;
      const edge = clamp(zoomLimits, scale);
      if (edge === scale) return;
      const stretch = Math.log(scale / edge);
      const start = performance.now();
      function tick(now) {
        const t = (now - start) / 55;
        if (t >= 8 || reduced.matches) {
          applyScale(edge, zoomX, zoomY);
          return;
        }
        applyScale(edge * Math.exp(stretch * (1 + t) * Math.exp(-t)), zoomX, zoomY);
        zoomFrame = requestAnimationFrame(tick);
      }
      zoomFrame = requestAnimationFrame(tick);
    }
    function zoom(factor, px, py) {
      stopZoomReturn();
      zoomX = px;
      zoomY = py;
      const edge = clamp(zoomLimits, scale);
      // Recover the input distance if a fresh pinch catches the spring mid-return.
      if (scale !== edge && zoomExcess === 0) {
        const stretch = Math.log(scale / edge);
        zoomExcess = stretch / (1 - Math.abs(stretch) / maxZoomStretch);
      }
      const requested = edge * Math.exp(zoomExcess + Math.log(factor));
      const bound = clamp(zoomLimits, requested);
      zoomExcess = reduced.matches ? 0 : Math.max(-.2, Math.min(.2, Math.log(requested / bound)));
      const stretch = zoomExcess / (1 + Math.abs(zoomExcess) / maxZoomStretch);
      applyScale(bound * Math.exp(stretch), px, py);
      if (zoomExcess && previousGestureScale === null) zoomTimer = setTimeout(releaseZoom, 110);
    }
    function hideGreeting() {
      topPull = 0;
      greeting.removeAttribute('data-shown');
    }
    function move(dx, dy) {
      // Count deliberate pulls beyond the top, independent of spring resistance.
      const pastTop = Math.min(0, y.position) + dy;
      moveAxis(x, dx, reduced.matches);
      moveAxis(y, dy, reduced.matches);
      if (dy && (topPull || pastTop > 0)) {
        clearTimeout(greetingTimer);
        if (y.position < 0) hideGreeting();
        else {
          topPull = Math.max(0, topPull + pastTop);
          if (topPull >= greetingThreshold) greeting.toggleAttribute('data-shown', true);
          greetingTimer = setTimeout(hideGreeting, 950);
        }
      }
      paint();
    }
    function zoomAtPointer(factor, event) {
      const rect = viewport.getBoundingClientRect();
      zoom(factor, event.clientX - rect.left, event.clientY - rect.top);
    }
    // Safari reports cumulative pinch scale from the start of each gesture.
    function gestureStart(event) {
      if (pointer !== null) return;
      event.preventDefault();
      stop();
      stopZoomReturn();
      previousGestureScale = 1;
    }
    function gestureChange(event) {
      if (previousGestureScale === null) return;
      event.preventDefault();
      if (!Number.isFinite(event.scale) || event.scale <= 0) return;
      zoomAtPointer(event.scale / previousGestureScale, event);
      previousGestureScale = event.scale;
    }
    function gestureEnd(event) {
      if (previousGestureScale === null) return;
      event.preventDefault();
      previousGestureScale = null;
      releaseZoom();
    }
    function settle(vx = 0, vy = 0) {
      const inBounds = x.position === clamp(x, x.position) && y.position === clamp(y, y.position);
      if (inBounds && !vx && !vy) return;
      if (reduced.matches) {
        x.position = clamp(x, x.position);
        y.position = clamp(y, y.position);
        paint();
        return;
      }
      const glideX = panSpring(x, vx);
      const glideY = panSpring(y, vy);
      const start = performance.now();
      function tick(now) {
        const elapsed = Math.max(0, now - start);
        x.position = glideX(elapsed);
        y.position = glideY(elapsed);
        paint();
        if (elapsed < springDuration) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    function wheel(event) {
      if (pointer !== null) return;
      event.preventDefault();
      if (previousGestureScale !== null) return;
      const unitX = [1, 16, viewport.clientWidth][event.deltaMode] ?? 1;
      const unitY = [1, 16, viewport.clientHeight][event.deltaMode] ?? 1;
      // Chromium and Firefox encode trackpad pinches as Ctrl-wheel events.
      if (event.ctrlKey || event.metaKey) {
        stop();
        const sensitivity = event.ctrlKey ? .01 : .0025;
        zoomAtPointer(Math.exp(-event.deltaY * unitY * sensitivity), event);
        return;
      }
      const shiftWheel = event.shiftKey && !event.deltaX;
      const dx = -(shiftWheel ? event.deltaY : event.deltaX) * unitX;
      const dy = shiftWheel ? 0 : -event.deltaY * unitY;
      if (!dx && !dy) return;
      stop();
      move(dx, dy);
      if (x.position !== clamp(x, x.position) || y.position !== clamp(y, y.position)) {
        wheelTimer = setTimeout(settle, 60);
      }
    }
    function down(event) {
      if (!event.isPrimary || event.button !== 0) return;
      stop();
      pointer = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      dragSamples.length = 0;
      dragSamples.push({ x: lastX, y: lastY, time: event.timeStamp });
      startX = lastX;
      startY = lastY;
      dragging = false;
      // Capture on the original tile so a stationary press still clicks its link.
      event.target.setPointerCapture(pointer);
    }
    function drag(event) {
      if (event.pointerId !== pointer) return;
      if (!dragging && Math.hypot(event.clientX - startX, event.clientY - startY) < 5) return;
      if (event.clientX === lastX && event.clientY === lastY) return;
      const time = event.timeStamp;
      dragging = true;
      surface.toggleAttribute('data-dragging', true);
      move(event.clientX - lastX, event.clientY - lastY);
      lastX = event.clientX;
      lastY = event.clientY;
      dragSamples.push({ x: lastX, y: lastY, time });
      while (dragSamples.length > 2 && dragSamples[0].time < time - flickWindow) dragSamples.shift();
    }
    function release(event) {
      if (event.pointerId !== pointer) return;
      if (event.type === 'pointerup') drag(event);
      pointer = null;
      surface.removeAttribute('data-dragging');
      if (!dragging) return settle();
      const first = dragSamples[0];
      const last = dragSamples.at(-1);
      const released = event.type === 'pointerup' || (event.type === 'lostpointercapture' && !event.buttons);
      const idle = Math.max(0, event.timeStamp - last.time - flickWindow);
      if (!released || idle >= 250) return settle();
      const dx = last.x - first.x;
      const dy = last.y - first.y;
      // Don't count a held press before the flick, even for a single move event.
      const elapsed = Math.min(flickWindow, Math.max(16, last.time - first.time));
      const gain = event.pointerType === 'mouse' ? 1.25 : 1;
      const velocityScale = Math.min(gain / elapsed, maxFlickSpeed / Math.max(1, Math.hypot(dx, dy)));
      const carry = velocityScale * Math.exp(-idle / 85);
      settle(dx * carry, dy * carry);
    }
    function key(event) {
      if (['+', '=', '-'].includes(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        stop();
        zoom(event.key === '-' ? 1 / 1.1 : 1.1, viewport.clientWidth / 2, viewport.clientHeight / 2);
        return;
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) || event.metaKey || event.altKey || event.ctrlKey) return;
      event.preventDefault();
      stop();
      const steps = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      const [dx, dy] = steps[event.key];
      move(dx * viewport.clientWidth * .2, dy * viewport.clientHeight * .2);
      settle();
    }
    const controller = new AbortController();
    const options = { signal: controller.signal };
    function centerTileIfHidden(event) {
      if (!event.target.closest('.canvas-card')) return;
      const card = event.target.getBoundingClientRect();
      const box = viewport.getBoundingClientRect();
      if (card.right > box.left && card.left < box.right && card.bottom > box.top && card.top < box.bottom) return;
      stop();
      x.position = clamp(x, x.position + box.left - card.left + (box.width - card.width) / 2);
      y.position = clamp(y, y.position + box.top - card.top + (box.height - card.height) / 2);
      event.target.closest('li').dataset.visible = '';
      paint();
    }
    surface.addEventListener('canvasreturn', centerTileIfHidden, options);
    surface.addEventListener('canvasfreeze', () => {
      stop();
      stopZoomReturn();
    }, options);
    surface.addEventListener('focusin', event => {
      if (event.target.matches(':focus-visible')) centerTileIfHidden(event);
    }, options);
    surface.addEventListener('click', event => {
      if (!dragging || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
      dragging = false;
    }, { ...options, capture: true });
    const gestureOptions = { ...options, passive: false };
    surface.addEventListener('wheel', wheel, gestureOptions);
    surface.addEventListener('gesturestart', gestureStart, gestureOptions);
    surface.addEventListener('gesturechange', gestureChange, gestureOptions);
    surface.addEventListener('gestureend', gestureEnd, gestureOptions);
    surface.addEventListener('dragstart', event => event.preventDefault(), options);
    surface.addEventListener('pointerdown', down, options);
    surface.addEventListener('pointermove', drag, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(type, release, options);
    surface.addEventListener('keydown', key, options);
    reduced.addEventListener('change', measure, options);
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(intro);
    observer.observe(plane);

    // Keep the card's place in the stagger, but give late images the full reveal.
    function revealArtwork(tile, start) {
      const image = tile.querySelector('.project-artwork');
      async function ready() {
        try {
          await image.decode();
        } catch {
          // Some browsers can display a loaded image even if decode() rejects.
          if (!image.naturalWidth) return;
        }
        if (controller.signal.aborted) return;
        tile.style.setProperty('--tile-delay', Math.max(0, start - performance.now()) + 'ms');
        tile.dataset.artworkReady = '';
      }
      if (image.complete) ready();
      else image.addEventListener('load', ready, { ...options, once: true });
    }

    // Let the intro lead, then keep a single stagger as panning reveals more tiles.
    let nextPlaceholder = performance.now();
    let nextReveal = nextPlaceholder + artworkStart;
    const reveal = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting && entry.intersectionRatio > 0)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top ||
          a.boundingClientRect.left - b.boundingClientRect.left);
      const now = performance.now();
      for (const entry of visible) {
        nextPlaceholder = Math.max(now, nextPlaceholder);
        entry.target.style.setProperty('--placeholder-delay', (nextPlaceholder - now) + 'ms');
        nextReveal = Math.max(nextPlaceholder + 510, nextReveal);
        nextPlaceholder += 90;
        entry.target.dataset.visible = '';
        revealArtwork(entry.target, nextReveal);
        nextReveal += 95;
        reveal.unobserve(entry.target);
      }
    }, { root: viewport, threshold: [0, .01] });
    plane.querySelectorAll('.mosaic li').forEach(tile => reveal.observe(tile));
    paint();
    measure();
    return () => {
      stop();
      stopZoomReturn();
      clearTimeout(greetingTimer);
      observer.disconnect();
      reveal.disconnect();
      controller.abort();
    };
  }, [artworkStart, offsets]);
  return ref;
}
