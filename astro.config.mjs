// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';
import keystatic from '@keystatic/astro';

// Pages are prerendered to static HTML by default.
// Only Keystatic's /keystatic and /api/keystatic routes run on demand on the Worker.
export default defineConfig({
  site: 'https://c45p4r.dev',
  // No sessions or Cloudflare Images for now, so no KV / Images bindings get provisioned.
  session: false,
  adapter: cloudflare({ imageService: 'passthrough' }),
  integrations: [react(), markdoc(), keystatic()],
});
