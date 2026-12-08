/**
 * /:slug — one project's page (S8). Unknown slugs get the site's 404.
 */
import { useMemo } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

import Layout from '../components/layout/Layout';
import NotFound from '../components/NotFound';
import ProjectPage from '../components/project/ProjectPage';
import { useMorphState } from '../components/project/useMorph';
import { nextProject } from '../components/project/projectMeta';
import { projects, getWallProjectBySlug } from '../sanity/loader';

function ProjectView({ project }) {
  const location = useLocation();
  const morph = useMorphState(location.state);
  const next = useMemo(() => nextProject(projects, project.slug), [project.slug]);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const title = [project.title, project.client].filter(Boolean).join(' — ');
  return (
    <>
      <Helmet>
        <title>{`${title} | Basile Deschamps`}</title>
        {project.description && <meta name="description" content={project.description} />}
      </Helmet>
      <ProjectPage project={project} next={next} morph={morph} reduceMotion={reduceMotion} />
    </>
  );
}

export default function Project() {
  const { slug } = useParams();
  const project = getWallProjectBySlug(slug);
  if (!project) {
    return (
      <Layout>
        <NotFound />
      </Layout>
    );
  }
  // Keyed by slug so Next project starts a fresh page (and a fresh morph read).
  return <ProjectView key={project.slug} project={project} />;
}
