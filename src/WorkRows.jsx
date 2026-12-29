import { useLayoutEffect, useRef } from 'react';
import { layoutSwitchThreshold } from './useMosaicPan';
import { galleryOrigin, workStudies } from './studies';

// Each project has one row, even when several of its pieces appear on the canvas.
const byYear = new Map();
for (const project of workStudies) {
  // Dates include seasons and abbreviated ranges like "2024 - 26".
  const dates = project.meta.date?.match(/\d+/g);
  const year = dates ? dates.at(-1).padStart(4, dates[0]) : 'Other';
  if (!byYear.has(year)) byYear.set(year, []);
  const group = byYear.get(year);
  if (project.meta.category === 'Internship') group.unshift(project);
  else group.push(project);
}
const years = [...byYear].sort(([a], [b]) => (Number(b) || 0) - (Number(a) || 0));

export default function WorkRows({ study, offsets, footer, children }) {
  const reader = useRef(null);

  function updateScroll(node) {
    offsets.current.row = node.scrollTop;
    node.toggleAttribute('data-scrolled', node.scrollTop >= layoutSwitchThreshold);
  }

  useLayoutEffect(() => {
    const node = reader.current;
    const list = node.querySelector('.project-index');
    // Keep the headline aligned on switch, but never skip the first project.
    const firstOffset = Math.min(offsets.current.grid, list.offsetTop - 100);
    node.scrollTop = Math.max(layoutSwitchThreshold, offsets.current.row ?? firstOffset);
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
    list.querySelectorAll('li').forEach(row => observer.observe(row));
    const footerObserver = new IntersectionObserver(([entry]) => {
      node.toggleAttribute('data-at-footer', entry.isIntersecting);
    }, { root: node, rootMargin: '0px 0px 24px' });
    footerObserver.observe(node.querySelector('footer'));
    return () => {
      observer.disconnect();
      footerObserver.disconnect();
    };
  }, [offsets]);

  return <main className="work-two work-rows" aria-label="Work by year" ref={reader}
    inert={study ? true : undefined}
    onScroll={event => updateScroll(event.currentTarget)}>
    {children}
    <div className="project-index">
      {years.map(([year, entries]) => <ul key={year} aria-label={String(year)}>
        {entries.map((project, index) => <li key={project.slug}>
          {index === 0 && <span className="project-year">{year}</span>}
          <a href={project.href} data-row-origin={galleryOrigin(project)}>
            <span>{project.meta.title}</span>
            <span className="project-category">{project.meta.category}</span>
            <img src="/icons/arrow-black.svg" width="28" height="28" alt="" />
          </a>
        </li>)}
      </ul>)}
    </div>
    {footer}
  </main>;
}
