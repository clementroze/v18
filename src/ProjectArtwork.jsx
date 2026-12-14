export default function ProjectArtwork({ study, eager = false }) {
  return study.meta.cover && <img className="project-artwork" src={study.meta.cover}
    loading={eager || !study.item ? 'eager' : 'lazy'} decoding="async" alt={study.meta.coverAlt || ''} draggable={false} />;
}
