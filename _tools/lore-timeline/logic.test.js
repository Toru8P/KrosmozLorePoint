// Tests of the Lore Timeline plugin (.obsidian/plugins/lore-timeline). Run: node --test _tools/lore-timeline/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

// main.js asks for "obsidian", which only exists inside the app.
const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin: class {}, ItemView: class {}, setIcon() {}, debounce: f => f };
  return load.call(this, id, ...rest);
};
const VAULT = path.resolve(__dirname, '../..');
const { logic: L } = require(path.join(VAULT, '.obsidian/plugins/lore-timeline/main.js'));

const ev = (name, year, more = {}) => ({ name, year, era: '', precision: 'exact', threads: [], before: [], after: [], ...more });

test('links: plain, renamed, escaped for tables, with heading', () => {
  assert.deepEqual(L.parseLinks('[[Yugo]] and [[Mount Zinit (981)|the mount]], [[Zinit (vessel)\\|Zinit]], [[Nox#Facts|x]]'),
    ['Yugo', 'Mount Zinit (981)', 'Zinit (vessel)', 'Nox']);
  assert.deepEqual(L.parseLinks(undefined), []);
});

test('tokens: vault links, web links and plain text; unsafe links become text', () => {
  assert.deepEqual(L.tokens('By [[Yugo|him]], see [a (b)](https://x.org/a_(b)) `k`'), [
    { t: 'text', text: 'By ' }, { t: 'note', text: 'him', to: 'Yugo' }, { t: 'text', text: ', see ' },
    { t: 'web', text: 'a (b)', to: 'https://x.org/a_(b)' }, { t: 'text', text: ' k' }]);
  assert.deepEqual(L.tokens('[x](javascript:alert)'), [{ t: 'text', text: 'x' }]);
});

test('property values that YAML turned into lists or numbers', () => {
  assert.equal(L.asText(400), '400');
  assert.equal(L.asText([['Yugo']]), '[[Yugo]]');
  assert.equal(L.asText(['[[A]]', 'B']), '[[A]], B');
  assert.equal(L.asText(null), '');
});

test('year: numbers and number strings only', () => {
  assert.equal(L.readYear('-10200.5'), -10200.5);
  assert.equal(L.readYear(0), 0);
  for (const bad of ['', null, undefined, 'about 5', NaN]) assert.equal(L.readYear(bad), null);
});

test('before and after rows', () => {
  const body = '| Before it | [[A]] then [[B\\|b]] |\r\n| After it | Unknown |\r\n';
  assert.deepEqual(L.rowLinks(body, 'Before'), ['A', 'B']);
  assert.deepEqual(L.rowLinks(body, 'After'), []);
});

test('still unknown: keeps questions, hides filler', () => {
  assert.deepEqual(L.stillUnknown('## Not known\n\n- How long the war lasted.\n- None recorded.\n\n## Sources\n- x'), ['How long the war lasted.']);
  for (const filler of ['None found.', '- No open question beyond the Unknown cells above.', '- Nothing else found.', '- No source read says more.'])
    assert.deepEqual(L.stillUnknown('## Not known\n\n' + filler + '\n'), []);
  assert.deepEqual(L.stillUnknown('no such section'), []);
});

test('layout: order kept, always spaced, long gaps shrunk', () => {
  const out = L.layout([ev('c', 981.02), ev('a', -8000), ev('b', 981.01), ev('d', 981.02)]);
  assert.deepEqual(out.events.map(e => e.name), ['a', 'b', 'c', 'd']);
  const x = out.events.map(e => e.x);
  for (let i = 1; i < x.length; i++) assert.ok(x[i] - x[i - 1] >= L.MIN_GAP);
  assert.ok(x[1] - x[0] <= L.MAX_GAP);
  assert.deepEqual(L.layout([]).events, []);
});

test('gaps: years only claimed when both ends have a sourced date', () => {
  const g = L.layout([ev('a', -8000), ev('b', -1000), ev('c', 0, { precision: 'placed' })]).gaps;
  assert.deepEqual(g.map(q => q.text), ['about 7,000 years', 'unknown length']);
});

test('the dial: an unknown year shows the nearest known years around it', () => {
  const placed = { precision: 'placed' };
  const list = [ev('a', 10, placed), ev('b', 500), ev('c', 520, placed), ev('d', 550, placed), ev('e', 600.4, { precision: 'approx' }), ev('f', 610, placed), ev('g', 600.9 + 20), ev('h', 700, placed)];
  const { events } = L.layout(list);
  assert.deepEqual(events.map(e => L.dialYear(events, e)), ['Unknown (before 500)', 'Around year 500', 'Unknown (500 - 600)', 'Unknown (500 - 600)', 'Around year 600', 'Unknown (600 - 620)', 'Around year 620', 'Unknown (after 620)']);
  const old = L.layout([ev('a', -8000), ev('b', -900, placed), ev('c', -211), ev('d', -211, { ...placed, name: 'd' }), ev('e', -211, { name: 'z' })]).events;
  assert.equal(L.dialYear(old, old[1]), 'Unknown (-8000 to -211)');
  assert.equal(L.dialYear(old, old[3]), 'Unknown (about -211)');
  assert.equal(L.dialYear([list[0]], list[0]), 'Unknown');
});

test('bands follow the limits in the rules', () => {
  const { events, bands } = L.layout([ev('a', -20000, { era: 'Creation' }), ev('b', -212), ev('c', -211), ev('d', 788.9), ev('e', 789), ev('f', 816, { era: 'Age of the Dofus' })]);
  assert.deepEqual(bands.map(b => b.name), ['Creation', 'Primitive Age', 'Age of the Dofus', 'Era of Wakfu']);
  assert.deepEqual(events.map(e => e.band), [0, 1, 2, 2, 3, 3]);
});

test('clusters: apart when zoomed in, merged when zoomed out, nothing lost', () => {
  const { events } = L.layout(Array.from({ length: 60 }, (_, i) => ev('e' + i, 981 + i / 100)));
  assert.equal(L.clusters(events, L.MAX_ZOOM).length, 60);
  const far = L.clusters(events, 0.2);
  assert.ok(far.length < 20);
  assert.equal(far.reduce((n, c) => n + c.events.length, 0), 60);
});

test('labels never overlap in a row, and no leader line crosses a label', () => {
  const items = Array.from({ length: 40 }, (_, i) => ({ x: i * 23, w: 60 + (i * 37) % 90 }));
  const rows = L.labelRows(items, 6);
  items.forEach((a, i) => items.forEach((b, j) => {
    if (i >= j || rows[i] < 0 || rows[j] < 0) return;
    if (rows[j] >= rows[i]) assert.ok(b.x > a.x + a.w, `${i} and ${j}`);
  }));
});

test('titles use as few rows as they need', () => {
  assert.deepEqual(L.compactRows([{ x: 0, w: 10 }, { x: 20, w: 10 }], 9), [0, 0]);
  assert.deepEqual(L.compactRows([{ x: 0, w: 30 }, { x: 20, w: 10 }], 9), [1, 0]);
  assert.deepEqual(L.compactRows([], 0), []);
});

test('a group is named after its best connected event', () => {
  assert.equal(L.headline([{ n: 1 }, { n: 5 }, { n: 5, late: true }], e => e.n).late, undefined);
});

test('walk: stated links first, neighbour in time otherwise', () => {
  const { events } = L.layout([ev('a', 1), ev('b', 2, { before: ['c', 'gone'] }), ev('c', 3)]);
  const p = L.walkPaths(events[1], events, new Set());
  assert.deepEqual([p.before.map(q => q.event.name), p.before[0].stated], [['c'], true]);
  assert.deepEqual([p.after[0].event.name, p.after[0].stated], ['c', false]);
  assert.deepEqual(L.walkPaths(events[0], events, new Set()).before, []);
});

test('walk: shared names, unvisited and rare first, at most four, no repeats', () => {
  const T = (...n) => ({ threads: n.map(key => ({ key, kind: 'who' })) });
  const { events } = L.layout([ev('x', 1), ev('me', 2, T('Common', 'Rare')), ev('y', 3),
    ...['p', 'q', 'r', 's', 't'].map((n, i) => ev(n, 10 + i, T('Common'))), ev('rare', 50, T('Rare', 'Common'))]);
  const me = events.find(e => e.name === 'me');
  const also = L.walkPaths(me, events, new Set(['p'])).also;
  assert.equal(also.length, 4);
  assert.equal(also[0].event.name, 'rare');
  assert.ok(!also.some(q => q.event.name === 'p' || q.event.name === 'me'));
  assert.equal(new Set(also.map(q => q.event.name)).size, 4);
});

test('surprise: sees everything once before repeating, never the current one', () => {
  const pool = ['a', 'b', 'c'].map(n => ev(n, 1));
  const seen = new Set();
  const got = [1, 2, 3].map(() => L.surprise(pool, seen, null).name);
  assert.deepEqual([...got].sort(), ['a', 'b', 'c']);
  for (let i = 0; i < 20; i++) assert.notEqual(L.surprise(pool, seen, 'a').name, 'a');
  assert.equal(L.surprise([], seen, null), null);
  assert.equal(L.surprise([pool[0]], seen, 'a').name, 'a');
});

test('search: ignores case and accents, finds other languages, best first', () => {
  const index = [
    { title: 'Birth of Yugo', names: [] }, { title: 'Yugo', names: ['Юго', 'ユーゴ'] }, { title: 'Otomai', names: ['Otomaï'] }];
  assert.deepEqual(L.search(index, 'YUGO').map(r => r.title), ['Yugo', 'Birth of Yugo']);
  assert.equal(L.search(index, 'юго')[0].title, 'Yugo');
  assert.equal(L.search(index, 'otomaï')[0].title, 'Otomai');
  assert.deepEqual(L.search(index, '  '), []);
});

test('release dates: how much of a date is known', () => {
  assert.equal(L.readDate('2016').rough, true);
  assert.deepEqual([L.readDate(2016).from, L.readDate(2016).to], [2016, 2017]);
  assert.equal(L.readDate('2009-07').from, 2009.5);
  assert.equal(L.readDate('2009-07').rough, false);
  for (const bad of ['Unknown', '', null, 'Unknown (its last card is year 983)']) assert.equal(L.readDate(bad), null);
});

test('works: lane, makers, credits and dates', () => {
  const w = L.readWork({ name: 'X', path: '', resolve: n => n === 'XaV' ? 'Xavier' : n,
    fm: { medium: 'Comic', release: '2009', release_end: '', makers: '[[Ankama]], Someone', in_world: 'Unknown' },
    body: '## Makers\r\n\r\n| Who | What they did | Source |\r\n|---|---|---|\r\n| [[XaV\\|X. V.]] | drew it | a |\r\n\r\n## Sources\r\n' });
  assert.equal(L.LANES[w.lane][0], 'Comics and manga');
  const row = medium => L.LANES[L.readWork({ name: 'B', path: '', resolve: n => n, fm: { medium }, body: '' }).lane][0];
  assert.deepEqual([row('video game'), row('board game')], ['Games', 'Board and card games']);
  for (const [title] of L.LANES) assert.ok(L.WORDS[title], title);
  assert.deepEqual(w.makers, ['Ankama', 'Xavier']);
  assert.deepEqual(L.readWork({ name: 'X', path: '', resolve: n => n, isMaker: k => k !== 'Yugo', fm: { makers: '[[Tot]], [[Yugo]]' }, body: '' }).makers, ['Tot']);
  assert.deepEqual(w.credits, [{ who: '[[XaV\\|X. V.]]', did: 'drew it' }]);
  assert.deepEqual([w.end, w.inWorld, w.released], [null, '', '2009']);
  assert.equal(L.readWork({ name: 'Y', path: '', resolve: n => n, fm: {}, body: '' }).lane, L.LANES.length - 1);
});

test('fun facts: only sourced rows that say something', () => {
  const body = '## Facts\n\n| # | What | Who | Why | When | Status | Source |\n|---|---|---|---|---|---|---|\n'
    + '| 1 | He builds a clock that stops the [[Xelor\\|god]] | a | Unknown | 26 | official | [book](https://x.org) |\n'
    + '| 2 | A fan theory about something long enough | a | b | c | community | [x](https://x.org) |\n'
    + '| 3 | A claim nobody can show a source for | a | b | c | official | Unknown |\n| 4 | Dies | a | b | c | official | s |\n';
  assert.deepEqual(L.readFacts(body), [{ what: 'He builds a clock that stops the [[Xelor\\|god]]', why: '', when: '26', status: 'official', source: '[book](https://x.org)' }]);
  assert.deepEqual(L.readFacts('nothing'), []);
});

test('works in one row never touch', () => {
  const works = Array.from({ length: 30 }, (_, i) => ({ name: 'w' + i, lane: i % 2, start: L.readDate(String(2004 + i % 9)), end: null }));
  const { placed, rows } = L.packWorks([...works, { name: 'none', lane: 0, start: null }], y => (y - 2004) * 40, () => 70);
  assert.equal(placed.length, 30);
  for (const a of placed) for (const b of placed) {
    if (a !== b && a.work.lane === b.work.lane && a.row === b.row && a.x <= b.x) assert.ok(b.x >= a.x + a.width + 70);
  }
  assert.ok(rows[0] > 1 && rows[4] === 0);
});

test('lore changes: read from a note, by year, works between them, undated last', () => {
  const make = (name, date, more = {}) => L.readChange({ name, path: name, fm: { date, kind: 'retcon', version: 'Unknown', ...more }, body: '## Who, what, why, when\n\nTot said so.\n\n## Sources\n' });
  const late = make('Late', '2026-11-26', { big: true }), early = make('Early', '2014'), none = make('None', 'Unknown', { kind: 'other' });
  assert.deepEqual([late.big, early.big, late.kind, none.kind, late.version, late.story], [true, false, 'Rewritten', '', '', 'Tot said so.']);
  const work = (name, release, medium) => L.readWork({ name, path: name, fm: { medium, release }, body: '', resolve: n => n });
  const years = L.yearsOf([none, late, early], [work('Series', '2026-10-02', 'series'), work('Book', '2015', 'novel'), work('Lost', 'Unknown', 'series')]);
  assert.deepEqual(years.map(y => [y.year, y.items.map(i => (i.change || i.work).name)]), [[2014, ['Early']], [2026, ['Series', 'Late']], [0, ['None']]]);
});

test('every real lore change can be read, and the big ones say what was before and after', () => {
  const dir = path.join(VAULT, 'Version changes');
  const all = fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
    const body = fs.readFileSync(path.join(dir, f), 'utf8'), fm = {};
    for (const m of body.split('---')[1].matchAll(/^(\w+):[ ]*(.*?)\r?$/gm)) fm[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
    return L.readChange({ name: f, path: f, fm, body });
  });
  assert.ok(all.every(c => c.kind && c.before && c.after && c.game));
  assert.ok(all.every(c => c.start || /^unknown$/i.test(c.date)));
  assert.ok(all.filter(c => c.big).length >= 15);
});

test('all real event notes can be read and laid out', () => {
  const raw = [];
  for (const dir of fs.readdirSync(path.join(VAULT, 'Events'))) {
    const text = fs.readFileSync(path.join(VAULT, 'Events', dir, dir + '.md'), 'utf8');
    const fm = {};
    for (const m of text.split('---')[1].matchAll(/^(\w+):[ ]*(.*?)\r?$/gm)) fm[m[1]] = m[2].replace(/^"(.*)"$/, '$1').replace(/\\"/g, '"');
    raw.push(L.readEvent({ name: dir, path: '', fm, body: text, resolve: n => n }));
  }
  assert.ok(raw.every(Boolean));
  const { events } = L.layout(raw);
  assert.equal(events.length, raw.length);
  assert.ok(events.every(e => ['exact', 'approx', 'placed'].includes(e.precision) && e.summary && e.when));
  for (const e of events) L.walkPaths(e, events, new Set());
  console.log(events.length, 'events,', Math.round(events.at(-1).x), 'units wide,', events.filter(e => e.unknown.length).length, 'with open questions');
});

/* Languages */
const SOURCE = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-timeline/main.js'), 'utf8');

test('languages: every text the code asks for is translated', () => {
  const asked = [...SOURCE.matchAll(/\btr\((?:[^'()]*\? )?'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\(.)/g, '$1'));
  assert.ok(asked.length > 50);
  for (const key of asked) assert.ok(L.WORDS[key], key);
  // a text with {0} always gets its value
  assert.deepEqual([...SOURCE.matchAll(/\btr\('(?:[^'\\]|\\.)*\{\d\}(?:[^'\\]|\\.)*'\)/g)].map(m => m[0]), []);
});

test('languages: no text on the screen goes around the translation', () => {
  const screen = SOURCE.slice(SOURCE.indexOf('extends ItemView'));
  const loose = [...screen.matchAll(/(?:\b(?:text|placeholder|title)|'aria-label'): ['`]([A-Z][a-z]+[^'`]*)['`]|(?:setText|appendText)\(['`]([^'`$]*[A-Za-z]{2}[^'`]*)['`]\)/g)].map(m => m[0]);
  assert.deepEqual(loose, []);
  const code = screen.split('\n').filter(l => !/^\s*(\/\/|\/?\*)/.test(l)).join('\n');
  const bare = [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].filter(m => L.WORDS[m[1].replace(/\\(.)/g, '$1')] && !/(\btr\(|=== )$/.test(code.slice(0, m.index))
    && !/\btr\([^()]*\? (?:'[^']*' : )?$/.test(code.slice(Math.max(0, m.index - 80), m.index))).map(m => m[0]);
  assert.deepEqual(bare, []);
});

test('languages: same values in every language, and the right number of plural forms', () => {
  const holes = s => [...new Set(s.match(/\{\d\}/g) || [])].sort().join();
  for (const [key, [fr, ru]] of Object.entries(L.WORDS)) {
    for (const text of [fr, ru, L.PLURALS[key] || key].flat()) {
      assert.ok(text && text.trim() === text, key);
      assert.equal(holes(text), holes(key), `${key} -> ${text}`);
    }
    assert.equal(Array.isArray(fr) && fr.length, !!L.PLURALS[key] && 2, key);
    assert.equal(Array.isArray(ru) && ru.length, !!L.PLURALS[key] && 3, key);
  }
});

test('languages: plurals, dates and names', () => {
  const [key, forms] = Object.entries(L.WORDS).find(([k]) => k === '{0} events');
  const which = n => forms[1].findIndex(f => f.replace('{0}', n) === L.tr(key, n));
  L.speak('ru');
  assert.deepEqual([1, 21, 101].map(which), [0, 0, 0]);
  assert.deepEqual([2, 4, 22, 104].map(which), [1, 1, 1, 1]);
  assert.deepEqual([0, 5, 11, 12, 14, 111].map(which), [2, 2, 2, 2, 2, 2]);
  assert.equal(L.sayDate('2008-10-30'), '30 октября 2008');
  assert.equal(L.localName({ name_ru: 'Алибер / Альберт' }), 'Алибер');
  assert.equal(L.localName({ name_fr: 'Alibert' }), '');
  L.speak('fr');
  assert.equal(L.tr(key, 1), forms[0][0].replace('{0}', 1));
  assert.equal(L.tr(key, 0), forms[0][0].replace('{0}', 0));
  assert.equal(L.sayDate('2008-10'), 'octobre 2008');
  assert.equal(L.sayDate('2008-13-40'), '2008-13-40');
  L.speak('en');
  assert.equal(L.tr(key, 1), L.PLURALS[key][0].replace('{0}', 1));
  assert.equal(L.sayDate('2008-10-30'), '30 October 2008');
});
