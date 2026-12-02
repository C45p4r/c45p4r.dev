# c45p4r.dev

Portfolio site for [c45p4r.dev](https://c45p4r.dev). Work in progress — currently a placeholder while the design is done in Figma.

## Stack

- **[Astro](https://astro.build)** — pages render to static HTML; interactive parts are React islands.
- **[Keystatic](https://keystatic.com)** — Git-based CMS. Content lives in `src/content/` as Markdoc/YAML files.
- **Cloudflare Workers** — hosting via `@astrojs/cloudflare`. Only `/keystatic` runs on demand.

## Develop

```bash
npm install
npm run dev          # http://localhost:4321
                     # CMS at http://localhost:4321/keystatic (saves to disk)
```

## Structure

```text
keystatic.config.ts   CMS schema (what's editable)
src/content.config.ts Astro content collections (typed access to the same files)
src/content/          projects/, posts/, site.yaml
src/pages/            file-based routes
src/layouts/          shared page shells
wrangler.jsonc        Worker config (name c45p4r-dev, custom domain c45p4r.dev)
```

## Deploy

Pushes to `main` build and deploy automatically with Cloudflare Workers Builds
(`npm run build` → `npx wrangler deploy`). `/learning-hub` and `/trip-ahead` are
served by separate Workers and are not part of this repo.
