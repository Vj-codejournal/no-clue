/**
 * Writes the home page into index.html, so the first screen shows before the
 * script has loaded. Runs after "vite build":
 *
 *     node prerender.ts <mode> <folder>
 *
 * The page without anything in it is kept as shell.html, for every other address.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const [mode = 'production', folder = 'dist'] = process.argv.slice(2);
const here = import.meta.dirname;
const page = join(here, folder, 'index.html');

// Inside the project, so the built file finds React in node_modules.
const work = await mkdtemp(join(here, 'node_modules', '.prerender-'));
let written: string;
try {
  await build({ root: here, mode, logLevel: 'warn', build: { ssr: 'src/prerender.tsx', outDir: work, emptyOutDir: true, copyPublicDir: false } });
  const { home } = (await import(pathToFileURL(join(work, 'prerender.js')).href)) as { home: () => Promise<string> };
  written = await home();
} finally {
  await rm(work, { recursive: true, force: true });
}

// React starts with a preload link for every picture. In a page this short the browser finds the pictures just as soon by itself.
const bare = written.replace(/^(?:<link [^>]*>)+/, '');

// The security policy blocks style="" in a page's HTML, so what is in there moves to a file of its own.
// React sets styles from the script, which the policy allows, so later changes work as always.
const rules = new Map<string, number>();
const body = bare.replace(/ style="([^"]*)"/g, (_, style: string) => {
  if (!rules.has(style)) rules.set(style, rules.size);
  return ` data-css="${rules.get(style)}"`;
});
const css = [...rules].map(([style, id]) => `[data-css="${id}"]{${style.replaceAll('&quot;', '"').replaceAll('&amp;', '&')}}`).join('\n');
if (!body.includes('<h1') || body.includes('<script')) throw new Error('The written home page is not what was expected');

const shell = await readFile(page, 'utf8');
const empty = '<div id="root"></div>';
if (!shell.includes(empty)) throw new Error('index.html has no empty #root');
// Next to the other styles, named after its content like they are.
const [, assets] = /<link rel="stylesheet"[^>]*href="([^"]*\/)[^"/]+\.css"/.exec(shell) ?? [];
if (!assets) throw new Error('index.html has no stylesheet');
const file = `home-${createHash('sha256').update(css).digest('base64url').slice(0, 8)}.css`;
await writeFile(join(here, folder, 'assets', file), css);
const link = `<link rel="stylesheet" crossorigin href="${assets}${file}">\n  </head>`;
await copyFile(page, join(here, folder, 'shell.html'));
await writeFile(page, shell.replace('</head>', () => link).replace(empty, () => `<div id="root">${body}</div>`));
console.log(`Wrote the home page into ${folder}/index.html (${Math.round(body.length / 1024)} kB)`);
