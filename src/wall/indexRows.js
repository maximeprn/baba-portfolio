/**
 * Index rows (S7) — pure, unit-tested.
 *
 * One row per project in the current filter. Client falls back to the
 * title (photo projects usually have no separate client); the Project
 * column shows the film title, or the category for a photo series.
 */
import { passesFilter } from './layout.js';

export const SORTS = ['client', 'year'];

export function indexRow(p) {
  const client = p.client || p.title;
  const project = p.type === 'film' ? p.title : (p.category || p.title);
  return { slug: p.slug, url: p.url, client, project, type: p.type === 'film' ? 'Film' : 'Photo', year: p.year ?? null, cover: p.tiles[0] };
}

const byText = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' });

/**
 * @param {object[]} items  wall items (reels are skipped)
 * @param {{filter?: string, sort?: 'client'|'year', dir?: 'asc'|'desc'}} opts
 */
export function indexRows(items, { filter = 'all', sort = 'client', dir = 'asc' } = {}) {
  const rows = items.filter((it) => it.kind !== 'reel' && passesFilter(it, filter)).map(indexRow);
  const sign = dir === 'desc' ? -1 : 1;
  rows.sort((a, b) => {
    if (sort === 'year') {
      // Projects with no year go last either way.
      if (a.year === null || b.year === null) return (a.year === null) - (b.year === null);
      return sign * (a.year - b.year) || byText(a.client, b.client);
    }
    return sign * byText(a.client, b.client) || byText(a.project, b.project);
  });
  return rows;
}
