import PillSwitch from './PillSwitch';
import { motionSetting, soundSetting, useSetting } from './settings';

const speaker = <path d="M2.4 6.3h2.3L8 3.5v9L4.7 9.7H2.4Z" />;
const kinds = {
  motion: [motionSetting, 'Animations', [
    ['on', 'Animations on', <><circle cx="10.6" cy="8" r="2.8" /><path d="M2 5.6h3.2M1.2 8h4M2 10.4h3.2" /></>],
    ['off', 'Animations off', <circle cx="8" cy="8" r="2.8" />],
  ]],
  sound: [soundSetting, 'Sound', [
    ['on', 'Sound on', <>{speaker}<path d="M10.4 6.2q1.5 1.8 0 3.6M12.2 4.4q2.9 3.6 0 7.2" /></>],
    ['off', 'Sound off', <>{speaker}<path d="M10.6 6.4l3.2 3.2m0-3.2-3.2 3.2" /></>],
  ]],
};

// An on/off preference, drawn as the same pill as the theme switch.
export default function SettingSwitch({ kind }) {
  const [store, label, options] = kinds[kind];
  const value = useSetting(store);
  return <PillSwitch label={label} variant="theme-switch">
    {options.map(([id, name, icon]) =>
      <button key={id} type="button" aria-label={name} title={name} aria-pressed={value === id} onClick={() => store.set(id)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">{icon}</svg>
      </button>
    )}
  </PillSwitch>;
}
