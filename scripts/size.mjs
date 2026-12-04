// Reporta el peso de dist/: carga inicial (HTML + JS + CSS + fuente) vs. bajo demanda.
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = new URL('../dist/', import.meta.url).pathname;
const LIMIT = 1.5 * 1024 * 1024;
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    statSync(p).isDirectory() ? walk(p) : files.push(p);
  }
})(DIST);

const kb = (n) => (n / 1024).toFixed(1).padStart(8) + ' KB';
const initial = files.filter((f) => /\.(html|js|css|woff2?)$/.test(f) && !f.endsWith('sw.js'));
const lazy = files.filter((f) => !initial.includes(f));
let ini = 0, iniGz = 0;
console.log('Carga inicial:');
for (const f of initial) {
  const raw = statSync(f).size, gz = gzipSync(readFileSync(f)).length;
  ini += raw; iniGz += gz;
  console.log(kb(raw), kb(gz), 'gz ', relative(DIST, f));
}
const lazyTotal = lazy.reduce((a, f) => a + statSync(f).size, 0);
const group = (re) => lazy.filter((f) => re.test(f)).reduce((a, f) => a + statSync(f).size, 0);
console.log(`\nTotal inicial: ${kb(ini)} (${kb(iniGz).trim()} gzip)`);
console.log(`Bajo demanda:  ${kb(lazyTotal)}  (sprites ${kb(group(/\.webp$/)).trim()}, audio ${kb(group(/\.mp3$/)).trim()}, otros ${kb(group(/\.(png|json|webmanifest|js)$/)).trim()})`);
console.log(`Todo dist/:    ${kb(ini + lazyTotal)}`);
const ok = ini + group(/\.webp$/) <= LIMIT;
console.log(ok ? '✔ Inicial + sprites bajo 1,5 MB' : '✘ Inicial + sprites supera 1,5 MB');
process.exit(ok ? 0 : 1);
