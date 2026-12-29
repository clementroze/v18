import PillSwitch from './PillSwitch';
import Preferences from './Preferences';
import VersionStack from './VersionStack';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import useMosaicPan from './useMosaicPan';
import WorkRows from './WorkRows';
import listenForStudyPinch from './studyPinch';
import studyReturn from './studyReturn';
import { flushSync } from 'react-dom';
import CaseStudy from './CaseStudy';
import ProjectArtwork from './ProjectArtwork';
import { canvasStudies, craftTiles, galleryEntry, galleryOrigin, studyFor } from './studies';

import About from './About';
import { reducedMotion } from './settings';

function SiteNav({ label, path }) {
  return (
    <nav aria-label={label}>
      <a href="/" aria-current={path !== "/about" ? "page" : undefined}>Work</a>
      <a href="/about" aria-current={path === "/about" ? "page" : undefined}>About</a>
    </nav>
  );
}

const introWords = 'Clément designs and builds web experiences that are'.split(' ');

const wordStep = 58;
const headlineDuration = 640;
const headlineDelay = index => index * wordStep + (index >= introWords.length ? 55 : 0);
// The first card image arrives while the headline's second line is still coming in.
const artworkStart = headlineDelay(introWords.length + 2);

function Introduction({ id = 'intro-title' }) {
  function reveal(content, index) {
    return <span className="intro-word" style={{ '--reveal-delay': headlineDelay(index) + 'ms' }}>{content}</span>;
  }
  function quality(icon, label, index) {
    return <>{reveal(<i className="intro-icon" aria-hidden="true" style={{ '--icon': `url(/icons/${icon}.svg)` }} />, index)}{' '}{reveal(label, index + 1)}</>;
  }
  const qualitiesStart = introWords.length;
  return (
    <section className="intro" aria-labelledby={id} style={{ '--headline-duration': headlineDuration + 'ms' }}>
      <h1 id={id}>
        <span className="intro-line">{introWords.map((text, index) =>
          <Fragment key={index}>{index > 0 && ' '}{reveal(text, index)}</Fragment>
        )}</span>{' '}
        <span className="qualities">
          <span>{quality('accessible', 'accessible,', qualitiesStart)}</span>{' '}
          <span>{quality('intentional', 'intentional,', qualitiesStart + 2)}
            {' '}{reveal('and', qualitiesStart + 4)}</span>{' '}
          <span>{quality('beautiful', 'beautiful.', qualitiesStart + 5)}</span>
        </span>
      </h1>
    </section>
  );
}

const terraceTiles = [...canvasStudies, ...craftTiles];

function WorkCanvas({ study, closeStudy, settled }) {
  // Switching layout is its own animation, so the skip only covers the layout the page came back in.
  const [switched, setSwitched] = useState(false);
  // Open in the layout the visitor last chose. Grid keeps its first-load state.
  const [layout, setLayout] = useState(() => {
    try { return localStorage.getItem('work-layout') === 'row' ? 'row' : 'initial'; } catch { return 'initial'; }
  });
  const rows = layout === 'row';
  const offsets = useRef({ grid: 0, row: null });
  const plane = useMosaicPan(artworkStart, offsets);
  // The layout switch may have first appeared in the other layout; the grid picks that up on return.
  useLayoutEffect(() => {
    plane.current.closest('.work-two').toggleAttribute('data-switch', !!offsets.current.switch);
  }, [layout, plane]);
  function changeLayout(next) {
    if ((next === 'row') === rows) return;
    plane.current.dispatchEvent(new Event('canvasfreeze', { bubbles: true }));
    setLayout(next);
    setSwitched(true);
    try { localStorage.setItem('work-layout', next); } catch { /* Private mode: the choice lasts for this visit. */ }
  }
  const origin = study && galleryOrigin(study, galleryEntry(study, location.search));
  return (
    <>
    <main className="work-two work-grid" data-layout={layout} data-settled={settled ? '' : undefined} inert={study || rows ? true : undefined} tabIndex={0} aria-label="Work canvas. Scroll, drag, or use arrow keys to pan. Pinch, hold Command while scrolling, or use plus and minus to zoom.">
      <div className="canvas-viewport">
        <span className="canvas-greeting" aria-hidden="true">hi there :)</span>
        <Introduction />
        <section ref={plane} className="work canvas-plane" aria-label="Selected work">
          <ul className="gallery mosaic" aria-label="Project previews">
            {terraceTiles.map(project => {
              const [x, y, width, height] = project.canvas;
              return (
                <li key={project.id} className={project.item ? 'craft-tile' : 'tile-' + project.id} style={{ '--x': x, '--y': y, '--w': width, '--h': height }}>
                  <a className="canvas-card" data-tile={project.id} href={project.href} draggable={false}
                    aria-label={project.item ? project.item.alt + ' — open ' + project.meta.title + ' case study' : 'Open ' + project.meta.title + ' case study'}>
                    <ProjectArtwork study={project} />
                    <span className="canvas-title" aria-hidden="true">{project.meta.title}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
        <div className="canvas-footer"><Footer /></div>
      </div>
    </main>
    {rows && <WorkRows study={study} offsets={offsets} footer={<Footer />} settled={settled && !switched} switched={switched}><Introduction id="row-intro-title" /></WorkRows>}
    {!study && <PillSwitch label="Work layout">
      <button type="button" aria-pressed={!rows} onClick={() => changeLayout('grid')}>Grid</button>
      <button type="button" aria-pressed={rows} onClick={() => changeLayout('row')}>Row</button>
    </PillSwitch>}
    {study && <CaseStudy key={study.id} study={study} onClose={closeStudy} footer={<Footer />}
      fromList={rows} origin={origin} tile={terraceTiles.find(project => project.id === origin)} />}
    </>
  );
}

function Footer() {
  return (
    <footer>
      <nav aria-label="Contact">
        <span>Contact</span>
        <a href="mailto:cpr58@cornell.edu" target="_blank" rel="noopener noreferrer">Email</a>
        <a href="https://www.linkedin.com/in/clementroze" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href="https://x.com/TheBookie0" target="_blank" rel="noopener noreferrer">Twitter</a>
        <a href="https://dribbble.com/clementroze" target="_blank" rel="noopener noreferrer">Dribbble</a>
        <a href="/Clement-Roze-Resume.pdf" target="_blank" rel="noopener noreferrer">Résumé</a>
      </nav>
      <div className="footer-archive">
        <VersionStack />
        <div className="footer-meta"><span>© 2027 Clément Rozé</span><Preferences /></div>
      </div>
    </footer>
  );
}

export default function App() {
  const [route, setRoute] = useState(location.pathname);
  // Where a Work/About click is heading, so the nav highlight can start across while the page fades out.
  const [heading, setHeading] = useState(null);
  // Pages whose entrance has already played since this tab loaded. A reload or a new tab starts empty.
  const seen = useRef(new Set());
  const study = studyFor(route);
  const ref = useRef(null);
  const flight = useRef(null);
  const about = route === '/about';
  const exit = useRef(null);
  useLayoutEffect(() => {
    // Release the outgoing fade before the destination paints.
    exit.current?.cancel();
    exit.current = null;
    // A page that skips its staggered entrance still arrives softly: one fade, out of a slight
    // blur and rise, for the whole page at once. Not on the About wrapper itself, which holds
    // the fixed section switch and would drag it along.
    if (seen.current.has(about ? 'about' : 'work') && !reducedMotion.matches) {
      for (const part of ref.current.querySelectorAll(':scope > .work-two:not([inert]), .about > .reader, :scope > footer')) {
        part.animate([
          { opacity: 0, filter: 'blur(4px)', translate: '0 6px' },
          { opacity: 1, filter: 'blur(0)', translate: '0 0' },
        ], { duration: 380, easing: 'cubic-bezier(.32,.12,.28,1)' });
      }
    }
  }, [route]);
  const transitionStudy = useCallback((destination, historyMode, tile) => {
    const page = ref.current;
    const url = new URL(destination, location.origin);
    const opening = studyFor(url.pathname);
    const origin = page.querySelector('[data-case-origin]')?.dataset.caseOrigin;
    const tileId = opening ? tile || galleryOrigin(opening, galleryEntry(opening, url.search)) : origin;
    const rows = page.querySelector('.work-rows');
    const card = !rows && tileId ? page.querySelector('[data-tile="' + CSS.escape(tileId) + '"]') : null;
    const row = rows && origin && rows.querySelector('[data-row-origin="' + CSS.escape(origin) + '"]');
    flight.current?.cancel();
    if (opening && card) card.dispatchEvent(new Event('canvasfreeze', { bubbles: true }));
    const commit = () => {
      if (historyMode === 'push') history.pushState({ fromCanvas: true, tile }, '', destination);
      else if (historyMode === 'replace') history.replaceState(null, '', destination);
      flushSync(() => setRoute(url.pathname));
      if (!opening && origin) {
        card?.dispatchEvent(new Event('canvasreturn', { bubbles: true }));
        (row || card)?.focus({ preventScroll: true });
      }
    };
    if (!document.startViewTransition || reducedMotion.matches) {
      commit();
      return;
    }
    document.documentElement.dataset.studyMotion = opening ? 'open' : 'close';
    const returning = opening || rows ? null : studyReturn(page, card);
    const bounds = opening && card?.getBoundingClientRect();
    if (bounds && bounds.bottom > 0 && bounds.top < window.innerHeight) {
      card.dataset.sharedCard = '';
    }
    const transition = document.startViewTransition(async () => {
      if (flight.current !== active) return;
      commit();
      const images = opening ? [page.querySelector('[data-case-cover] img')] : returning?.land() ?? [];
      const pending = images.filter(image => image && !image.complete);
      if (pending.length) {
        await Promise.race([Promise.allSettled(pending.map(image => {
          image.loading = 'eager';
          return image.decode();
        })), new Promise(resolve => setTimeout(resolve, 150))]);
      }
    });
    const clear = () => {
      if (flight.current !== active) return;
      returning?.clear();
      card?.removeAttribute('data-shared-card');
      delete document.documentElement.dataset.studyMotion;
      flight.current = null;
    };
    const active = { cancel() { transition.skipTransition(); clear(); } };
    flight.current = active;
    transition.finished.finally(clear);
  }, [setRoute]);
  const closeStudy = useCallback(() => {
    if (history.state?.fromCanvas) history.back();
    else transitionStudy('/', 'replace');
  }, [transitionStudy]);

  useEffect(() => listenForStudyPinch(ref.current, closeStudy), [closeStudy]);

  useEffect(() => {
    const sync = () => {
      if ((location.pathname === '/about') !== about) seen.current.add(about ? 'about' : 'work');
      exit.current?.cancel();
      exit.current = null;
      if (!about && (studyFor(location.pathname) || (study && location.pathname !== '/about')))
        transitionStudy(location.pathname + location.search);
      else setRoute(location.pathname);
    };
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      exit.current?.cancel();
    };
  }, [about, study, transitionStudy]);
  useEffect(() => () => flight.current?.cancel(), []);
  useEffect(() => {
    document.title = 'Clément Rozé — ' + (study ? study.meta.title : about ? 'About' : 'Work');
  }, [about, study]);
  function setPressOrigin(event) {
    const link = event.target.closest('header nav a, aside nav button');
    if (!link || event.button !== 0) return;
    link.style.transformOrigin = event.nativeEvent.offsetX + 'px ' + event.nativeEvent.offsetY + 'px';
  }

  async function navigate(event) {
    const link = event.target.closest('a');
    if (!link || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    if (link.origin !== location.origin || link.target === '_blank') return;
    if (study && studyFor(link.pathname) && !link.hash) {
      event.preventDefault();
      history.replaceState(history.state, '', link.pathname);
      setRoute(link.pathname);
      return;
    }
    if (!about && (studyFor(link.pathname) || (study && link.getAttribute('href') === '/')) && !link.hash) {
      event.preventDefault();
      if (study) closeStudy();
      else transitionStudy(link.pathname + link.search, 'push', link.dataset.tile);
      return;
    }
    if (!['/', '/about'].includes(link.getAttribute('href'))) return;
    event.preventDefault();
    const destination = link.pathname;
    if (location.pathname === destination) {
      exit.current?.cancel();
      exit.current = null;
      setHeading(null);
      return;
    }
    if (exit.current) return;
    setHeading(destination);
    if (!reducedMotion.matches) {
      const fade = ref.current.animate([
        { '--content-opacity': '1' },
        { '--content-opacity': '0', offset: 0.85 },
        { '--content-opacity': '0' },
      ], { duration: 400, easing: 'cubic-bezier(.45, 0, .35, 1)', fill: 'forwards' });
      exit.current = fade;
      try {
        await fade.finished;
      } catch {
        setHeading(null);
        return; // Another navigation cancelled this exit.
      }

    }
    seen.current.add(about ? 'about' : 'work');
    window.scrollTo({ top: 0, behavior: 'instant' });
    history.pushState(null, '', destination);
    setRoute(destination);
    setHeading(null);
  }
  return (
    <div ref={ref} className="page" onClick={navigate} onPointerDown={setPressOrigin}>
      <header><div className="nav-blur" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div><SiteNav label="Primary" path={heading ?? route} /></header>
      {about ? <About settled={seen.current.has('about')} /> : <WorkCanvas study={study} closeStudy={closeStudy} settled={seen.current.has('work')} />}
      {about && <Footer />}
    </div>
  );
}
