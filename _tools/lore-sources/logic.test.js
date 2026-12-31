// Tests of the Lore Sources plugin (.obsidian/plugins/lore-sources). Run: node --test _tools/lore-sources/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin: class {}, ItemView: class {}, PluginSettingTab: class {}, Setting: class {}, Notice: class {}, debounce: f => f, setIcon() {} };
  return load.call(this, id, ...rest);
};
const VAULT = path.join(__dirname, '..', '..');
const PLUGIN = path.join(VAULT, '.obsidian/plugins/lore-sources');
const { logic: L } = require(path.join(PLUGIN, 'main.js'));

test('nothing about websites is shown', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  assert.ok(!code.includes('Source Links'));
  assert.ok(code.includes("=== 'website') return"));
});

test('every kind of work has its group', () => {
  assert.equal(L.groupOf('mmorpg'), 'Games');
  assert.equal(L.groupOf('board game'), 'Board and card games');
  assert.equal(L.groupOf('web series'), 'Series and films');
  assert.equal(L.groupOf('short story'), 'Books and magazines');
  assert.equal(L.groupOf('timeline board'), 'Music, websites and more');
  for (const [name] of L.GROUPS) assert.ok(L.WORDS[name], name);
});

test('years and notes by type', () => {
  assert.equal(L.yearOf('2012-02-29'), '2012');
  assert.equal(L.yearOf('Unknown'), '');
  const groups = L.byType([{ type: 'character' }, { type: 'something new' }]);
  assert.deepEqual(groups.map(g => g[0]), ['Characters', 'Other notes']);
  for (const [name] of L.TYPES) assert.ok(L.WORDS[name], name);
});

test('it never writes a note and never goes online', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  for (const word of ['fetch(', 'requestUrl', 'XMLHttpRequest', 'vault.modify', 'vault.create', 'vault.delete', 'processFrontMatter', 'innerHTML', 'require(\'fs\')']) assert.ok(!code.includes(word), word);
});

test('every text of the screen has French and Russian', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  for (const [, key] of code.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) assert.ok(L.WORDS[key.replace(/\\'/g, "'")], key);
  for (const key in L.WORDS) assert.ok(L.WORDS[key].length === 2 && L.WORDS[key].every(Boolean), key);
});
