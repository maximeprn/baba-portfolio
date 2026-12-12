/**
 * /:slug — one project's page (S8). Unknown slugs get the site's 404.
 */
import { useMemo, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

import Layout from '../components/layout/Layout';
import NotFound from '../components/NotFound';
import ProjectPage from '../components/project/ProjectPage';
import { useMorphState } from '../components/project/useMorph';
import { nextProject } from '../components/project/projectMeta';
import { projects, getWallProjectBySlug } from '../sanity/loader';
import { projectSeo } from '../utils/projectSeo';

function ProjectView({ project }) {
  const location = useLocation();
  const morph = useMorphState(location.state);
  const [heroIndex] = useState(() => {
    if (Number.isInteger(location.state?.heroIndex)) return location.state.heroIndex;
    if (Number.isInteger(morph?.tileIndex)) return morph.tileIndex;
    return 0;
  });
  const next = useMemo(() => nextProject(projects, project.slug), [project.slug]);
  const position = useMemo(() => {
    const i = projects.findIndex((p) => p.slug === project.slug);
    return i >= 0 ? i + 1 : null;
  }, [project.slug]);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seo = useMemo(() => projectSeo(project), [project]);
  return (
    <>
      <Helmet>
        <title>{seo.title}</title>
        <meta name="description" content={seo.description} />
        <link rel="canonical" href={seo.url} />
        <meta property="og:title" content={seo.title} />
        <meta property="og:description" content={seo.description} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={seo.url} />
        <meta name="twitter:title" content={seo.title} />
        <meta name="twitter:description" content={seo.description} />
        {seo.image && <meta property="og:image" content={seo.image} />}
        {seo.image && <meta name="twitter:image" content={seo.image} />}
      </Helmet>
      <ProjectPage
        project={project}
        next={next}
        position={position}
        total={projects.length}
        morph={morph}
        heroIndex={heroIndex}
        reduceMotion={reduceMotion}
      />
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
