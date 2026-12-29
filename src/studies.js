import craftGroups from './content/craft';
import { parseCase, parseBlocks } from './parseCase';

const documents = import.meta.glob('./work/*.md', { query: '?raw', import: 'default', eager: true });

function readStudy([path, raw]) {
  const { meta, blocks } = parseCase(raw);
  const slug = path.split('/').pop().slice(0, -3);
  const id = meta.tile || slug;
  const canvas = meta.canvas?.split(',').map(Number);
  if (canvas && (canvas.length !== 4 || !canvas.every(Number.isFinite) || canvas[2] <= 0 || canvas[3] <= 0)) {
    throw new Error(path + ' needs four canvas coordinates: x, y, width, height');
  }
  const intro = [];
  const sections = [];
  const ids = new Set(['info']);
  let body = intro;
  for (const block of blocks) {
    if (block.type === 'section') {
      const base = block.title.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').trim().replace(/[\s-]+/g, '-') || 'section';
      let anchor = base;
      for (let suffix = 2; ids.has(anchor); suffix++) anchor = base + '-' + suffix;
      ids.add(anchor);
      body = [];
      sections.push({ id: anchor, title: block.title, blocks: body });
    } else {
      body.push(block);
    }
  }
  return { id, slug, meta, canvas, intro, sections, hasArticle: blocks.length > 0, whyNoAI: parseBlocks((meta.whyNoAI || []).join('\n\n')), href: '/work-2/' + (meta.slug || id) };
}

const studies = Object.entries(documents).map(readStudy);
export const canvasStudies = studies.filter(study => study.canvas && study.meta.cover)
  .sort((a, b) => Number(a.meta.order || Infinity) - Number(b.meta.order || Infinity));

// A Craft group shares the existing case-study URL when that project already has one.
for (const group of craftGroups) {
  const study = studies.find(entry => entry.slug === group.slug);
  if (!study) throw new Error('Missing project Markdown for ' + group.slug);
  study.media = group.items;
}

const craftStudies = studies.filter(study => study.media?.length && !(study.hasArticle && study.canvas));
export const workStudies = [...new Set([...canvasStudies, ...craftStudies])];

export const craftTiles = craftStudies.flatMap(study => study.media.map(item => {
  const [column, row, width, height] = item.grid;
  return {
    id: 'craft-' + item.id,
    href: study.href + '?piece=' + item.id,
    meta: { cover: '/craft/' + item.id + '.webp', coverAlt: item.alt, title: study.meta.title },
    canvas: [column * 90, row * 90, width * 90 - 16, height * 90 - 16],
    item,
  };
}));

export function galleryEntry(study, search) {
  const piece = new URLSearchParams(search).get('piece');
  return study?.media?.find(item => item.id === piece);
}

export function galleryOrigin(study, entry) {
  if (study.hasArticle && study.canvas) return study.id;
  if (entry) return 'craft-' + entry.id;
  if (!study.canvas && study.media) return 'craft-' + study.media[0].id;
  return study.id;
}

export function studyFor(path) {
  if (path === '/work-2/order-book') path = '/work-2/frog';
  return studies.find(study => study.href === path || '/work-2/' + study.slug === path ||
    '/work-2/' + study.id === path || (study.meta.slug && '/work/' + study.meta.slug === path));
}
