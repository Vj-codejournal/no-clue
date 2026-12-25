import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Asks for the main font together with the page, instead of after the styles have loaded. */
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
        const font = Object.keys(bundle ?? {}).find((file) => /baloo-2-latin-wght-normal-[^/]*\.woff2$/.test(file));
        if (!font) return [];
        return [{ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: base + font, crossorigin: true } }];
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  // The demo is opened from a folder it doesn't choose, so its links are relative.
  base: mode === 'demo' ? './' : '/',
  plugins: [react(), preloadFont()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: {
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
}));
