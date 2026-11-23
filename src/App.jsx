import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="React starter home">
          <span className="wordmark-icon" aria-hidden="true">
            R
          </span>
          <span>React starter</span>
        </a>
        <span className="version-label">READY TO BUILD</span>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="eyebrow">
          <span className="status-dot" />
          Your workspace is ready
        </div>
        <h1 id="hero-title">
          A fresh start
          <br />
          <span>for your next idea.</span>
        </h1>
        <p className="hero-copy">
          React handles the interface. Plain CSS keeps the styling yours.
          Everything is set up so you can start building.
        </p>

        <div className="starter-card">
          <div className="card-copy">
            <span className="card-label">A tiny React interaction</span>
            <p>Click the button to see state in action.</p>
          </div>
          <button
            className="counter-button"
            type="button"
            onClick={() => setCount((value) => value + 1)}
            aria-label={`Clicked ${count} ${count === 1 ? "time" : "times"}`}
          >
            <span>Clicks</span>
            <strong>{count}</strong>
            <span className="button-arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        </div>
      </section>

      <footer className="page-footer">
        <span>Built with React + CSS</span>
        <span className="footer-divider" aria-hidden="true">
          ·
        </span>
        <span>Make it yours.</span>
      </footer>
    </main>
  );
}
