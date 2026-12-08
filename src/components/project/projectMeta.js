/**
 * Project page helpers — pure, unit-tested.
 */

/** "Client · Category · Year", plus the photo count for photo projects. */
export function metaLine(project) {
  const parts = [project.client, project.category, project.year];
  if (project.type === 'photo') {
    const n = project.tiles.length;
    parts.push(`${n} photograph${n === 1 ? '' : 's'}`);
  }
  return parts.filter((p) => p !== null && p !== undefined && p !== '').join(' · ');
}

/** The project after this one in wall order, wrapping round to the first. */
export function nextProject(projects, slug) {
  if (!projects.length) return null;
  const i = projects.findIndex((p) => p.slug === slug);
  if (i < 0) return projects[0];
  const next = projects[(i + 1) % projects.length];
  return next.slug === slug ? null : next;
}

/**
 * Photos after the cover go in two columns, alternating, so the second
 * column (set lower in CSS) staggers against the first. Indexes are kept
 * so a click knows which photo it was.
 */
export function splitColumns(tiles) {
  const cols = [[], []];
  tiles.slice(1).forEach((t, k) => cols[k % 2].push({ tile: t, index: k + 1 }));
  return cols;
}

/** Credits as one list of [role, name], left column then right. */
export function creditRows(credits) {
  const rows = [...(credits?.left || []), ...(credits?.right || [])];
  return rows
    .filter((c) => c && (c.role || c.name))
    .map((c) => [String(c.role || '').trim(), String(c.name || '').trim()]);
}
