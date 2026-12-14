// Gallery pieces have individual Work cards. Article figures return to the
// project's single card, with the largest visible figure taking the lead.
export default function studyReturn(page, origin) {
  const reader = page.querySelector('.case-study');
  const viewport = reader.getBoundingClientRect();
  const matches = [];
  for (const source of reader.querySelectorAll('[data-return-tile]')) {
    const rect = source.getBoundingClientRect();
    const width = Math.min(rect.right, viewport.right) - Math.max(rect.left, viewport.left);
    const height = Math.min(rect.bottom, viewport.bottom) - Math.max(rect.top, viewport.top);
    if (width <= 0 || height <= 0) continue;
    const id = source.dataset.returnTile;
    const card = (id && page.querySelector('[data-tile="' + CSS.escape(id) + '"]')) || origin;
    if (card) matches.push({ source, card, area: width * height });
  }
  matches.sort((a, b) => b.area - a.area);
  matches.forEach((match, index) => {
    match.name = 'study-image-' + index;
    match.source.style.viewTransitionName = match.name;
  });

  return {
    land() {
      const used = new Set();
      for (const match of matches) {
        const { card, name } = match;
        const tile = card.closest('li');
        if (used.has(card)) {
          // View transitions require one unique destination per source. An
          // empty sibling lets additional images fade into the same bounds.
          match.target = document.createElement('span');
          match.target.className = 'study-return-target';
          tile.append(match.target);
        } else {
          used.add(card);
          tile.dataset.returned = '';
          match.target = card;
        }
        match.target.style.viewTransitionName = name;
      }
      return [...used].map(card => card.querySelector('img'));
    },
    clear() {
      for (const { source, target, card } of matches) {
        source.style.removeProperty('view-transition-name');
        if (target === card) card.style.removeProperty('view-transition-name');
        else target?.remove();
      }
    },
  };
}
