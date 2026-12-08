import { getPublishedId } from 'sanity';

/**
 * Slug check shared by films and photo projects.
 *
 * On the new site every project lives at /<slug>, whatever its type, so a
 * film and a photo project must not share a slug. Sanity's default check
 * only compares documents of the same type, hence this one.
 *
 * Every version of the document being edited (draft, published, release)
 * is excluded so it never collides with itself. Must return a boolean.
 */
export async function isUniqueProjectSlug(slug, context) {
  const { document, getClient } = context;
  if (!document?._id || !slug) return true;
  const client = getClient({ apiVersion: '2025-02-19' });
  return client.fetch(
    `!defined(*[
      _type in ["film", "photoProject"] &&
      !sanity::versionOf($published) &&
      slug.current == $slug
    ][0]._id)`,
    { published: getPublishedId(document._id), slug },
  );
}
