// Tests of the Lore Connections plugin (.obsidian/plugins/lore-connections). Run: node --test _tools/lore-connections/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

// main.js asks for "obsidian", which only exists inside the app.
const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin: class {}, ItemView: class {}, Modal: class {}, debounce: f => f, setIcon() {} };
  return load.call(this, id, ...rest);
};
const VAULT = path.resolve(__dirname, '../..');
const PLUGIN = path.join(VAULT, '.obsidian/plugins/lore-connections');
const { logic: L } = require(path.join(PLUGIN, 'main.js'));

const note = (p, type, more = {}) => ({ path: p, fm: { type, ...more } });
const NOTES = [
  note('Characters/Yugo.md', 'character', { name_fr: 'Yugo', name_ru: 'Юго', aliases: ['King of the Eliatropes'] }),
  note('Characters/Xelor (god).md', 'character', { name_fr: 'Xélor', name_ru: 'Ксёлор / Зелор' }),
  note('Places/Yugo\'s House.md', 'place'),
  note('Events/The Day Yugo Fell.md', 'event'),
  note('Places/Emelka.md', 'place'),
  note('Source Links.md', 'generated'),
  note('Home.md', 'doc'),
  { path: 'README.md', fm: undefined },
];
const LINKS = {
  'Characters/Yugo.md': { 'Places/Emelka.md': 2, 'Characters/Yugo.md': 1, 'Characters/pic.webp': 1 },
  'Places/Emelka.md': { 'Characters/Yugo.md': 1, 'Characters/Xelor (god).md': 1 },
  'Events/The Day Yugo Fell.md': { 'Characters/Yugo.md': 1 },
  'Source Links.md': { 'Characters/Yugo.md': 9, 'Places/Emelka.md': 9 },
};
const all = L.readNotes(NOTES, LINKS);
const names = found => found.map(f => f.note.name);

test('lists made by tools, help pages and files without a type are left out', () => {
  assert.equal(all.size, 5);
  assert.ok(!all.has('Source Links.md') && !all.has('Home.md') && !all.has('README.md'));
});

test('a link counts in both directions, and a note is never connected to itself or to a picture', () => {
  const yugo = all.get('Characters/Yugo.md');
  assert.deepEqual([...yugo.near], [['Places/Emelka.md', 3], ['Events/The Day Yugo Fell.md', 1]]);
  assert.equal(all.get('Places/Emelka.md').near.get('Characters/Yugo.md'), 3);
});

test('search finds every name with the word in it, the best one first', () => {
  assert.deepEqual(names(L.search(all, 'yugo')), ['Yugo', 'Yugo\'s House', 'The Day Yugo Fell']);
  assert.deepEqual(names(L.search(all, 'ugo')).sort(), ['The Day Yugo Fell', 'Yugo', 'Yugo\'s House']);
});

test('search needs two letters and does not mind accents, capitals or the kind of apostrophe', () => {
  assert.deepEqual(L.search(all, 'y'), []);
  assert.deepEqual(L.search(all, '  '), []);
  assert.deepEqual(names(L.search(all, 'XÉLOR')), ['Xelor (god)']);
  assert.deepEqual(names(L.search(all, 'Yugo’s')), ['Yugo\'s House']);
});

test('search knows the French and Russian names and the other names of a note', () => {
  assert.deepEqual(names(L.search(all, 'юго')), ['Yugo']);
  assert.deepEqual(names(L.search(all, 'зелор')), ['Xelor (god)']);
  assert.deepEqual(names(L.search(all, 'ксе')), ['Xelor (god)']);
  const [king] = L.search(all, 'king of');
  assert.equal(king.as, 'King of the Eliatropes');
});

test('search forgives a slip and another order of words, but only when nothing fits exactly', () => {
  assert.deepEqual(names(L.search(all, 'emleka')), ['Emelka']);
  assert.equal(L.search(all, 'emleka')[0].loose, true);
  assert.deepEqual(names(L.search(all, 'house yugo')), ['Yugo\'s House']);
  assert.equal(L.search(all, 'yugo')[0].loose, false);
});

test('search takes signs as plain letters', () => {
  assert.deepEqual(L.search(all, '.*'), []);
  assert.deepEqual(names(L.search(all, '(god')), ['Xelor (god)']);
});

test('connections are grouped by kind, the most often named first', () => {
  const near = L.connections(all, 'Places/Emelka.md');
  assert.deepEqual(near.map(c => c.note.name), ['Yugo', 'Xelor (god)']);
  assert.deepEqual(L.connections(all, 'gone.md'), []);
});

test('the closest connection is not just the one with the most links', () => {
  const near = L.readNotes([note('A.md', 'character'), note('Friend.md', 'character'), note('List.md', 'transcription'), note('Show.md', 'source')],
    { 'A.md': { 'Friend.md': 2 }, 'Friend.md': { 'A.md': 1 }, 'List.md': { 'A.md': 9 }, 'Show.md': { 'A.md': 5 } });
  const by = Object.fromEntries(L.connections(near, 'A.md').map(c => [c.note.name, c.strong]));
  assert.ok(by.Friend > by.List && by.List > by.Show, JSON.stringify(by)); // both name each other, and a person matters more than a list
});

test('a reason is taken from the words of the notes, the best one first', () => {
  const [nox, yugo, fall, tv] = [note('Nox.md', 'character'), note('Yugo.md', 'character'), note('Fall.md', 'event', { summary: 'Nox leaves the battle.' }), note('TV.md', 'source')].map(n => ({ ...n, name: n.path.slice(0, -3), names: [n.path.slice(0, -3)] }));
  const text = `---
type: character
---
> A clockmaker. He fights [[Yugo|the king]] at last. It ends.

## Profile

| | |
|---|---|
| Family | Wife [[Galanthe]]; rival [[Yugo]] |
| Appears in | [[TV]] |

## Facts

| # | What | Who | Status | Source |
|---|---|---|---|---|
| 1 | Beats [[Yugo]] once | x | reported | [Some wiki (page)](https://example.org/a_(b)) |
| 2 | Leaves | [[Yugo]] | official | y |

## Sources

- [[Yugo]] page`;
  const find = link => link + '.md';
  const why = (a, b, x = '', y = '') => L.reasons(a, b, x, y, find).map(r => r.text);
  const all = L.reasons(yugo, nox, '', text, find);
  assert.deepEqual(all.map(r => r.text), ['Family: rival Yugo', 'He fights the king at last.', 'Beats Yugo once', 'Leaves']);
  assert.deepEqual(all.map(r => r.reported), [false, false, true, false]);
  assert.equal(all[0].from, nox);
  assert.deepEqual(why(nox, tv, text), ['Appears in: TV']);
  assert.deepEqual(why(nox, fall), ['Nox leaves the battle.']);
  assert.deepEqual(why(nox, yugo), []); // nothing is made up
});

test('names on a small map never cover each other, and the closest come first', () => {
  const places = Array.from({ length: 40 }, (_, i) => ({ note: { name: 'Name ' + i, fm: {} }, x: (i % 7) * 95, y: Math.floor(i / 7) * 92 }));
  for (const k of [.15, .3, .5]) {
    const fits = L.namesThatFit(places, k);
    assert.equal([...fits.keys()][0], places[0]);
    assert.ok(fits.size >= 3 && fits.size <= 20, String(fits.size));
    assert.ok([...fits.keys()].every(p => places.indexOf(p) < 20));
  }
  const two = [{ note: { name: 'First', fm: {} }, x: 0, y: 0 }, { note: { name: 'Second', fm: {} }, x: 0, y: 92 }];
  assert.deepEqual([...L.namesThatFit(two, .2).values()], ['right', 'below']); // no room between the two circles
  // The very closest get a name even in a crowd.
  const crowd = Array.from({ length: 19 }, (_, i) => ({ note: { name: 'Somebody ' + i, fm: {} }, x: i ? Math.sin(i) * 92 * Math.ceil(i / 6) : 0, y: i ? Math.cos(i) * 92 * Math.ceil(i / 6) : 0 }));
  const named = L.namesThatFit(crowd, .43);
  assert.ok(crowd.slice(0, 3).every(p => named.has(p)));
});

const apart = places => { for (let i = 0; i < places.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(places[i].x - places[j].x, places[i].y - places[j].y) > 45, `${i} and ${j} touch`); };

test('circles never touch each other or the one in the middle', () => {
  const many = n => Array.from({ length: n }, (_, i) => ({ note: { kind: ['character', 'place', 'event'][i % 3] }, times: i }));
  for (const n of [1, 2, 3, 7, 8, 40, 60, 61, 150, 423]) {
    const places = L.placeAround(many(n));
    assert.equal(places.length, n);
    apart([{ x: 0, y: 0 }, ...places]);
  }
  apart(L.placeFound(many(300)));
  assert.deepEqual(L.placeFound(many(1)).map(p => [Math.abs(p.x), Math.abs(p.y)]), [[0, 0]]);
});

const inside = (lines, x, y) => {
  let odd = false;
  for (const line of lines) for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const a = line[i], b = line[j];
    if (a.y > y !== b.y > y && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) odd = !odd;
  }
  return odd;
};

test('the outline of a zone holds its own circles and nobody else\'s', () => {
  const kinds = Object.keys(L.KINDS);
  const many = n => Array.from({ length: n }, (_, i) => ({ note: { kind: kinds[i * i % 9] }, times: i }));
  for (const n of [1, 2, 9, 60, 61, 150, 423]) for (const middle of [true, false]) {
    const { places, zones } = L.placeZones(many(n), middle);
    const heads = middle ? [{ x: 0, y: 0 }] : [];
    assert.equal(places.length, n);
    apart([...heads, ...places]);
    const lines = L.outlines(places, zones, heads);
    zones.forEach((z, i) => {
      assert.equal(lines[i].length, 1, `${n}: zone ${z.key} is in one piece`);
      for (const p of places) assert.equal(inside(lines[i], p.x, p.y), p.zone === z, `${n} ${z.key}`);
      for (const h of heads) assert.ok(!inside(lines[i], h.x, h.y));
    });
  }
  assert.deepEqual(L.placeZones([], true), { places: [], zones: [] });
});

test('a circle dragged into another zone keeps its own outline', () => {
  const list = Array.from({ length: 40 }, (_, i) => ({ note: { kind: i % 2 ? 'place' : 'event' }, times: 1 }));
  const { places, zones } = L.placeZones(list, true);
  const [a, b] = [places.find(p => p.note.kind === 'place'), places.find(p => p.note.kind === 'event')];
  Object.assign(a, { x: b.x + 60, y: b.y });
  const lines = L.outlines(places, zones, []);
  for (const p of [a, b]) zones.forEach((z, i) => assert.equal(inside(lines[i], p.x, p.y), p.zone === z));
  assert.match(L.smooth(lines[0]), /^M[-\d. ]+Q.*Z$/);
});

test('two notes with zones: one zone below the other, nothing gets lost, and there is room beside them', () => {
  const kinds = Object.keys(L.KINDS);
  for (const n of [1, 5, 31, 200]) {
    const { places, zones } = L.placeStack(Array.from({ length: n }, (_, i) => ({ note: { kind: kinds[i * i % 9] }, times: 1 })));
    const { left, right } = L.placeBetween(places, places);
    assert.equal(places.length, n);
    apart([{ x: left, y: 0 }, { x: right, y: 0 }, ...places]);
    const ends = zones.map(z => { const ys = places.filter(p => p.zone === z).map(p => p.y); return [Math.min(...ys), Math.max(...ys)]; });
    ends.slice(1).forEach(([top], i) => assert.ok(top > ends[i][1] + 100, 'zones do not stand beside each other'));
    L.outlines(places, zones, []).forEach((lines, i) => assert.equal(lines.length, Math.min(1, zones[i].mine.length), 'in one piece'));
  }
});
test('two notes: what is connected to both, and they stand left and right of it', () => {
  assert.deepEqual(L.shared(all, 'Characters/Yugo.md', 'Characters/Xelor (god).md').map(c => c.note.name), ['Emelka']);
  assert.deepEqual(L.shared(all, 'Characters/Yugo.md', 'Places/Emelka.md'), []);
  for (const n of [0, 1, 2, 7, 30, 100]) {
    const { places, left, right } = L.placeBetween(Array.from({ length: n }, () => ({ note: { kind: 'event' }, times: 1 })));
    assert.equal(places.length, n);
    apart([{ x: left, y: 0 }, { x: right, y: 0 }, ...places]);
    for (const p of places) assert.ok(p.x > left && p.x < right);
  }
});

test('zones can also follow the era or the work, and nothing gets lost', () => {
  const era = text => L.eraOf({ fm: { era: text } });
  assert.deepEqual(['Creation', 'Age of the Wakfu', 'Before 972 of the Wakfu era', 'Age of the Dofus and Era of Wakfu', 'All ages', 'after', 'Unknown', undefined].map(era),
    ['creation', 'wakfu', 'wakfu', 'several', 'several', 'after', 'none', 'none']);
  const work = (fm, name) => L.workOf({ fm, name });
  assert.equal(work({ first_seen: '[[DOFUS (MMORPG)]]' }), 'dofus');
  assert.equal(work({ first_seen: '[[Wakfu (TV series)]] S2E24' }), 'series');
  assert.equal(work({ type: 'transcription', work: '[[WAKFU (MMORPG)]]' }), 'wakfu');
  assert.equal(work({ type: 'source' }, 'Waven'), 'other');
  assert.equal(work({ type: 'conflict' }, 'Age of Yugo'), 'none');
  const list = ['Creation', 'Era of Wakfu', undefined, 'Era of Wakfu'].map(e => ({ note: { kind: 'event', name: 'x', fm: { era: e } } }));
  for (const by in L.SPLITS) assert.equal(L.placeZones(list, true, by).places.length, 4);
  assert.deepEqual(L.placeZones(list, true, 'era').zones.map(z => [z.key, z.mine.length]).sort(), [['creation', 1], ['none', 1], ['wakfu', 2]]);
});

test('settings: zones start off, animations start on, and a saved choice wins', () => {
  assert.deepEqual(L.readSettings({}), { zones: false, by: 'type', animate: true });
  assert.deepEqual(L.readSettings({ loadLocalStorage: () => ({ zones: true, by: 'era', animate: false }) }), { zones: true, by: 'era', animate: false });
  assert.deepEqual(L.readSettings({ loadLocalStorage: () => ({ by: 'colour' }) }), { zones: false, by: 'type', animate: true });
});

test('every place fits in the window', () => {
  const places = L.placeAround(Array.from({ length: 120 }, () => ({ note: { kind: 'place' }, times: 1 })));
  const v = L.fit(places, 900, 600);
  for (const p of places) {
    assert.ok(p.x * v.k + v.x > 0 && p.x * v.k + v.x < 900);
    assert.ok(p.y * v.k + v.y > 0 && p.y * v.k + v.y < 600);
  }
  assert.ok(Number.isFinite(L.fit([], 400, 300).k));
});

test('links in the properties are shown as plain names', () => {
  assert.equal(L.plain('[[WAKFU (MMORPG)]]'), 'WAKFU (MMORPG)');
  assert.equal(L.plain(['[[Osamodas (god)\\|Osamodas]]', 'x']), 'Osamodas, x');
});

test('every text on the screen has a French and a Russian version with the same gaps', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  const used = [...code.matchAll(/\btr\('((?:[^'\\]|\\.)+)'/g)].map(m => m[1].replace(/\\'/g, '\''));
  const labels = Object.values(L.SPLITS).flatMap(([name, , zones]) => [name, ...Object.values(zones).map(z => z[0])]).concat(Object.values(L.MARKS).flatMap(m => m.slice(1)));
  for (const key of [...used, ...labels]) assert.ok(L.WORDS[key], key);
  for (const key in L.WORDS) {
    assert.ok(used.includes(key) || labels.includes(key), `not used: ${key}`);
    const gaps = s => (s.match(/\{\d\}/g) || []).sort().join();
    for (const text of L.WORDS[key]) assert.equal(gaps(text), gaps(key), key);
  }
});

test('the plugin never goes online, and all it can write into a note is a mark', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  for (const word of ['fetch(', 'requestUrl', 'XMLHttpRequest', 'vault.modify', 'vault.create', 'vault.delete', 'innerHTML', 'http']) assert.ok(!code.includes(word), word);
  assert.equal(code.split('processFrontMatter').length, 2); // once, in setMark
  assert.match(code, /async setMark[^]{0,300}processFrontMatter/);
});

test('the real vault: every type of note has a kind, and Yugo is connected', () => {
  const notes = [], links = {}, byName = {};
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.md')) {
        const text = fs.readFileSync(p, 'utf8');
        const type = (/^type:\s*"?([\w-]+)/m.exec((/^---\r?\n([\s\S]*?)\r?\n---/.exec(text) || [])[1] || '') || [])[1];
        const rel = path.relative(VAULT, p).replace(/\\/g, '/');
        notes.push({ path: rel, fm: type ? { type } : undefined, text });
        byName[e.name.slice(0, -3)] = rel;
      }
    }
  };
  walk(VAULT);
  for (const n of notes) {
    links[n.path] = {};
    for (const m of n.text.matchAll(/\[\[([^\]|\\#]+)/g)) { const to = byName[m[1].trim().split('/').pop()]; if (to) links[n.path][to] = (links[n.path][to] || 0) + 1; }
  }
  const real = L.readNotes(notes, links);
  assert.ok(real.size > 1500);
  assert.deepEqual([...new Set([...real.values()].filter(n => n.kind === 'other').map(n => n.fm.type))], []);
  const [yugo] = L.search(real, 'Yugo');
  assert.equal(yugo.note.name, 'Yugo');
  assert.ok(L.connections(real, yugo.note.path).length > 50);
});

test('each game has its own answer: met, only named, named or not checked', () => {
  const at = (type, fm, game) => L.metIn(game)([...L.readNotes([{ path: 'A/x.md', fm: { type, ...fm } }], {}).values()][0]);
  const fm = { in_wakfu: 'met', in_dofus: 'named' };
  assert.equal(at('character', fm, 'wakfu'), 'met');
  assert.equal(at('character', fm, 'dofus'), 'named');
  assert.equal(at('character', { ...fm, monster: true }, 'wakfu'), 'met');
  assert.equal(at('character', { in_wakfu: 'only named' }, 'wakfu'), 'only');
  assert.equal(at('character', { in_wakfu: 'not named' }, 'wakfu'), 'absent');
  assert.equal(at('character', {}, 'wakfu'), 'unknown');
  assert.equal(at('place', fm, 'wakfu'), 'none');
});

test('monsters, works, creators and version changes are kinds of their own', () => {
  const kind = fm => [...L.readNotes([{ path: 'A/x.md', fm }], {}).values()][0].kind;
  assert.equal(kind({ type: 'character', monster: true }), 'monster');
  assert.equal(kind({ type: 'character', monster: false }), 'character');
  assert.equal(kind({ type: 'place', monster: true }), 'place');
  assert.deepEqual(['source', 'creator', 'statement', 'version-change'].map(type => kind({ type })), ['work', 'maker', 'maker', 'version']);
});

test('only known marks count, written as a list or as one word', () => {
  assert.deepEqual(L.marksOf({ mark: ['not canon', 'funny'] }), ['not canon']);
  assert.deepEqual(L.marksOf({ mark: 'removed from game' }), ['removed from game']);
  assert.deepEqual(L.marksOf({ mark: ['alternative story'] }), ['alternative story']);
  assert.deepEqual(L.marksOf({}), []);
  assert.deepEqual(L.marksOf(undefined), []);
});

/** Where the names of the zones stand on the screen: [left, top, right, bottom], and how big they are. */
const nameBoxes = (names, { k, x, y, shifts }) => names.map(({ at, dir, w, h }, i) => {
  const size = L.nameSize(k), left = at.x * k + x + w * size * (dir.x - 1) / 2 + shifts[i].x, top = at.y * k + y + h * size * (dir.y - 1) / 2 + shifts[i].y;
  return [left, top, left + w * size, top + h * size];
});
test('the names of the zones always fit on the screen', () => {
  const circles = [{ x: -600, y: 0 }, { x: 600, y: 0 }, { x: 0, y: -400 }, { x: 0, y: 400 }];
  const names = [{ at: { x: 700, y: 0 }, dir: { x: 1, y: 0 }, w: 200, h: 26 }, { at: { x: -700, y: 0 }, dir: { x: -1, y: 0 }, w: 120, h: 26 }];
  for (const width of [330, 700, 1400]) {
    const [right, left] = nameBoxes(names, L.fitNamed(circles, names, width, () => 600));
    assert.ok(right[2] <= width + 1, `right at ${width}`);
    assert.ok(left[0] >= -1, `left at ${width}`);
  }
});
test('drawings get their class names one by one, because Obsidian refuses a space', () => {
  const dir = path.join(VAULT, '.obsidian/plugins');
  for (const id of fs.readdirSync(dir)) {
    const code = fs.readFileSync(path.join(dir, id, 'main.js'), 'utf8');
    for (const [call, text] of code.matchAll(/createSvg\([^,()]+, \{ cls: ['`]([^'`]*)/g)) assert.ok(!/ /.test(text), `${id}: ${call}`);
  }
});
test('a note with far more connections than today still gets its zones', () => {
  const kinds = Object.keys(L.KINDS);
  const list = Array.from({ length: 3000 }, (_, i) => ({ note: { kind: kinds[i % kinds.length] }, times: 1 }));
  assert.equal(L.placeZones(list, true).places.length, 3000);
});
test('a note with 800 connections, such as WAKFU, still fits with its zones, and their names can be read', () => {
  const sizes = { character: 130, monster: 15, people: 27, place: 38, event: 6, quest: 359, spells: 18, item: 65, object: 20, text: 67, question: 20, work: 6, maker: 25, version: 1 };
  const list = Object.entries(sizes).flatMap(([kind, n]) => Array.from({ length: n }, () => ({ note: { kind }, times: 1 })));
  const { places, zones } = L.placeZones(list, true);
  const names = L.outlines(places, zones, [{ x: 0, y: 0 }]).map((lines, i) => {
    const { dir } = zones[i];
    return { dir, w: 170, h: 26, at: lines.flat().reduce((a, b) => (b.x * dir.x + b.y * dir.y > a.x * dir.x + a.y * dir.y ? b : a)) };
  });
  for (const [width, tall] of [[760, 505], [1300, 800], [344, 420]]) {
    const v = L.fitNamed(places, names, width, () => tall);
    for (const p of places) assert.ok(p.x * v.k + v.x >= 0 && p.x * v.k + v.x <= width && p.y * v.k + v.y >= 0 && p.y * v.k + v.y <= tall, `circle at ${width}`);
    assert.ok(L.nameSize(v.k) * 13.5 >= 11, 'letters of 11 px at least');
    const boxes = nameBoxes(names, v);
    boxes.forEach((a, i) => {
      assert.ok(a[0] >= -1 && a[1] >= -1 && a[2] <= width + 1 && a[3] <= tall + 1, `name ${zones[i].key} at ${width}`);
      for (const b of boxes.slice(i + 1)) assert.ok(a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3], `names apart at ${width}`);
    });
  }
});

test('the way between two names is short and does not lead through what touches everybody', () => {
  const note = (name, type) => ({ path: name, fm: { type } });
  const notes = [note('A', 'character'), note('B', 'character'), note('M', 'character'), note('N', 'character'), note('Birthdays', 'phenomenon'), note('Book', 'source'), note('Alone', 'character')];
  const all = L.readNotes(notes, { Birthdays: { A: 1, B: 1 }, Book: { A: 1, B: 1 }, M: { A: 3, N: 1 }, N: { B: 1 } });
  assert.deepEqual(L.wayBetween(all, 'A', 'B'), ['A', 'M', 'N', 'B']);
  assert.equal(L.wayBetween(all, 'A', 'B', new Set(['M'])), null);
  assert.equal(L.wayBetween(all, 'A', 'B', new Set(['N\nM'])), null); // closed in both directions
  assert.deepEqual(L.wayBetween(all, 'A', 'Birthdays'), ['A', 'Birthdays']);
  for (const [a, b] of [['A', 'Alone'], ['A', 'A'], ['A', 'gone']]) assert.equal(L.wayBetween(all, a, b), null);
});
