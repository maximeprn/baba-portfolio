/**
 * App — top-level router.
 *
 * Route trees:
 *   - /admin/*  → Sanity Studio (lazy-loaded, no site Layout)
 *   - /wall     → the new wall (until the switch-over, S11)
 *   - /, /photos, anything else → live pages, wrapped in Layout
 *   - /:slug    → a project page (unknown slugs show the 404)
 *
 * The Studio is split out so its ~3MB bundle doesn't load on the public site.
 */

import { lazy, Suspense } from 'react';
import { Routes, Route, Outlet } from 'react-router-dom';

import Layout from './components/layout/Layout';
import NotFound from './components/NotFound';
import Films from './pages/Films';
import Photos from './pages/Photos';
import { useGoogleAnalytics } from './utils/useGoogleAnalytics';

// Sanity Studio is heavy — code-split via React.lazy so the public bundle
// doesn't pay the cost.
const StudioPage = lazy(() => import('./pages/Studio'));

// The new wall (S4/S5), on its own route until the switch-over. Lazy so the
// live pages don't download it.
const WallPage = lazy(() => import('./pages/Wall'));
const ProjectRoute = lazy(() => import('./pages/Project'));


/** The live pages, inside the site Layout (navigation, smooth scroll, footer). */
function PublicLayout() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}


function App() {
  useGoogleAnalytics();

  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={null}>
            <StudioPage />
          </Suspense>
        }
      />
      <Route
        path="/wall"
        element={
          <Suspense fallback={null}>
            <WallPage />
          </Suspense>
        }
      />
      {/*
        The live pages sit under one layout route, so their static paths
        (/photos) outrank the project route below. A top-level /:slug next
        to a /* splat would otherwise catch /photos as a project.
      */}
      <Route element={<PublicLayout />}>
        <Route index element={<Films />} />
        <Route path="photos" element={<Photos />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route
        path="/:slug"
        element={
          <Suspense fallback={null}>
            <ProjectRoute />
          </Suspense>
        }
      />
    </Routes>
  );
}

export default App;
