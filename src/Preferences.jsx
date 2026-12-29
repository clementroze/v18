import { useEffect, useId, useRef, useState } from 'react';
import ThemeSwitch from './ThemeSwitch';
import SettingSwitch from './SettingSwitch';
import { tick } from './settings';

// One entry per preference. Rows open nearest the button first, so the first entry sits lowest.
const rows = [<ThemeSwitch key="theme" />, <SettingSwitch key="motion" kind="motion" />, <SettingSwitch key="sound" kind="sound" />];

export default function Preferences() {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const panel = useId();
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current.contains(event.target)) setOpen(false);
    }
    function key(event) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      root.current.querySelector('.prefs-toggle').focus();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);
  return <div ref={root} className="prefs" data-open={open ? '' : undefined} style={{ '--rows': rows.length }}>
    <div id={panel} className="prefs-panel" inert={!open}>
      {rows.map((row, index) => <div key={row.key} className="prefs-row" style={{ '--row': index }}>{row}</div>)}
    </div>
    <button type="button" className="prefs-toggle" aria-label="Preferences" title="Preferences"
      aria-expanded={open} aria-controls={panel} onClick={() => { tick(); setOpen(value => !value); }}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M2.5 5h11M2.5 11h11" />
        <circle cx="5.5" cy="5" r="1.9" /><circle cx="10.5" cy="11" r="1.9" />
      </svg>
    </button>
  </div>;
}
