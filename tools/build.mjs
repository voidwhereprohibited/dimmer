// Packs the game into one HTML file that runs with no server.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', write: false, legalComments: 'inline' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const font = (pkg, w, family) => `@font-face{font-family:"${family}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`;
const fonts = font('big-shoulders-stencil', 900, 'Big Shoulders Stencil') + font('barlow-semi-condensed', 600, 'Barlow Semi Condensed');
const html = readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*SCRIPT*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
