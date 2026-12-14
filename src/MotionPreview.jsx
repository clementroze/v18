import { useState } from 'react';
import App from './App';
import { studyFor } from './studies';

const requested = new URLSearchParams(location.search).get('motion');
const preview = import.meta.env.DEV || requested === 'blur' || requested === 'slide';

export default function MotionPreview() {
  const [route, setRoute] = useState(location.pathname);
  const [override, setOverride] = useState(() => {
    if (requested === 'blur' || requested === 'slide') return requested;
    return preview ? sessionStorage.getItem('text-motion') : null;
  });
  const mode = override || (studyFor(route) ? 'blur' : 'slide');
  const [replay, setReplay] = useState(0);
  function select(value) {
    setOverride(value);
    sessionStorage.setItem('text-motion', value);
  }
  return <div data-text-motion={mode}>
    <App key={replay} route={route} setRoute={setRoute} />
    {preview && <details className="motion-preview" open={requested === 'blur' || requested === 'slide'}>
      <summary>Motion debug</summary>
      <label>Text entrance
        <select value={mode} onChange={event => select(event.target.value)}>
          <option value="slide">Original slide</option>
          <option value="blur">Blur into focus</option>
        </select>
      </label>
      <button type="button" onClick={() => setReplay(value => value + 1)}>Replay page entrance</button>
    </details>}
  </div>;
}
