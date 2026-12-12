/**
 * Project page helpers — pure, unit-tested.
 */

const PLACEHOLDER_DESC = /placeholder description|replace with editorial copy/i;

const ROLE_ALIASES = {
  director: ['direction', 'Direction'],
  directed: ['direction', 'Direction'],
  direction: ['direction', 'Direction'],
  edit: ['edit', 'Edit'],
  edited: ['edit', 'Edit'],
  editing: ['edit', 'Edit'],
  editor: ['edit', 'Edit'],
  music: ['music', 'Music'],
  score: ['music', 'Music'],
  scored: ['music', 'Music'],
  composed: ['music', 'Music'],
  composer: ['music', 'Music'],
  dop: ['dop', 'DOP'],
  'd.o.p': ['dop', 'DOP'],
  'd.o.p.': ['dop', 'DOP'],
  'director of photography': ['dop', 'DOP'],
  cinematography: ['dop', 'DOP'],
  shot: ['dop', 'DOP'],
  filmed: ['dop', 'DOP'],
  color: ['color', 'Color'],
  colour: ['color', 'Color'],
  colorist: ['color', 'Color'],
  grading: ['color', 'Color'],
  graded: ['color', 'Color'],
  compositing: ['compositing', 'Compositing'],
  production: ['production', 'Production'],
  produced: ['production', 'Production'],
  styling: ['styling', 'Styling'],
  styled: ['styling', 'Styling'],
  '3d': ['3d', '3D'],
};

const CREDIT_VERBS =
  '(?:directed|edited|scored|composed|shot|filmed|produced|written|performed|styled)';
const CREDIT_VERB_LIST = `${CREDIT_VERBS}(?:\\s*(?:,\\s*(?:and|&)|,|&|\\band\\b)\\s*${CREDIT_VERBS})*`;
const STANDALONE_PROSE_CREDIT_RE = new RegExp(
  `^(${CREDIT_VERB_LIST})\\s+by\\s+([^.,;]+?)(?:\\s*,\\s*(${CREDIT_VERB_LIST})\\s+by\\s+([^.,;]+?))*\\.?$`,
  'i',
);
const LEADING_PROSE_CLAUSE_RE = new RegExp(
  `(\\.\\s+)(${CREDIT_VERB_LIST})\\s+by\\s+([^.,;]+?),\\s+(?=[a-z])`,
  'gi',
);
const COLON_CREDIT_LINE_RE = /^([A-Za-z0-9][A-Za-z0-9 ,/&+.-]{0,38}?)\s*:\s*(.+)$/;

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normText(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeRoleToken(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return null;
  const low = clean.toLowerCase();
  if (ROLE_ALIASES[low]) {
    const [key, label] = ROLE_ALIASES[low];
    return { key, label };
  }
  const label = clean === low ? clean[0].toUpperCase() + clean.slice(1) : clean;
  return { key: low, label };
}

function splitRoles(roleStr) {
  return String(roleStr || '')
    .split(/\s*(?:,|\/|&|\band\b)\s*/i)
    .map(normalizeRoleToken)
    .filter(Boolean);
}

/** Drop a redundant leading "Role : " prefix inside a credit value (e.g. DOP -> "DOP : JC Baravian"). */
function stripRolePrefix(role, name) {
  const cleanName = String(name || '').trim();
  const cleanRole = String(role || '').trim();
  if (!cleanName || !cleanRole) return cleanName;
  const re = new RegExp(`^${escapeRegExp(cleanRole)}\\s*[:\\-–—]\\s*(.+)$`, 'i');
  const match = cleanName.match(re);
  return match ? match[1].trim() : cleanName;
}

/** True when two credit names refer to the same person (exact or initials + surname, e.g. JC Baravian / Jean Charles Baravian). */
function samePerson(a, b) {
  const na = normText(a).replace(/\./g, '');
  const nb = normText(b).replace(/\./g, '');
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = na.split(' ');
  const tb = nb.split(' ');
  if (ta.length < 2 || tb.length < 2) return false;
  if (ta[ta.length - 1] !== tb[tb.length - 1]) return false;
  const headA = ta.slice(0, -1);
  const headB = tb.slice(0, -1);
  const initA = headA.map((w) => w[0]).join('');
  const initB = headB.map((w) => w[0]).join('');
  return headA.join('') === initB || headB.join('') === initA;
}

function mergeCreditEntries(entries) {
  const rows = [];
  for (const [rawRole, rawName] of entries) {
    const name = stripRolePrefix(rawRole, rawName);
    const roles = splitRoles(rawRole);
    if (!roles.length && !name) continue;

    // 1. Exact same person: combine roles without duplicates.
    let target = name ? rows.find((r) => normText(r.name) === normText(name)) : null;

    // 2. Same role(s) with abbreviated vs fuller name (e.g. JC Baravian / Jean Charles Baravian).
    if (!target && name && roles.length) {
      const keys = new Set(roles.map((r) => r.key));
      target = rows.find(
        (r) => r.roles.some((x) => keys.has(x.key)) && samePerson(r.name, name),
      );
    }

    if (target) {
      const existingKeys = new Set(target.roles.map((r) => r.key));
      const incomingKeys = new Set(roles.map((r) => r.key));
      const allExistingInIncoming =
        target.roles.length > 0 && target.roles.every((r) => incomingKeys.has(r.key));
      if (allExistingInIncoming && roles.length > target.roles.length) {
        // Incoming entry is a superset (e.g. "Director, edit, music" over "Direction" + "Music"): keep its fuller order.
        target.roles = [...roles];
      } else {
        for (const r of roles) {
          if (!existingKeys.has(r.key)) {
            target.roles.push(r);
            existingKeys.add(r.key);
          }
        }
      }
      if (name.length > target.name.length) target.name = name;
    } else {
      rows.push({ roles: [...roles], name });
    }
  }
  return rows.map((r) => [r.roles.map((x) => x.label).join(', '), r.name]);
}

function isColonCreditLine(line) {
  const m = line.match(COLON_CREDIT_LINE_RE);
  if (!m) return null;
  const role = m[1].trim();
  const name = m[2].trim();
  if (!role || !name) return null;
  if (/^https?$/i.test(role)) return null;
  if (/[.!?]/.test(role)) return null;
  if (role.split(/\s+/).length > 5) return null;
  return [role, name];
}

function parseProseCreditSentence(sentence) {
  const trimmed = sentence.trim();
  if (!STANDALONE_PROSE_CREDIT_RE.test(trimmed)) return null;
  const out = [];
  const clauseRe = new RegExp(`(${CREDIT_VERB_LIST})\\s+by\\s+([^.,;]+)`, 'gi');
  let m;
  while ((m = clauseRe.exec(trimmed)) !== null) {
    out.push([m[1].trim(), m[2].trim()]);
  }
  return out.length ? out : null;
}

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
 * Promote `tiles[heroIndex]` (the photo clicked on the wall, or selected when
 * clicking the title) to index 0 as the cover hero, placing the default hero
 * (`tiles[0]`) directly below it at index 1 followed by the remaining photos.
 */
export function reorderHeroTiles(tiles, heroIndex = 0) {
  if (!Array.isArray(tiles) || tiles.length <= 1) return tiles || [];
  const idx = Number.isInteger(heroIndex) ? heroIndex : 0;
  if (idx <= 0 || idx >= tiles.length) return tiles;
  return [tiles[idx], ...tiles.slice(0, idx), ...tiles.slice(idx + 1)];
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

/** Credits as one cleaned, deduplicated list of [role, name], left column then right. */
export function creditRows(credits) {
  const raw = [...(credits?.left || []), ...(credits?.right || [])]
    .filter((c) => c && (c.role || c.name))
    .map((c) => [String(c.role || '').trim(), String(c.name || '').trim()]);
  return mergeCreditEntries(raw);
}

/**
 * Return cleaned { description, credits } for a project page without repeating
 * credits across both the prose description and the structured credits table,
 * and without showing placeholder descriptions.
 */
export function projectCopy(project) {
  const rawDesc = typeof project?.description === 'string' ? project.description.trim() : '';
  const structuredRaw =
    project?.type === 'film'
      ? [...(project.credits?.left || []), ...(project.credits?.right || [])]
          .filter((c) => c && (c.role || c.name))
          .map((c) => [String(c.role || '').trim(), String(c.name || '').trim()])
      : [];

  if (!rawDesc || PLACEHOLDER_DESC.test(rawDesc)) {
    return { description: '', credits: mergeCreditEntries(structuredRaw) };
  }

  if (project?.type !== 'film') {
    return { description: rawDesc, credits: [] };
  }

  const proseExtracted = [];
  const colonExtracted = [];
  const keptLines = [];

  for (const rawLine of rawDesc.split('\n')) {
    const line = rawLine.trim();
    if (!line) {
      keptLines.push('');
      continue;
    }
    const colon = isColonCreditLine(line);
    if (colon) {
      colonExtracted.push(colon);
      continue;
    }
    const standalone = parseProseCreditSentence(line);
    if (standalone) {
      proseExtracted.push(...standalone);
      continue;
    }
    keptLines.push(line);
  }

  const knownNames = new Set(
    [...structuredRaw, ...proseExtracted, ...colonExtracted]
      .map(([, n]) => normText(n))
      .filter(Boolean),
  );

  // Strip embedded standalone credit sentences or leading credit clauses when those people are already in credits.
  const cleanedLines = keptLines.map((line) => {
    if (!line || knownNames.size === 0) return line;
    // 1. Split into sentences and drop pure credit sentences whose credited people are already in the credits list.
    const sentences = line.match(/[^.!?]+[.!?]*\s*/g) || [line];
    const filtered = sentences.filter((s) => {
      const parsed = parseProseCreditSentence(s);
      if (!parsed) return true;
      const allKnown = parsed.every(([, person]) =>
        [...knownNames].some((kn) => samePerson(kn, person)),
      );
      return !allKnown;
    });
    // 2. Remove leading credit clauses on remaining sentences, joining cleanly to the prior sentence.
    const joined = filtered.join('').replace(/\s{2,}/g, ' ').trim();
    return joined
      .replace(LEADING_PROSE_CLAUSE_RE, (full, _sep, _verbs, person) =>
        [...knownNames].some((kn) => samePerson(kn, person)) ? ', ' : full,
      )
      .replace(/\s{2,}/g, ' ')
      .trim();
  });

  const description = cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const credits = mergeCreditEntries([...structuredRaw, ...proseExtracted, ...colonExtracted]);
  return { description, credits };
}

function formatRatio(ar) {
  if (!Number.isFinite(ar) || ar <= 0) return '';
  if (Math.abs(ar - 16 / 9) < 0.05) return '16:9';
  if (Math.abs(ar - 4 / 3) < 0.05) return '4:3';
  if (Math.abs(ar - 2.39) < 0.08) return '2.39:1';
  if (Math.abs(ar - 1) < 0.04) return '1:1';
  if (Math.abs(ar - 4 / 5) < 0.04) return '4:5';
  if (Math.abs(ar - 9 / 16) < 0.04) return '9:16';
  return `${ar.toFixed(2)}:1`;
}

/**
 * Structured monograph specifications for the project sheet's bottom-left grid.
 * Omits Client, Category, Year, and photo count because metaLine already shows them.
 */
export function projectSpecs(project, position = null, total = null) {
  const specs = [];
  specs.push(['Medium', project.type === 'film' ? 'Film' : 'Photography']);
  if (project.type === 'film') {
    const ratio = formatRatio(project.tiles?.[0]?.aspectRatio);
    if (ratio) specs.push(['Format', ratio]);
  }
  if (position && total) {
    const pad = (n) => String(n).padStart(2, '0');
    specs.push(['Archive', `${pad(position)} / ${pad(total)}`]);
  }
  return specs;
}
