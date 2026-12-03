import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { measure } from '../src/size.mjs';

const rootDir = new URL('../', import.meta.url);
const path = file => new URL(file, rootDir);
const read = file => readFile(path(file), 'utf8');
const save = (file, data) => writeFile(path(file), data);
await mkdir(path('docs/'), { recursive: true });
await mkdir(path('fixtures/'), { recursive: true });
const [page, css, core, theme, calculator] = await Promise.all(
  ['web/page.html','web/style.css','src/size.mjs','web/theme.js','web/calculator.js'].map(read)
);
// Inline the actual ES module so the same page also opens directly from disk.
await save('docs/index.html', page.replace('/* EMBED_STYLE */', () => css)
  .replace('/* EMBED_SCRIPT */', () => [core, theme, calculator].join('\n')));
const rows = [];
for (const devices of [1, 5, 10, 20, 29, 30]) {
  const { report, message } = measure({ profile: 'original', devices, limit: 65535 });
  rows.push(report);
  if ([1,29,30].includes(devices)) await save('fixtures/' + devices + '-devices.json', message);
}
await save('fixtures/results.json', JSON.stringify(rows, null, 2) + '\n');

const folder = 'fixtures/revised';
await mkdir(path(folder), { recursive: true });
const revisedRows = [];
for (const [devices, retired] of [[1, 1], [3, 10], [30, 0], [30, 20]]) {
  const { report, message } = measure({ devices, retired, limit: 65535 });
  revisedRows.push(report);
  await save(folder + '/' + devices + '-active-' + retired + '-retired.json', message);
}
await save(folder + '/results.json', JSON.stringify(revisedRows, null, 2) + '\n');
