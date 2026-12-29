import { useEffect, useMemo, useRef, useState } from 'react';
import CraftGallery from './CraftGallery';
import CaseStudyVideo from './CaseStudyVideo';
import ProjectArtwork from './ProjectArtwork';
import usePullToClose from './usePullToClose';
import imageSizes from './content/image-sizes.json';
import videoMetadata from './content/video-metadata.json';
import StudyNavigator from './StudyNavigator';
import { renderInlineLinks as inline, scrollToAnchor, slugify } from './studyInline';
import { reducedMotion } from './settings';
import './case-study.css';

function Reveal({ children, delay = 0 }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        el.classList.add('cs-reveal--visible');
        observer.disconnect();
      }
    }, { threshold: Math.min(.1, 1 / Math.max(1, el.offsetHeight / window.innerHeight)) });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="cs-reveal" style={{ transitionDelay: delay + 'ms' }}>{children}</div>;
}

function Figures({ block, lead }) {
  return <div className={'cs-images cs-images--' + block.srcs.length} style={{ maxWidth: block.width }}>
    {block.srcs.map((src, i) => {
      const caption = block.captions?.[i];
      const alt = block.alts?.[i] || '';
      const [width, height] = imageSizes[src] || [];
      const video = videoMetadata[src];
      return <figure key={i} className="cs-figure"><div className="cs-images__pic" data-return-tile={src ? '' : undefined}
        style={video ? { aspectRatio: video.width / video.height } : undefined}>
        {!src ? <div className="cs-placeholder" aria-hidden="true" /> :
          /\.(mp4|mov|webm|ogg)$/i.test(src) ? <CaseStudyVideo src={src} label={caption || alt} {...video} /> :
          <img src={src} width={width} height={height} alt={alt}
            loading={lead || !width ? 'eager' : 'lazy'} decoding="async" />}
        </div>{caption && <figcaption className="cs-figcaption">{inline(caption)}</figcaption>}
      </figure>;
    })}
  </div>;
}

function Block({ block, lead = false, afterImage = false }) {
  switch (block.type) {
    case 'paragraph': return <p className="cs-paragraph">{inline(block.text)}</p>;
    case 'heading': return <h3 id={slugify(block.text)} className="cs-heading">{inline(block.text)}</h3>;
    case 'quote': return <blockquote className="cs-quote">{inline(block.text)}</blockquote>;
    case 'hmw': return <div className="cs-hmw-wrap"><h2 className="cs-hmw">{inline(block.text)}</h2></div>;
    case 'list': return <ul className="cs-list">{block.items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>;
    case 'code': return <pre className="cs-code" tabIndex={0} aria-label={(block.lang || 'Code') + ' example'}>
      <code>{block.lines.map((line, i) => <span key={i} className="cs-code__line">{line || ' '}</span>)}</code></pre>;
    case 'images': return <Figures block={block} lead={lead} />;
    case 'cols': return <div className={'cs-cols' + (afterImage ? ' cs-cols--after-image' : '')}>{block.columns.map((col, i) =>
      <div className="cs-cols__col" key={i}>{col.heading && <h3 className="cs-cols__heading">{inline(col.heading)}</h3>}
        {col.body && <p className="cs-cols__body">{inline(col.body)}</p>}</div>)}</div>;
  }
}

// v17 section rows alternate between right-column copy and full-width media.
function StudySection({ section }) {
  const rows = [];
  let inlineRow = [];
  let showTitle = true;
  function finishRow() {
    if (!showTitle && !inlineRow.length) return;
    rows.push(<Reveal key={rows.length}><section className={'cs-section' + (showTitle ? '' : ' cs-section--no-border')}>
      {showTitle ? <h2 id={section.id} className="cs-section__title">{section.title}</h2> : <div className="cs-section__title" />}
      <div className="cs-section__body">{inlineRow.map((block, i) =>
        <Reveal key={i} delay={i * 50}><Block block={block} /></Reveal>)}</div>
    </section></Reveal>);
    showTitle = false;
    inlineRow = [];
  }
  section.blocks.forEach((block, i) => {
    if (['images', 'hmw', 'cols'].includes(block.type)) {
      finishRow();
      rows.push(<Reveal key={rows.length}><Block block={block} afterImage={section.blocks[i - 1]?.type === 'images'} /></Reveal>);
    } else {
      inlineRow.push(block);
    }
  });
  finishRow();
  return rows;
}

function CloseButton({ onClose, label = 'Close case study', className = '', ...rest }) {
  function followPointer(event) {
    if (event.pointerType !== 'mouse' || event.buttons) return;
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    button.style.setProperty('--close-x', (event.clientX - rect.left - rect.width / 2) * .09 + 'px');
    button.style.setProperty('--close-y', (event.clientY - rect.top - rect.height / 2) * .09 + 'px');
  }

  function reset(event) {
    event.currentTarget.style.removeProperty('--close-x');
    event.currentTarget.style.removeProperty('--close-y');
  }

  return <button className={'craft-close ' + className} type="button" onClick={onClose} aria-label={label} {...rest}
    onPointerMove={followPointer} onPointerLeave={reset} onPointerCancel={reset}>
    <span aria-hidden="true" />
  </button>;
}

export default function CaseStudy({ study, origin, tile, fromList, onClose, footer }) {
  const { meta, sections } = study;
  const galleryOnly = study.media && !study.hasArticle;
  const contents = useMemo(() => [{ id: 'info', title: 'Info' }, ...sections], [sections]);
  const finalDesigns = sections.find(section => section.title === meta.finalDesigns);
  const reader = usePullToClose(onClose);
  const heading = useRef(null);
  const dialog = useRef(null);
  const footerRef = useRef(null);
  // The info button appears once the title and description have scrolled away. A gallery
  // opened on a picture part-way down starts scrolled, so there it shows straight away.
  const [pastIntro, setPastIntro] = useState(false);
  useEffect(() => {
    const pane = reader.current;
    const update = () => setPastIntro(pane.scrollTop > 120);
    update();
    pane.addEventListener('scroll', update, { passive: true });
    return () => pane.removeEventListener('scroll', update);
  }, [reader]);
  function toInfo() {
    reader.current.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    heading.current.focus({ preventScroll: true });
  }
  useEffect(() => {
    const el = footerRef.current;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        el.dataset.visible = '';
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    heading.current.focus({ preventScroll: true });
    function key(event) {
      if (event.key === 'Escape' && !dialog.current?.open && !document.fullscreenElement && !document.querySelector('.cs-video[popover]')) {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  // Every way out (X, backdrop, Esc, in-page link) plays the exit animation first.
  function closeDialog() {
    const el = dialog.current;
    if (!el?.open || 'closing' in el.dataset) return;
    el.dataset.closing = '';
    Promise.allSettled(el.getAnimations().map(animation => animation.finished)).then(() => el.close());
  }
  function follow(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    scrollToAnchor(event.currentTarget.hash.slice(1));
  }

  return <main ref={reader} className="case-study" data-case-origin={origin} aria-labelledby="case-heading">
    <div className="study-content">
      <div className="study-header-wrap"><div className="study-layout">
        <header className="study-intro">
          {!galleryOnly && tile && <div data-case-cover data-return-tile={tile.id} className={'case-cover ' + (tile.item ? 'craft-tile' : 'tile-' + tile.id)}
            style={{ '--ratio': tile.canvas[2] / tile.canvas[3] }}>
            <ProjectArtwork study={tile} eager />
          </div>}
          <h1 id="case-heading" ref={heading} tabIndex={-1}>{meta.title}</h1>
          {meta.date && <p className="study-date">{meta.date}</p>}
          <div className="study-summary" id="info">{meta.about.map((text, i) => <p key={i}>{inline(text)}</p>)}</div>
          {(finalDesigns || study.whyNoAI.length > 0) && <div className="study-actions">
            {finalDesigns && <a href={'#' + finalDesigns.id} onClick={follow}>View final designs <img src="/icons/arrow-black.svg" width="18" height="18" alt="" /></a>}
            {study.whyNoAI.length > 0 && <button type="button" onClick={() => dialog.current.showModal()}>Why couldn’t AI do this?</button>}
          </div>}
        </header>
      </div></div>
      {(sections.length > 0 || study.intro.length > 0) && <article className="study-body-wrap" aria-label={meta.title + ' case study'} style={{ '--cs-accent': meta.accent }}>
        <div className="study-body-inner"><div className="cs-body">
          {study.intro.map((block, i) => <Reveal key={i}><Block block={block} lead={i === 0} /></Reveal>)}
          {sections.map(section => <StudySection key={section.id} section={section} />)}
        </div></div>
      </article>}
      {study.media && <CraftGallery items={study.media} fromList={fromList}
        lead={galleryOnly && study.canvas ? study : null}
        selected={galleryOnly ? tile?.item : null} />}
    </div>
    {sections.length > 0 && <StudyNavigator reader={reader} contents={contents} />}
    <CloseButton className="study-info" onClose={toInfo} label={'Back to the top: about ' + meta.title} title="About this project"
      data-shown={pastIntro ? '' : undefined} inert={!pastIntro} />
    <CloseButton onClose={onClose} />
    {study.whyNoAI.length > 0 && <dialog ref={dialog} className="study-dialog" aria-labelledby="why-title"
      onClose={() => {
        delete dialog.current?.dataset.closing;
        dialog.current?.querySelectorAll('video').forEach(video => video.pause());
      }}
      onCancel={event => { event.preventDefault(); closeDialog(); }}
      onClick={event => {
        if (event.target.closest('a[href^="#"]')) { closeDialog(); return; }
        const bounds = dialog.current.getBoundingClientRect();
        if (event.target === dialog.current && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) closeDialog();
      }}>
      <header><h2 id="why-title">Why couldn’t AI do this?</h2>
        <CloseButton className="study-dialog__close" onClose={closeDialog} label="Close explanation" /></header>
      {study.whyNoAI.map((block, i) => <Block key={i} block={block} />)}
    </dialog>}
    <div className="study-footer" ref={footerRef}>{footer}</div>
  </main>;
}
