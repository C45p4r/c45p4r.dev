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
    // The phone's playlist. Files live in public/music (Workers static assets); every
    // track also needs a row in CREDITS.md. The player draws its own artwork.
    music: singleton({
      label: 'Music',
      path: 'src/content/music/index',
      format: { data: 'json' },
      schema: {
        tracks: fields.array(
          fields.object({
            title: fields.text({ label: 'Title' }),
            artist: fields.text({ label: 'Artist' }),
            album: fields.text({ label: 'Album' }),
            file: fields.text({ label: 'File', description: 'Path under public, e.g. /music/street-names.m4a (128 kbps AAC)' }),
            source: fields.url({ label: 'Source page' }),
            licence: fields.text({ label: 'Licence', defaultValue: 'CC0 1.0' }),
          }),
          { label: 'Tracks', itemLabel: (props) => props.fields.title.value },
        ),
      },
    }),
  },
});
