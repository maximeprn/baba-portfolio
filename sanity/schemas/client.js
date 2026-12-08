import { defineType, defineField } from 'sanity';

/**
 * Client — one document per brand or person Basile works for (plan spec
 * S1, open question 2: "a proper client list in the CMS").
 *
 * Films and photo projects point to a client through their "Client" field.
 * One spelling per client means the Index can group by client and "Veja"
 * on a film and on a photo project is the same Veja.
 *
 * The old free-text field on films and photo projects stays (the current
 * site still reads it); the site prefers the client picked from this list.
 */
export const client = defineType({
  name: 'client',
  title: 'Client',
  type: 'document',
  fields: [
    defineField({
      name: 'name',
      title: 'Name',
      description: 'As it should read on the site, e.g. "Saucony", "On Running".',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
  ],
  orderings: [{ name: 'nameAsc', title: 'Name (A → Z)', by: [{ field: 'name', direction: 'asc' }] }],
  preview: { select: { title: 'name' } },
});
