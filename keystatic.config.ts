import { config, collection, singleton, fields } from '@keystatic/core';

// Local dev: edits are written straight to src/content on disk.
// Production: sign in with GitHub at c45p4r.dev/keystatic; each save is a commit to main,
// which triggers a redeploy. (GitHub App setup comes later.)
export default config({
  storage: import.meta.env.DEV
    ? { kind: 'local' }
    : { kind: 'github', repo: 'C45p4r/c45p4r.dev' },
  ui: { brand: { name: 'c45p4r.dev' } },
  collections: {
    projects: collection({
      label: 'Projects',
      slugField: 'title',
      path: 'src/content/projects/*',
      format: { contentField: 'body' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        summary: fields.text({ label: 'One-liner', multiline: true }),
        stack: fields.array(fields.text({ label: 'Tech' }), {
          label: 'Stack',
          itemLabel: (props) => props.value,
        }),
        date: fields.date({ label: 'Date' }),
        draft: fields.checkbox({ label: 'Draft', defaultValue: true }),
        body: fields.markdoc({ label: 'Case study' }),
      },
    }),
    posts: collection({
      label: 'Notes',
      slugField: 'title',
      path: 'src/content/posts/*',
      format: { contentField: 'body' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        date: fields.date({ label: 'Date' }),
        draft: fields.checkbox({ label: 'Draft', defaultValue: true }),
        body: fields.markdoc({ label: 'Body' }),
      },
    }),
  },
  singletons: {
    site: singleton({
      label: 'Site settings',
      path: 'src/content/site/index',
      schema: {
        headline: fields.text({ label: 'Headline' }),
        tagline: fields.text({ label: 'Tagline', multiline: true }),
      },
    }),
  },
});
