// Builds the site into dist/: one index.html with the styles and script inlined, plus icons.
// Everything is referenced by relative path, so the site works from any sub-path.
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const path = (relative) => fileURLToPath(new URL(relative, root));

const bundle = async (entry) => {
  const result = await build({
    entryPoints: [path(entry)],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: ['es2020'],
    loader: { '.txt': 'text' },
    legalComments: 'none',
    logLevel: 'warning',
  });
  return result.outputFiles[0].text.trim();
};

const [script, styles, template] = await Promise.all([
  bundle('src/app.ts'),
  bundle('src/styles.css'),
  readFile(path('src/index.html'), 'utf8'),
]);

// The code is pasted into <script> and <style> elements, so it must not close them early.
if (/<\/script/i.test(script) || /<\/style/i.test(styles)) {
  throw new Error('Bundled code contains a closing tag and cannot be inlined safely.');
}

const inline = (html, marker, code) => {
  if (!html.includes(marker)) throw new Error(`src/index.html is missing ${marker}`);
  return html.replace(marker, () => code);
};
const html = inline(inline(template, '/*__STYLES__*/', styles), '/*__SCRIPT__*/', script);

await rm(path('dist'), { recursive: true, force: true });
await mkdir(path('dist'), { recursive: true });
await writeFile(path('dist/index.html'), html);
await cp(path('assets'), path('dist'), { recursive: true });

console.log(`Built dist/index.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} kB)`);
