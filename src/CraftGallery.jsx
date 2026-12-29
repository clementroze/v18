import { useLayoutEffect, useRef } from 'react';
import ProjectArtwork from './ProjectArtwork';
import CaseStudyVideo from './CaseStudyVideo';

export default function CraftGallery({ items, lead, selected, fromList }) {
  const target = useRef(null);
  useLayoutEffect(() => {
    // A row opens the project introduction, even when its first image is the return target.
    if (fromList) return;
    const piece = target.current;
    if (!piece) return;
    const reader = piece.closest('.case-study');
    const bounds = piece.getBoundingClientRect();
    const inset = Math.max(84, (reader.clientHeight - bounds.height) / 2);
    reader.scrollTop += bounds.top - reader.getBoundingClientRect().top - inset;
  }, [selected, fromList]);

  return <section className="study-gallery" aria-label="Project gallery">
    {lead && <div ref={!selected ? target : null} className={'case-cover tile-' + lead.id} data-return-tile={lead.id} data-case-cover={!selected || undefined}
      style={{ '--ratio': lead.canvas[2] / lead.canvas[3] }}>
      <ProjectArtwork study={lead} />
    </div>}
    {items.map(item => {
      const active = item === selected;
      const path = '/craft/' + item.id;
      return <figure key={item.id} className="craft-piece" ref={active ? target : null} data-return-tile={'craft-' + item.id} data-case-cover={active || undefined}
        style={{ '--source-width': item.width + 'px', aspectRatio: item.width + '/' + item.height }}>
        {item.video ? <CaseStudyVideo src={path + '.mp4'} poster={path + '.webp'}
          width={item.width} height={item.height} label={item.alt} /> :
          <img src={path + '.png'} alt={item.alt} width={item.width} height={item.height} draggable={false}
            srcSet={item.previewWidth ? path + '.webp ' + item.previewWidth + 'w, ' + path + '.png ' + item.width + 'w' : undefined}
            sizes="(max-width: 1160px) 94vw, 1080px" loading={active ? 'eager' : 'lazy'} decoding="async" />}
      </figure>;
    })}
  </section>;
}
