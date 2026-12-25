import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Asks for the two main fonts together with the page, instead of after the styles have loaded. */
function preloadFont(): Plugin {
  let base = '/';
  return {
    name: 'preload-font',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const fonts = Object.keys(bundle ?? {}).filter((file) => /(baloo-2-latin-wght|modak-latin-400)-normal[^/]*\.woff2$/.test(file));
        return fonts.map((font) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: base + font, crossorigin: true },
        }));
      },
    },
  };
}

/** The demo is listed among other pages, so its head says what it is. */
function describeDemo(): Plugin {
  return {
    name: 'describe-demo',
    transformIndexHtml: (html) =>
      html.replace(
        /<title>.*?<\/title>/,
        `<title>NoKlu Bharat Yatra demo</title>
    <meta name="claude:search" content="Working demo of a pre-order website for jelly pouches on a road trip across India. Visitors watch a milestone progress bar, follow an auto-rickshaw city by city on a map, pick a flavour, check out and send the crew a dare. A Demo controls button jumps to any state, and a crew room manages orders. Glossy jelly 3D and Indian truck art in lime, purple, orange, pink and red.">`,
      ),
  };
}

/**
 * The preview for GitHub Pages, which only serves files. Every page of the site
 * gets its own copy of index.html, and any other address gets the "wrong turn" page.
 */
function pagesPreview(): Plugin {
  return {
    name: 'pages-preview',
    // Not while prerender.ts builds the home page for itself.
    apply: (_config, { isSsrBuild }) => !isSsrBuild,
    transformIndexHtml: (html) =>
      html.replace(/<title>.*?<\/title>/, `<title>NoKlu Bharat Yatra (preview)</title>\n    <meta name="robots" content="noindex">`),
    async writeBundle({ dir }) {
      if (!dir) return;
      const page = join(dir, 'index.html');
      await copyFile(page, join(dir, '404.html'));
      for (const path of ['checkout', 'order', 'crew']) {
        await mkdir(join(dir, path), { recursive: true });
        await copyFile(page, join(dir, path, 'index.html'));
      }
    },
  };
}

/** Where the site lives at its address. */
const BASES: Record<string, string> = {
  // The demo is opened from a folder it doesn't choose, so its links are relative.
  demo: './',
  // A GitHub Pages site is in a folder named after the repository.
  pages: process.env['PAGES_BASE'] ?? '/no-clue/',
};

export default defineConfig(({ mode }) => ({
  base: BASES[mode] ?? '/',
  define: { __PRETEND__: JSON.stringify(mode in BASES) },
  plugins: [react(), preloadFont(), ...(mode === 'demo' ? [describeDemo()] : []), ...(mode === 'pages' ? [pagesPreview()] : [])],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    // Every version of the demo has its own address, so plain names are safe there,
    // and an update only has to send the files that changed.
    ...(mode === 'demo' && {
      rollupOptions: {
        output: {
          entryFileNames: 'a/[name].js',
          chunkFileNames: 'a/[name].js',
          // Many scenes have a layer of the same name. Those get their scene's name in front.
          assetFileNames: ({ originalFileNames }) => {
            const [, scene] = /([^/]+)\/(?:00-(?:base|cube|paper|seal|strip)|01-move)\.webp$/.exec(originalFileNames[0] ?? '') ?? [];
            return scene ? `a/${scene}-[name][extname]` : 'a/[name][extname]';
          },
        },
      },
    }),
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
}));
