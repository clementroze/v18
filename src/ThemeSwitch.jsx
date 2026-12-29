import { useEffect, useState } from 'react';
import PillSwitch from './PillSwitch';

const KEY = 'theme';
const device = matchMedia('(prefers-color-scheme: light)');
const options = [
  ['dark', 'Dark theme', <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8 5.6 5.6 0 1 0 13.2 9.6Z" />],
  ['light', 'Light theme', <><circle cx="8" cy="8" r="2.6" /><path d="M8 1.6v1.2M8 13.2v1.2M1.6 8h1.2M13.2 8h1.2M3.5 3.5l.85.85M11.65 11.65l.85.85M3.5 12.5l.85-.85M11.65 4.35l.85-.85" /></>],
  ['device', 'Match device theme', <><rect x="3" y="3.4" width="10" height="6.8" rx="1.2" /><path d="M1.8 12.6h12.4" /></>],
];

function stored() {
  try {
    const value = localStorage.getItem(KEY);
    return options.some(([id]) => id === value) ? value : 'dark';
  } catch {
    return 'dark';
  }
}

function paint(preference) {
  const light = preference === 'light' || (preference === 'device' && device.matches);
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#eceae3' : '#101010');
}

function choose(preference) {
  try { localStorage.setItem(KEY, preference); } catch { /* Private mode: the choice lasts for this visit. */ }
  paint(preference);
  window.dispatchEvent(new CustomEvent('themepreference', { detail: preference }));
}

// Follow the device while "device" is chosen, and keep other tabs in step.
device.addEventListener('change', () => paint(stored()));
window.addEventListener('storage', event => {
  if (event.key !== KEY) return;
  paint(stored());
  window.dispatchEvent(new CustomEvent('themepreference', { detail: stored() }));
});

export default function ThemeSwitch() {
  const [preference, setPreference] = useState(stored);
  // More than one footer can be mounted at once; they all show the same choice.
  useEffect(() => {
    const sync = event => setPreference(event.detail);
    window.addEventListener('themepreference', sync);
    return () => window.removeEventListener('themepreference', sync);
  }, []);
  return <PillSwitch label="Theme" variant="theme-switch">
    {options.map(([id, label, icon]) =>
      <button key={id} type="button" aria-label={label} title={label} aria-pressed={preference === id} onClick={() => choose(id)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">{icon}</svg>
      </button>
    )}
  </PillSwitch>;
}
