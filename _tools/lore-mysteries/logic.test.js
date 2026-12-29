// Tests of the Lore Mysteries plugin (.obsidian/plugins/lore-mysteries). Run: node --test _tools/lore-mysteries/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

// main.js asks for "obsidian", which only exists inside the app.
const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin: class {}, ItemView: class {}, debounce: f => f };
  return load.call(this, id, ...rest);
};
const VAULT = path.resolve(__dirname, '../..');
const { logic: L } = require(path.join(VAULT, '.obsidian/plugins/lore-mysteries/main.js'));

const FACTS = rows => '## Facts\n\n| # | What | Who | Why | When | Status | Source |\n|---|---|---|---|---|---|---|\n' + rows.join('\n') + '\n\n';
const WEB = '[Wiki: X](https://x.org/X_(y))';
const NOTES = [
  { path: 'Characters/Yugo/Yugo.md', fm: { type: 'character', aliases: ['King Yugo'], name_fr: 'Hugo', summary: 'A boy.' },
    text: FACTS([`| 1 | Meets [[Nox\\|him]] | [[Yugo]], [[Ruel]] | Unknown | 981 | reported | ${WEB} |`, `| 2 | Eats | [[Yugo]] | Unknown | 981 | official | ${WEB} |`])
      + '## Not known\n\n- Where he was born.\n- None recorded.\n- What no text above answers.\n\n## Sources\n\n- x\n' },
  { path: 'Characters/Nox/Nox.md', fm: { type: 'character', summary: 'A clockmaker.' }, text: '## Not known\n\nNone found.\n' },
  { path: "Events/Ogrest's Chaos/Ogrest's Chaos.md", fm: { type: 'event', precision: 'placed', sort_year: 5, when: 'Long ago', who: '[[King Yugo]]', where: '[[Zinit]]', summary: 'Flood.' },
    text: '## Why it is at this place in the timeline\n\nAfter [[Nox]] in [[Zinit]].\n\n## Not known\n\n- Who began it.\n' },
  { path: 'Events/Dated/Dated.md', fm: { type: 'event', precision: 'exact', sort_year: 1, who: '[[Yugo]]' }, text: 'See [[Zinit]] twice, [[Zinit]].' },
  { path: 'Conflicts/Age of Yugo.md', fm: { type: 'conflict', ruling: 'open', severity: 'minor', kind: 'date', about: ['[[Yugo]]', '[[Tot]]'], version_a: '12', version_b: '13', source_a: WEB, source_b: WEB, official_answer: 'None found', suggestion: 'Ask.', summary: 'One year apart.' }, text: '## Possible explanations\n\nRounding.\n' },
  { path: 'Conflicts/Big one.md', fm: { type: 'conflict', ruling: 'open', severity: 'major', kind: 'story', about: [['Nox']], summary: 'S' }, text: '' },
  { path: 'Conflicts/Closed.md', fm: { type: 'conflict', ruling: 'explained', about: ['[[Yugo]]'] }, text: '' },
  { path: 'Statements/Tot on Yugo.md', fm: { type: 'statement', checked: false, person: 'Tot', about: ['[[Yugo]]'], summary: 'He is old.' }, text: '## What was said\n\nOld.\n' },
  { path: 'Statements/Read.md', fm: { type: 'statement', checked: true, about: ['[[Yugo]]'] }, text: '' },
  { path: 'Creators/Tot/Tot.md', fm: { type: 'creator', aliases: ['Mr T'] }, text: FACTS([`| 1 | Draws | [[Tot]] | Unknown | 2004 | reported | ${WEB} |`]) + '## Not known\n\n- His civil name.\n\n[[Secret Person]]' },
  { path: 'Sources/Wakfu.md', fm: { type: 'source', makers: ['[[Some Maker]]'] }, text: 'makers: [[Some Maker]]\n\n## Not known\n\n- The release day.\n' },
  { path: 'Community/Theories/T.md', fm: { type: 'community' }, text: '[[Fan Idea]]\n\n## Not known\n\n- All.\n' },
  { path: 'Templates/Character template.md', fm: { type: 'character' }, text: '[[Name]]\n\n## Not known\n\n- x\n' },
  { path: 'Gaps.md', fm: { type: 'generated' }, text: '[[Only Generated]]' },
];
const index = L.buildIndex(NOTES);
const titles = shelf => index.shelves[shelf].map(c => c.title);

test('open questions leave out lines that ask nothing', () => {
  const q = s => L.openQuestions('## Not known\n\n' + s + '\n\n## Sources\n- z');
  assert.deepEqual(q('- Who he is.\n* Where he is.'), ['Who he is.', 'Where he is.']);
  for (const filler of ['None found.', '- None recorded.', '- Nothing else found.', '- Nothing further noted.', '- No open question beyond the Unknown cells above.',
    '- What happens in detail, where no cell above says it.', '- What no text above answers.', '']) assert.deepEqual(q(filler), [], filler);
  assert.deepEqual(q('- No in-world date is shown.'), ['No in-world date is shown.']);
  assert.deepEqual(L.openQuestions('no such part'), []);
});

test('Windows line ends and escaped bars', () => {
  assert.deepEqual(L.openQuestions('## Not known\r\n\r\n- A.\r\n'), ['A.']);
  assert.equal(L.facts(FACTS(['| 1 | a [[B\\|c]] | d | e | f | `Reported` | g |']))[0].status, 'reported');
});

test('shelves hold the right cases in the right order', () => {
  assert.deepEqual(titles('conflict'), ['Big one', 'Age of Yugo']);
  assert.deepEqual(titles('unknown'), ['Who began it.', 'Where he was born.']);
  assert.deepEqual(titles('missing'), ['Zinit', 'Ruel']);
  assert.deepEqual(titles('year'), ["Ogrest's Chaos"]);
  assert.deepEqual(titles('discover'), ['Meets him', 'Tot on Yugo']);
});

test('a missing name counts notes, not links, and shows where it is mentioned', () => {
  const zinit = index.shelves.missing[0];
  assert.equal(zinit.data.mentions.length, 2);
  assert.equal(zinit.data.mentions[0].note, 'Dated');
  assert.match(zinit.data.mentions[0].text, /See \[\[Zinit\]\]/);
});

test('makers and names known only through creators are never offered', () => {
  const all = JSON.stringify(index.cases.map(c => [c.title, c.names]));
  for (const hidden of ['Some Maker', 'Secret Person', 'civil', 'Tot"', 'Fan Idea', 'Only Generated', 'release day', 'Draws'])
    assert.ok(!all.includes(hidden), hidden);
  assert.deepEqual(L.search(index, 'mr t'), []);
});

test('names follow aliases and lists made by YAML', () => {
  assert.deepEqual(index.shelves.year[0].names, ["Ogrest's Chaos", 'Yugo', 'Zinit']);
  assert.deepEqual(index.shelves.conflict[0].names, ['Nox']);
});

test('case ids are unique', () => {
  assert.equal(new Set(index.cases.map(c => c.id)).size, index.cases.length);
});

test('related: shares a name, other kinds first, discovery last, never itself', () => {
  const start = index.shelves.conflict[1];
  const r = L.related(index, start, 6);
  assert.ok(r.length >= 3 && r.every(x => x.item.id !== start.id && x.item.names.includes(x.name)));
  const kinds = r.map(x => x.item.shelf);
  assert.ok(kinds.indexOf('discover') > kinds.lastIndexOf('unknown'));
  assert.equal(L.related(index, start, 2).length, 2);
});

test('pick: no repeats until all were shown; one or no case is fine', () => {
  const list = ['a', 'b', 'c'].map(id => ({ id }));
  const seen = new Set();
  const got = [];
  for (let i = 0; i < 3; i++) { const c = L.pick(list, seen, null, Math.random); seen.add(c.id); got.push(c.id); }
  assert.deepEqual(got.sort(), ['a', 'b', 'c']);
  const next = L.pick(list, seen, list[1], () => 0);
  assert.ok(next && next.id !== 'b');
  assert.equal(L.pick([list[0]], new Set(['a']), list[0], () => 0).id, 'a');
  assert.equal(L.pick([], new Set(), null, () => 0), null);
});

test('random problem: every problem shelf, never discovery', () => {
  const seen = new Set();
  const shelves = new Set();
  for (let i = 0; i < 300; i++) { const c = L.randomProblem(index, seen, null, Math.random); seen.add(c.id); shelves.add(c.shelf); }
  assert.deepEqual([...shelves].sort(), ['conflict', 'missing', 'unknown', 'year']);
  assert.equal(L.randomProblem(L.buildIndex([]), new Set(), null, Math.random), null);
});

test('search: other languages, accents, apostrophes and names without a note', () => {
  assert.equal(L.search(index, 'hugo')[0].name, 'Yugo');
  assert.equal(L.search(index, 'ogrest’s')[0].name, "Ogrest's Chaos");
  assert.equal(L.search(index, 'ZINÍT')[0].name, 'Zinit');
  assert.deepEqual(L.search(index, '  '), []);
  const yugo = L.search(index, 'yugo')[0];
  assert.deepEqual([yugo.open, yugo.told], [4, 2], 'told by others is not counted as open');
});

test('narrow: text, folder, kind and severity', () => {
  assert.equal(L.narrow(index.shelves.conflict, { severity: 'major' }).length, 1);
  assert.equal(L.narrow(index.shelves.conflict, { kind: 'date', text: 'YEAR apart' }).length, 1);
  assert.equal(L.narrow(index.shelves.unknown, { folder: 'Events' }).length, 1);
  assert.equal(L.narrow(index.shelves.unknown, {}).length, 2);
});

test('GitHub address: right form, short enough, whole characters', () => {
  for (const c of index.cases) {
    const u = new URL(L.issueUrl(c));
    assert.equal(u.origin + u.pathname, 'https://github.com/Toru8P/KrosmozLorePoint/issues/new');
    assert.equal(u.searchParams.get('template'), '3-research.yml');
    assert.ok(u.searchParams.get('title') && u.searchParams.get('question'));
    assert.ok(!/\[\[/.test(u.search + decodeURIComponent(u.search)));
  }
  const long = { ...index.shelves.conflict[1], data: { ...index.shelves.conflict[1].data, version_a: '😀é'.repeat(5000) }, title: 'é'.repeat(3000) };
  const url = L.issueUrl(long);
  assert.ok(url.length < 6000, String(url.length));
  assert.ok(!decodeURIComponent(url).includes('\ufffd'));
});

test('issue lists: open issues, with labels that have spaces in quotes', () => {
  const q = label => { const u = new URL(L.issuesUrl(label)); return [u.pathname, u.searchParams.get('q')]; };
  assert.deepEqual(q(), ['/Toru8P/KrosmozLorePoint/issues', 'is:issue is:open']);
  assert.deepEqual(q('needs source'), ['/Toru8P/KrosmozLorePoint/issues', 'is:issue is:open label:"needs source"']);
  assert.ok(L.LABELS.some(([label]) => label === 'research'), 'the label of the research form');
});

/* The real vault. Its numbers grow, so this checks them against a second, simpler count. */
function realNotes() {
  const out = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (/^[._]/.test(e.name) || e.name === 'docs') continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.md')) {
        const text = fs.readFileSync(p, 'utf8').replace(/^\ufeff/, '');
        const fm = {};
        for (const l of ((text.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || '').split(/\r?\n/)) {
          const m = l.match(/^(\w+):\s*(.*)$/);
          if (!m) continue;
          const v = m[2].trim();
          const quoted = v.match(/^"((?:[^"\\]|\\.)*)"/);
          if (v.startsWith('[')) { try { fm[m[1]] = JSON.parse(v); } catch { fm[m[1]] = v; } }
          else fm[m[1]] = quoted ? quoted[1] : v === 'true' ? true : v === 'false' ? false : v.replace(/\s+#.*$/, '') || null;
        }
        out.push({ path: path.relative(VAULT, p).replace(/\\/g, '/'), fm, text });
      }
    }
  };
  walk(VAULT);
  return out;
}

test('the real vault', t => {
  const notes = realNotes();
  const from = Date.now();
  const real = L.buildIndex(notes);
  const n = Object.fromEntries(Object.entries(real.shelves).map(([k, v]) => [k, v.length]));
  t.diagnostic(`${JSON.stringify(n)} in ${Date.now() - from} ms`);
  const count = (folder, re) => notes.filter(x => x.path.startsWith(folder) && re.test(x.text)).length;
  assert.equal(n.conflict, count('Conflicts/', /^ruling: "?open/m));
  assert.equal(n.year, count('Events/', /^precision: "?placed/m));
  assert.equal(real.shelves.discover.filter(c => c.data.person !== undefined).length, count('Statements/', /^checked: "?false/m));
  assert.equal(new Set(real.cases.map(c => c.id)).size, real.cases.length);
  assert.ok(n.unknown > 300 && n.missing > 20 && n.discover > 500);
  const gaps = notes.find(x => x.path.endsWith('Gaps.md')).text;
  t.diagnostic('missing here, not in Gaps: ' + real.shelves.missing.filter(c => !gaps.includes(`[[${c.title}]] | - |`)).map(c => c.title).join('; '));
  t.diagnostic('in Gaps, not here: ' + [...gaps.matchAll(/^\| \[\[([^\]]+)\]\] \| - \|/gm)].map(m => m[1]).filter(x => !real.shelves.missing.some(c => c.title === x)).join('; '));
  for (const c of real.cases) assert.ok(L.issueUrl(c).length < 6000, c.id);
});
