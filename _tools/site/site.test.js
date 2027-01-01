// The website: its parts fit together. Run: node --test _tools/site/site.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const VAULT = path.join(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(VAULT, file), 'utf8');
const PLUGINS = ['home', 'timeline', 'map', 'mysteries', 'calendar', 'connections', 'quests', 'sources', 'report'];

test('the script can be read', () => execFileSync(process.execPath, ['--check', path.join(__dirname, 'app.js')]));

test('every icon the plugins ask for is there', () => {
  const icons = JSON.parse(read('_tools/site/icons.json'));
  const code = [read('_tools/site/app.js'), ...PLUGINS.map(p => read(`.obsidian/plugins/lore-${p}/main.js`))].join('\n');
  const asked = [...code.matchAll(/setIcon\([^;\n]*?, '([a-z0-9-]+)'\)/g)].map(m => m[1]);
  assert.ok(asked.length > 20);
  assert.deepStrictEqual([...new Set(asked)].filter(name => !icons[name]), []);
});

test('every note in the list has its text', () => {
  const rows = JSON.parse(read('docs/explore/data/index.json'));
  assert.ok(JSON.stringify(rows).length > 100000);
});

test('no key of a private place slipped in', () => {
  const page = read('docs/explore/index.html') + read('docs/explore/app.js');
  assert.ok(!/Users[\\/]|127\.0\.0\.1:8792|lore-tools/.test(page));
});

test('everything the browser is told to keep is there, so the page opens without internet', () => {
  const code = read('docs/explore/sw.js');
  const stamp = read('docs/explore/index.html').match(/data-stamp="(\w+)"/)[1];
  assert.ok(code.includes(`'${stamp}'`), 'the same version as the page');
  const lists = [...code.matchAll(/^const (?:SHELL|NOTES) = (\[.*\]);$/gm)].map(m => JSON.parse(m[1]));
  assert.equal(lists.length, 2);
  for (const url of lists.flat()) assert.ok(url === './' || fs.existsSync(path.join(VAULT, 'docs/explore', url.split('?')[0])), url);
  for (const file of fs.readdirSync(path.join(VAULT, 'docs/explore/data'))) assert.ok(lists[1].some(url => url.startsWith(`data/${file}?`)), file);
  const app = JSON.parse(read('docs/explore/app.webmanifest'));
  for (const icon of app.icons) assert.equal(fs.readFileSync(path.join(VAULT, 'docs/explore', icon.src)).readUInt32BE(16), Number(icon.sizes.split('x')[0]), icon.src);
});

test('the browser tab has an icon for every look, also without internet', () => {
  const shell = read('docs/explore/sw.js');
  for (const game of ['', 'wakfu-', 'dofus-', 'waven-']) for (const look of ['icon', 'night']) for (const size of [16, 32, 192]) {
    const name = `icons/${game}${look}-${size}.png`;
    assert.equal(fs.readFileSync(path.join(VAULT, 'docs/explore', name)).readUInt32BE(16), size, name);
    assert.ok(shell.includes(`"${name}"`), name + ' is missing in the list for reading without internet');
  }
});
