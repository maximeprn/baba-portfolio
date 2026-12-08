import { defineType, defineField } from 'sanity';

/**
 * Wall order (singleton) — the order projects appear in on the new home
 * wall, films and photo projects mixed in one list (plan spec S1, open
 * question 1: "one hand-ordered list in the CMS").
 *
 * Projects left out of the list still appear, after it, newest first, so a
 * new film or photo project shows up without anyone editing this page.
 * src/utils/projects.js applies that rule.
 *
 * References are weak so deleting a film or a photo project never has to
 * wait for someone to remove it here first; a reference to something
 * deleted or hidden is simply skipped by the site.
 */
export const wall = defineType({
  name: 'wall',
  title: 'Wall order',
  type: 'document',
  fields: [
    defineField({
      name: 'projects',
      title: 'Projects, in order',
      description:
        'Drag to set the order on the home wall. Films and photo projects can be mixed. Anything not in this list appears after it, newest first.',
      type: 'array',
      of: [
        {
          type: 'reference',
          weak: true,
          to: [{ type: 'film' }, { type: 'photoProject' }],
        },
      ],
      validation: (Rule) => Rule.unique().warning('A project appears twice; the site keeps the first.'),
    }),
  ],
  preview: {
    select: { count: 'projects.length' },
    prepare: ({ count }) => ({
      title: 'Wall order',
      subtitle: count ? `${count} projects placed by hand` : 'Newest first (no projects placed yet)',
    }),
  },
});
