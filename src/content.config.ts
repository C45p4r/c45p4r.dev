import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Typed "models" over the files Keystatic writes. Keep in sync with keystatic.config.ts.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string().optional(),
    stack: z.array(z.string()).default([]),
    date: z.coerce.date().optional(),
    draft: z.boolean().default(true),
  }),
});

const posts = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date().optional(),
    draft: z.boolean().default(true),
  }),
});

// Keystatic's "Site settings" singleton → src/content/site/index.yaml
const site = defineCollection({
  loader: glob({ pattern: 'index.yaml', base: './src/content/site' }),
  schema: z.object({
    headline: z.string(),
    tagline: z.string().optional(),
  }),
});

// Keystatic's "Music" singleton → src/content/music/index.json (the phone's playlist)
const music = defineCollection({
  loader: glob({ pattern: 'index.json', base: './src/content/music' }),
  schema: z.object({
    tracks: z.array(
      z.object({
        title: z.string(),
        artist: z.string(),
        album: z.string(),
        file: z.string(),
        source: z.string().url(),
        licence: z.string(),
      }),
    ),
  }),
});

export const collections = { projects, posts, site, music };
