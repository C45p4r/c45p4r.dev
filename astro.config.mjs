// @ts-check
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';
import keystatic from '@keystatic/astro';

/**
 * public/_ref holds the Lexus press photos used by the dev `G` overlay. They are
 * editorial-only and gitignored, but Astro would still copy them into the build
 * output on a local machine, so a local `npm run deploy` could publish them.
 * Remove the folder from the output after every build.
 * @returns {import('astro').AstroIntegration}
 */
function stripEditorialRefs() {
  return {
    name: 'strip-editorial-refs',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const target = fileURLToPath(new URL('./_ref', dir));
        await rm(target, { recursive: true, force: true });
        logger.info('removed _ref (editorial-only photos) from the build output');
      },
    },
  };
}

// Pages are prerendered to static HTML by default.
// Only Keystatic's /keystatic and /api/keystatic routes run on demand on the Worker.
export default defineConfig({
  site: 'https://c45p4r.dev',
  // No sessions or Cloudflare Images for now, so no KV / Images bindings get provisioned.
  session: false,
  adapter: cloudflare({ imageService: 'passthrough' }),
  integrations: [react(), markdoc(), keystatic(), stripEditorialRefs()],
  vite: {
    resolve: {
      // The drive renders with WebGPURenderer, so every bare `three` import (ours and
      // @react-three/fiber's) resolves to the WebGPU build. That keeps one copy of three
      // in the bundle and leaves out the classic WebGLRenderer (WebGPURenderer brings its
      // own WebGL 2 fallback). Our own code imports from 'three/webgpu' explicitly.
      alias: [{ find: /^three$/, replacement: 'three/webgpu' }],
    },
  },
});
