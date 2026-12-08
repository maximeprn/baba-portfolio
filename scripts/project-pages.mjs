#!/usr/bin/env node
/**
 * After `vite build`: write dist/<slug>/index.html for every project, each a
 * copy of dist/index.html with that project's title, text, link and share
 * image (plan spec S10), and a sitemap.xml that lists them.
 *
 * The React app still takes over on load; these files only make link
 * previews and crawlers see the right tags. If a page is missing, Vercel's
 * rewrite serves the plain index.html and the project still opens.
 *
 * Reads src/data/cms.json only. Writes nothing outside dist/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildProjects } from '../src/utils/projects.js';
import { projectSeo, renderProjectHtml, renderSitemap } from '../src/utils/projectSeo.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const cms = JSON.parse(fs.readFileSync(path.join(root, 'src/data/cms.json'), 'utf8'));

const projects = buildProjects(
  { films: cms.films, photoProjects: cms.photoProjects, wallOrder: cms.wall?.order ?? null },
  { warn: (message) => console.warn(`[project-pages] ${message}`) },
);

// Never overwrite a real built file or folder (assets, fonts, photos…).
const reserved = new Set(fs.readdirSync(dist));
let written = 0;
for (const project of projects) {
  const folder = project.url.replace(/^\/+|\/+$/g, '');
  if (!folder || folder.includes('/') || reserved.has(folder)) {
    console.warn(`[project-pages] skipped "${project.url}": clashes with a built file`);
    continue;
  }
  // One bad project must not fail the deploy: it falls back to the plain page.
  try {
    const html = renderProjectHtml(template, projectSeo(project));
    fs.mkdirSync(path.join(dist, folder), { recursive: true });
    fs.writeFileSync(path.join(dist, folder, 'index.html'), html);
    written += 1;
  } catch (err) {
    console.warn(`[project-pages] skipped "${project.url}":`, err);
  }
}

fs.writeFileSync(path.join(dist, 'sitemap.xml'), renderSitemap(projects, ['/', '/photos']));
console.log(`[project-pages] wrote ${written} project pages and sitemap.xml (${projects.length + 2} URLs)`);
