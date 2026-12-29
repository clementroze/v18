import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { layoutSwitchThreshold } from './useMosaicPan';
import { galleryOrigin, workStudies } from './studies';
import { tick } from './settings';

// The selected projects, in order, with the role shown beside each name.
const selected = [
  { slug: 'ibm', role: 'Internship' },
  { slug: 'google', role: 'Student project' },
  { slug: 'frog', role: 'Internship' },
  { slug: 'microsoft', role: 'Student project' },
  { slug: 'gcai', role: 'Freelancing' },
  { slug: 'replit', role: 'Internship' },
].map(entry => {
  const project = workStudies.find(study => study.meta.slug === entry.slug);
  if (!project) throw new Error('Missing project Markdown for ' + entry.slug);
  return { ...entry, project };
});

const previewImage = slug => 'image-set(' +
  'url("/previews/' + slug + '.avif") type("image/avif"), ' +
  'url("/previews/' + slug + '.webp") type("image/webp"))';

export default function WorkRows({ study, offsets, footer, settled, switched, children }) {
  const reader = useRef(null);
  const list = useRef(null);
  const preview = useRef(null);
  const position = useRef({ x: 0, y: 0 });
  const target = useRef({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(null);
  const pointerAt = useRef(null);
  // The preview keeps its last image while it fades out.
  const [shown, setShown] = useState(null);

  function updateScroll(node) {
    offsets.current.row = node.scrollTop;
    node.toggleAttribute('data-scrolled', node.scrollTop >= layoutSwitchThreshold);
    // Once the layout switch has appeared it stays, in either layout, until the footer.
    offsets.current.switch ||= node.scrollTop >= layoutSwitchThreshold;
    node.toggleAttribute('data-switch', offsets.current.switch);
  }

  useLayoutEffect(() => {
    const node = reader.current;
    const index = node.querySelector('.project-index');
    // Arriving from the Grid/Row switch always starts at the top, just far enough down that the
    // switch itself is still showing. A fresh load in this layout starts at the very top.
    node.scrollTop = switched ? layoutSwitchThreshold : 0;
    updateScroll(node);

    const observer = new IntersectionObserver(entries => {
      let delay = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.style.setProperty('--row-delay', delay + 'ms');
        entry.target.dataset.visible = '';
        observer.unobserve(entry.target);
        delay += 58;
      }
    }, { root: node });
    index.querySelectorAll('li').forEach(row => observer.observe(row));
    const footerObserver = new IntersectionObserver(([entry]) => {
      node.toggleAttribute('data-at-footer', entry.isIntersecting);
    }, { root: node, rootMargin: '0px 0px 24px' });
    footerObserver.observe(node.querySelector('footer'));
    return () => {
      observer.disconnect();
      footerObserver.disconnect();
    };
  }, [offsets]);

  // The preview trails the pointer with a spring.
  useEffect(() => {
    let frame = requestAnimationFrame(function follow() {
      const at = position.current;
      at.x += (target.current.x - at.x) * .1;
      at.y += (target.current.y - at.y) * .1;
      if (preview.current) preview.current.style.transform = 'translate(' + at.x + 'px, ' + at.y + 'px)';
      frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (hovered) setShown(hovered);
  }, [hovered]);
  useEffect(() => {
    if (study) setHovered(null);
  }, [study]);

  // The preview keeps to the right of the row, in the gap after the grey description and
  // before the arrow. It only follows the pointer up and down.
  function besideDescription(event) {
    const half = preview.current.offsetWidth / 2;
    let textEnd = -Infinity, arrowStart = Infinity;
    for (const row of list.current.querySelectorAll('li a')) {
      const text = document.createRange();
      text.selectNodeContents(row.querySelector('.project-category'));
      textEnd = Math.max(textEnd, text.getBoundingClientRect().right);
      arrowStart = Math.min(arrowStart, row.querySelector('.project-arrow img').getBoundingClientRect().left);
    }
    // Centre it in the gap when it fits; otherwise start it just after the longest description.
    const x = arrowStart - textEnd >= half * 2 + 48 ? (textEnd + arrowStart) / 2 : textEnd + 24 + half;
    return { x: Math.min(window.innerWidth - half - 16, x), y: event.clientY };
  }

  function enter(entry, event) {
    // Start under the pointer instead of travelling from the last position.
    target.current = besideDescription(event);
    position.current = { ...target.current };
    setHovered(entry);
    // Sound only when the pointer moved onto the row, not when scrolling slid the row under it.
    const at = pointerAt.current;
    if (!at || at.x !== event.clientX || at.y !== event.clientY) tick('hover');
    pointerAt.current = { x: event.clientX, y: event.clientY };
  }

  return <main className="work-two work-rows" data-settled={settled ? '' : undefined} aria-label="Selected work" ref={reader}
    inert={study ? true : undefined}
    onScroll={event => updateScroll(event.currentTarget)}>
    {children}
    <div className="project-index" ref={list} onMouseMove={event => { target.current = besideDescription(event); pointerAt.current = { x: event.clientX, y: event.clientY }; }}>
      <h2 className="project-index-label">Selected work</h2>
      <ul>
        {selected.map(entry => <li key={entry.slug}>
          <a href={entry.project.href} data-row-origin={galleryOrigin(entry.project)}
            style={{ '--accent': entry.project.meta.accent }}
            onMouseEnter={event => enter(entry, event)} onMouseLeave={() => setHovered(null)}>
            <span className="project-name">{entry.project.meta.title}</span>
            <span className="project-category">{entry.role}</span>
            <span className="project-arrow"><img src="/icons/arrow-black.svg" width="24" height="24" alt="" /></span>
          </a>
        </li>)}
      </ul>
    </div>
    <div ref={preview} className="project-preview" data-open={hovered && !study ? '' : undefined} aria-hidden="true"
      style={shown ? { backgroundColor: shown.project.meta.accent, backgroundImage: previewImage(shown.slug) } : undefined} />
    {footer}
  </main>;
}
