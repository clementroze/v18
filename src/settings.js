import { useSyncExternalStore } from 'react';

// A stored on/off choice shared by every switch showing it, and kept in step across tabs.
function setting(key, fallback) {
  const listeners = new Set();
  let value = fallback;
  function read() {
    try {
      const saved = localStorage.getItem(key);
      return saved === 'on' || saved === 'off' ? saved : fallback;
    } catch {
      return value;
    }
  }
  value = read();
  function announce() {
    for (const listener of listeners) listener(value);
  }
  window.addEventListener('storage', event => {
    if (event.key !== key || value === (value = read())) return;
    announce();
  });
  return {
    get value() { return value; },
    set(next) {
      if (next === value) return;
      value = next;
      try { localStorage.setItem(key, next); } catch { /* Private mode: the choice lasts for this visit. */ }
      announce();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const motionSetting = setting('motion', 'on');
export const soundSetting = setting('sound', 'on');

export function useSetting(store) {
  return useSyncExternalStore(store.subscribe, () => store.value);
}

// Motion is reduced when the device asks for it or the visitor turned animations off here.
// Shaped like a media query so every script can read it and listen to it the same way.
const device = matchMedia('(prefers-reduced-motion: reduce)');
const changes = new EventTarget();
export const reducedMotion = {
  get matches() { return device.matches || motionSetting.value === 'off'; },
  addEventListener: (...args) => changes.addEventListener(...args),
  removeEventListener: (...args) => changes.removeEventListener(...args),
};
function paintMotion() {
  if (motionSetting.value === 'off') document.documentElement.dataset.motion = 'off';
  else delete document.documentElement.dataset.motion;
}
paintMotion();
motionSetting.subscribe(() => {
  paintMotion();
  changes.dispatchEvent(new Event('change'));
});
device.addEventListener('change', () => changes.dispatchEvent(new Event('change')));

// Interface sounds are drawn rather than loaded: a short soft tap, so there is nothing to fetch.
let context, grain;
// `pitch` shifts the whole tap up or down, so a list can sound different in each direction.
export function tick(kind = 'click', pitch = 1) {
  if (soundSetting.value === 'off') return;
  // Browsers hold audio until the first click or key press. Skip until then, so hover
  // sounds made before it do not pile up and all play at once.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') context.resume();
    const passing = kind !== 'click';
    const now = context.currentTime;
    const out = context.createGain();
    out.gain.value = kind === 'hover' ? .028 : passing ? .045 : .08;
    out.connect(context.destination);
    // The body: a rounded tone that falls quickly, like a small switch seating.
    const tone = context.createOscillator();
    const body = context.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime((passing ? 1250 : 980) * pitch, now);
    tone.frequency.exponentialRampToValueAtTime((passing ? 760 : 400) * pitch, now + .04);
    body.gain.setValueAtTime(.0001, now);
    body.gain.exponentialRampToValueAtTime(1, now + .003);
    body.gain.exponentialRampToValueAtTime(.0001, now + (passing ? .04 : .06));
    tone.connect(body).connect(out);
    tone.start(now);
    tone.stop(now + .08);
    // The contact: a few milliseconds of filtered noise on top.
    if (!grain) {
      grain = context.createBuffer(1, Math.round(context.sampleRate * .012), context.sampleRate);
      const samples = grain.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 2;
    }
    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const contact = context.createGain();
    noise.buffer = grain;
    filter.type = 'bandpass';
    filter.frequency.value = (passing ? 3600 : 2800) * pitch;
    filter.Q.value = .8;
    contact.gain.value = .5;
    noise.connect(filter).connect(contact).connect(out);
    noise.start(now);
  } catch { /* No audio here: stay silent. */ }
}
