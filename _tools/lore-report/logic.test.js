// Tests of the Lore Report plugin (.obsidian/plugins/lore-report). Run: node --test _tools/lore-report/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

let maker; // what the plugin gives Obsidian to make its page
class Plugin { registerView(type, make) { maker = make; } registerEvent() {} addRibbonIcon() {} addCommand() {} }
const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin, ItemView: class { constructor(leaf) { this.leaf = leaf; } }, PluginSettingTab: class {}, Setting: class {}, Notice: class {}, debounce: f => f, setIcon() {} };
  return load.call(this, id, ...rest);
};
const VAULT = path.join(__dirname, '..', '..');
const PLUGIN = path.join(VAULT, '.obsidian/plugins/lore-report');
const { logic: L } = require(path.join(PLUGIN, 'main.js'));
const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
const form = name => fs.readFileSync(path.join(VAULT, '.github/ISSUE_TEMPLATE', name.replace(/(\.yml)?$/, '.yml')), 'utf8');
const param = (url, name) => new URL(url).searchParams.get(name);
const inLang = (code, run) => { L.speak(code); try { return run(); } finally { L.speak('en'); } };
const NOX = 'Characters/Nox/Nox.md';

/* ---- The cases and the report ---- */

test('there are 14 cases in four groups, each with a title, a line and an example in French and Russian', () => {
  assert.equal(L.CASES.length, 14);
  assert.deepEqual(L.CASES.map(c => c.id), ['wrong', 'weak', 'typo', 'picture', 'tool', 'hole', 'fact', 'source', 'missing', 'disagree', 'question', 'name', 'line', 'whole']);
  assert.deepEqual([...new Set(L.CASES.map(c => c.group))], ['wrong', 'new', 'question', 'translation']);
  for (const c of L.CASES) for (const text of [c.name, c.what, c.example]) assert.ok(L.WORDS[text], `${c.id}: ${text}`);
  for (const [, name] of L.GROUPS) assert.ok(L.WORDS[name], name);
  for (const c of L.CASES) for (const id of c.needed) assert.ok(c.fields.includes(id), `${c.id} needs ${id}`);
});

test('each case goes to its form', () => {
  const forms = Object.fromEntries(L.CASES.map(c => [c.id, c.form]));
  assert.deepEqual(forms, { wrong: '1-mistake', weak: '1-mistake', typo: '1-mistake', picture: '1-mistake', tool: '7-tool-problem', hole: '2-new-lore', fact: '2-new-lore', source: '2-new-lore',
    missing: '3-research', disagree: '3-research', question: '3-research', name: '6-translation', line: '6-translation', whole: '6-translation' });
  const draft = { note: NOX, says: 'x', name: 'y', language: 'ru', tool: 'Lore Map', device: 'obsidian-phone' };
  for (const c of L.CASES) assert.equal(param(L.reportUrl(c, draft, 'Nox').url, 'template'), c.form + '.yml', c.id);
  for (const [lang, mixed, own] of [['fr', '4-francais', '8-traduction'], ['ru', '5-russian', '9-russian-translation']]) inLang(lang, () => {
    for (const c of L.CASES) {
      const url = L.reportUrl(c, draft, 'Nox').url, file = c.group === 'translation' ? own : mixed;
      assert.equal(param(url, 'template'), file + '.yml', `${lang} ${c.id}`);
      if (file === mixed) assert.ok(form(mixed).includes(`"${param(url, 'kind')}"`), `${lang} ${c.id}: ${param(url, 'kind')}`);
    }
  });
});

test('every field and every choice of a link exists in its form', () => {
  const draft = { note: NOX, fact: { n: '5', what: 'He was born.' }, part: 'why', gap: 'why', says: 'x', work: 'Wakfu (TV series)', where: 'season 1', sourceKind: 'official', seen: 'yes',
    language: 'ru', name: 'Нокс', nameFrom: 'dub', line: 'a b', differs: 'c', tool: 'Lore Map', device: 'obsidian-phone', pieces: {} };
  for (const lang of ['en', 'fr', 'ru']) inLang(lang, () => {
    for (const c of L.CASES) {
      const url = new URL(L.reportUrl(c, draft, 'Nox').url), text = form(url.searchParams.get('template'));
      for (const [id, value] of url.searchParams) {
        if (id === 'template' || id === 'title') continue;
        assert.ok(text.includes(`id: ${id}\n`), `${lang} ${c.id}: field ${id}`);
        const part = text.split(`id: ${id}\n`)[1].split('\n  - type:')[0];
        if (text.split(`id: ${id}\n`)[0].trimEnd().endsWith('type: dropdown')) assert.ok(part.includes(`- "${value}"`), `${lang} ${c.id}: ${id} = ${value}`);
      }
    }
  });
});

test('a report arrives as typed', () => {
  const says = 'Katar & co #1 100% | a\nb 🙂 Жж';
  for (const id of ['wrong', 'fact', 'question', 'tool', 'line']) {
    const c = L.caseOf(id), url = L.reportUrl(c, { note: NOX, says, differs: says, line: 'a', language: 'fr', tool: 'Lore Map', device: 'obsidian-phone' }, 'Nox');
    assert.equal(url.pasted, false);
    assert.ok([...new URL(url.url).searchParams.values()].some(v => v.includes(says)), id);
  }
});

test('a long report is pasted, a short one is carried', () => inLang('ru', () => {
  const c = L.caseOf('typo');
  const short = L.reportUrl(c, { note: NOX, says: 'ж'.repeat(900) }, 'Нокс');
  assert.equal(short.pasted, false);
  assert.ok(short.url.length <= L.LIMIT);
  assert.ok(param(short.url, 'details').includes('ж'.repeat(900)));
  const long = L.reportUrl(c, { note: NOX, says: 'ж'.repeat(1300) }, 'Нокс');
  assert.equal(long.pasted, true);
  assert.ok(long.url.length < 2000);
  assert.match(param(long.url, 'title'), /Нокс/);
  assert.ok(!long.url.includes(encodeURIComponent('жжжж')));
  assert.ok(long.full.includes('ж'.repeat(1300)));
}));

test('fields of another case are not sent', () => {
  const text = L.reportText(L.caseOf('typo'), { note: NOX, name: 'XNAME', line: 'XLINE', tool: 'Lore Map', says: 'YSAYS' }, 'Nox');
  assert.match(text.body, /YSAYS/);
  assert.doesNotMatch(text.full, /XNAME|XLINE|Lore Map/);
});

test('a report about a note ends with the links to its page', () => {
  assert.deepEqual(L.pageLinks(NOX, 5), { site: 'https://toru8p.github.io/KrosmozLorePoint/explore/#note/Characters/Nox/Nox.md/fact/5', github: 'https://github.com/Toru8P/KrosmozLorePoint/blob/HEAD/Characters/Nox/Nox.md' });
  const odd = L.pageLinks("Groups/Bar'Habi (clan)/a b.md");
  assert.equal(odd.github, 'https://github.com/Toru8P/KrosmozLorePoint/blob/HEAD/Groups/Bar%27Habi%20%28clan%29/a%20b.md');
  assert.ok(odd.site.endsWith('#note/Groups/Bar%27Habi%20%28clan%29/a%20b.md'));
  const text = L.reportText(L.caseOf('wrong'), { note: NOX, fact: { n: '5', what: 'He was [[born]].' }, says: 'No.' }, 'Nox');
  assert.match(text.full, /Nox\.md\/fact\/5\n/);
  assert.match(text.full, /blob\/HEAD\/Characters\/Nox\/Nox\.md$/);
  assert.match(text.body, /He was born\./);
  assert.equal(text.about, 'Nox, fact 5');
  assert.equal(text.title, 'Mistake: Nox, fact 5');
  assert.doesNotMatch(L.reportText(L.caseOf('tool'), { tool: 'Lore Map', device: 'obsidian-phone', says: 'x' }, '').full, /explore|blob/);
});

test('where to check goes to its own field, and into the text when the form has none', () => {
  const draft = { note: NOX, says: 'x', work: 'Wakfu (TV series)', where: 'season 1, episode 26' };
  const url = L.reportUrl(L.caseOf('wrong'), draft, 'Nox').url;
  assert.equal(param(url, 'source'), 'Wakfu (TV series), season 1, episode 26');
  assert.doesNotMatch(param(url, 'wrong'), /episode 26/);
  assert.match(L.reportText(L.caseOf('wrong'), draft, 'Nox').full, /episode 26/);
});

test('needed fields', () => {
  assert.deepEqual(L.missingOf(L.caseOf('wrong'), {}), ['note', 'says']);
  assert.deepEqual(L.missingOf(L.caseOf('wrong'), { note: NOX, says: ' ' }), ['says']);
  assert.deepEqual(L.missingOf(L.caseOf('wrong'), { note: NOX, says: 'x' }), []);
  assert.deepEqual(L.missingOf(L.caseOf('whole'), { note: NOX, language: 'ru', pieces: {} }), ['pieces']);
  assert.deepEqual(L.missingOf(L.caseOf('whole'), { note: NOX, language: 'ru', pieces: { a: 'б' } }), []);
  assert.deepEqual(L.missingOf(L.caseOf('name'), { note: NOX, language: 'other', name: 'x', nameFrom: 'own' }), ['other']);
});

test('a quote is counted', () => {
  assert.equal(L.countWords('Le Roi est un lâche et un menteur.'), 8);
  assert.equal(L.countWords('  '), 0);
  assert.equal(L.QUOTE, 15);
});

test('the search for what is already reported', () => {
  assert.equal(new URL(L.seenUrl('Nox')).searchParams.get('q'), 'is:issue is:open "Nox"');
});

/* ---- A note in pieces ---- */

const SMALL = `---
type: character
name_fr: Petit
---
# Small

> A small [[hero]] of the east.

![Small](<Small - model.webp>)
*Picture: WAKFU © Ankama*

## Facts

| # | What | Who | Why | When | Status | Source |
|---|---|---|---|---|---|---|
| 1 | He left home. | [[Father]] | To find his brother. | 970 | official | [[Wakfu (TV series)]] |
| 2 | He came back. | Unknown | Unknown | Unknown | reported | wiki |

## Story

He walks east.
The road is long.

- A first stop.
- A second stop.

### Later

He rests.

## Sources

- [[Wakfu (TV series)]], season 1
`;

test('a note is cut into pieces', () => {
  const pieces = L.piecesOf('Small', SMALL);
  assert.deepEqual(pieces.slice(0, 2).map(p => [p.section, p.label, p.text]), [['', 'Name', 'Small'], ['', 'Summary', 'A small [[hero]] of the east.']]);
  assert.deepEqual(pieces.filter(p => p.section === 'Facts').map(p => [p.label, p.text]), [['What', 'He left home.'], ['Why', 'To find his brother.'], ['What', 'He came back.']]);
  assert.deepEqual(pieces.filter(p => p.section === 'Story').map(p => p.text), ['He walks east. The road is long.', 'A first stop.', 'A second stop.', 'Later', 'He rests.']);
  assert.ok(!pieces.some(p => /Picture|webp|season 1|official|970/.test(p.text)));
  assert.equal(new Set(pieces.map(p => p.key)).size, pieces.length);
});

test('a note without facts still has pieces, and an empty one only its name', () => {
  const quest = L.piecesOf('A Quest (quest)', '---\ntype: quest\n---\n# A Quest\n\n## The quest\n\nYou are asked to carry a letter.\n\n## Sources\n\n- game\n');
  assert.deepEqual(quest.map(p => p.text), ['A Quest (quest)', 'You are asked to carry a letter.']);
  assert.deepEqual(L.piecesOf('Empty', '---\ntype: place\n---\n# Empty\n\n## Sources\n\n- a book\n').map(p => p.label), ['Name']);
  assert.deepEqual(L.piecesOf('Nothing', '').map(p => p.label), ['Name']);
});

test('a changed sentence is a new piece', () => {
  assert.equal(L.keyOf('Story', 'He walks east.'), L.keyOf('Story', 'He walks east.'));
  assert.notEqual(L.keyOf('Story', 'He walks east.'), L.keyOf('Story', 'He walks west.'));
  assert.notEqual(L.keyOf('Story', 'He walks east.'), L.keyOf('Facts', 'He walks east.'));
  const twice = L.piecesOf('Twice', '# Twice\n\n## Story\n\n- Same.\n- Same.\n');
  assert.equal(new Set(twice.map(p => p.key)).size, 3);
});

test('only what was filled is sent, each English line before its translation', () => {
  const pieces = L.piecesOf('Small', SMALL), fact = pieces.find(p => p.text === 'He left home.'), story = pieces.find(p => p.text === 'He rests.');
  const filled = { [fact.key]: 'Он ушёл из дома.', [story.key]: 'Он отдыхает.', gone: 'x', [pieces[0].key]: '  ' };
  assert.deepEqual(L.doneOf(pieces, filled), { done: 2, total: pieces.length });
  const text = L.translationText(pieces, filled);
  assert.match(text, /### Facts\n\n> \*\*What:\*\* He left home\.\n\nОн ушёл из дома\.\n\n### Story\n\n> He rests\.\n\nОн отдыхает\.$/);
  assert.doesNotMatch(text, /He came back|Small\n/);
  assert.deepEqual(L.splitFilled(pieces, filled), { live: { [fact.key]: 'Он ушёл из дома.', [story.key]: 'Он отдыхает.' }, lost: { gone: 'x' } });
});

test('a real note', () => {
  const pieces = L.piecesOf('Nox', fs.readFileSync(path.join(VAULT, NOX), 'utf8'));
  assert.ok(pieces.length > 10, String(pieces.length));
  assert.ok(pieces.every(p => p.text.trim() && p.key));
  assert.ok(!pieces.some(p => p.section === 'Sources'));
  assert.equal(new Set(pieces.map(p => p.key)).size, pieces.length);
});

test('a whole note goes out as its translation, with the language', () => inLang('ru', () => {
  const pieces = L.piecesOf('Small', SMALL), key = pieces[1].key;
  const text = L.reportText(L.caseOf('whole'), { note: NOX, language: 'ru', pieces: { [key]: 'Маленький герой.' }, cut: pieces }, 'Нокс');
  assert.match(text.full, /> A small \[\[hero\]\] of the east\.\n\nМаленький герой\./);
  assert.match(text.full, /Русский/);
}));

/* ---- Nothing lost ---- */

test('a draft comes back, but only for a note that still exists', () => {
  const draft = { id: 'whole', note: NOX, language: 'ru', says: 'a "b"\nc', pieces: { k: 'Ж' } };
  const packed = L.packDraft(draft);
  assert.equal(typeof packed, 'string');
  assert.deepEqual(L.unpackDraft(packed, [NOX]), draft);
  assert.equal(L.unpackDraft(packed, ['Characters/Yugo/Yugo.md']), null);
  assert.equal(L.unpackDraft('{broken', [NOX]), null);
  assert.equal(L.unpackDraft('', [NOX]), null);
  assert.equal(L.unpackDraft(L.packDraft({ id: 'no such case', says: 'x' }), [NOX]), null);
  assert.deepEqual(L.unpackDraft(L.packDraft({ id: 'tool', says: 'x' }), []), { id: 'tool', says: 'x' });
  assert.equal(L.packDraft({ id: 'tool' }), ''); // nothing typed yet
});

/* ---- The plugin as a whole ---- */

test('it never writes a note and never goes online', () => {
  for (const word of ['fetch(', 'requestUrl', 'XMLHttpRequest', 'vault.modify', 'vault.create', 'vault.delete', 'processFrontMatter', 'innerHTML', 'require(\'fs\')', 'saveData(']) assert.ok(!code.includes(word), word);
});

test('no website is offered as a work', () => {
  const works = L.worksOf([{ path: 'a', name: 'A game', fm: { type: 'source', medium: 'mmorpg' } }, { path: 'b', name: 'A wiki', fm: { type: 'source', medium: 'Website' } }, { path: 'c', name: 'Nox', fm: { type: 'character' } }]);
  assert.deepEqual(works.map(w => w.name), ['A game']);
});

test('every text of the screen has French and Russian', () => {
  for (const [, key] of code.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) assert.ok(L.WORDS[key.replace(/\\'/g, "'")], key);
  for (const key in L.WORDS) assert.ok(L.WORDS[key].length === 2 && L.WORDS[key].every(Boolean), key);
  for (const list of [L.PARTS, L.SOURCE_KINDS, L.SEEN, L.LANGUAGES, L.NAME_FROM, L.DEVICES, L.WHAT, L.FLAWS, L.ASKS]) for (const [, text] of list) assert.ok(L.WORDS[text], text);
});

test('the tour has 3 to 5 steps and the screen keeps to the rules of Obsidian', () => {
  const steps = (code.match(/tourSteps\(\$\) \{[\s\S]*?\n  \}/) || [''])[0].match(/\n {8}\[/g) || [];
  assert.ok(steps.length >= 3 && steps.length <= 5, String(steps.length));
  assert.doesNotMatch(code, /createSvg\([^)]*cls: '[^']* [^']*'/);
  assert.doesNotMatch(code.split('class View')[1].split('class LorePlugin')[0], /this\.(icon|leaf|app) = /);
});

/* ---- The page itself, with the drawing switched off: what reaches the storage of the device ---- */

const YUGO = 'Characters/Yugo/Yugo.md', KEPT = 'lore-report-draft', LINES = 'lore-report-lines';
const noteOf = file => ({ path: file, name: path.basename(file, '.md'), fm: { type: 'character', medium: '', name_en: '', name_fr: '', name_ru: '', aliases: [] } });
/** A page as Obsidian would open it. `shown`: the notes of the chosen game; `all`: every note of the vault. */
function page(store, shown = [NOX, YUGO], all = [NOX, YUGO]) {
  global.window = { localStorage: { getItem: () => null }, setTimeout: () => 0 };
  const app = { loadLocalStorage: key => store.get(key), saveLocalStorage: (key, value) => { store.set(key, value); }, workspace: { on() {}, trigger() {} }, // `store`: anything with get and set
   
    vault: { getAbstractFileByPath: () => null, getMarkdownFiles: () => all.map(file => ({ path: file })) } };
  const LorePlugin = require(path.join(PLUGIN, 'main.js'));
  const plugin = new LorePlugin(); plugin.app = app; plugin.onload();
  const view = maker({}, plugin); view.app = app;
  Object.assign(view, { draw() {}, move() {}, readNote() {}, main: { querySelector: () => null, firstElementChild: null }, field: { value: '' } });
  view.data = view.prepare(shown.map(noteOf));
  return view;
}
/** A reader in the middle of a whole note: Nox into Russian, two lines done. */
function translating(store = new Map()) {
  const view = page(store);
  view.choose('whole'); view.set('language', 'ru', true); view.pickNote(NOX);
  view.cut = [{ key: 'A|1', section: 'A', label: '', text: 'One.' }, { key: 'B|2', section: 'B', label: '', text: 'Two.' }];
  Object.assign(view.draft.pieces, { 'A|1': 'Раз.', 'B|2': 'Два.' });
  view.save();
  return view;
}

test('the lines of a note are kept apart from the report, by note and language', () => {
  assert.equal(L.linesKey({ language: 'ru', note: NOX }), 'ru|' + NOX);
  assert.equal(L.linesKey({ language: 'ru' }), '');
  assert.equal(L.linesKey({ note: NOX }), '');
  const all = { ['ru|' + NOX]: { a: 'Раз', b: '  ' }, ['fr|' + NOX]: {} };
  assert.deepEqual(L.unpackLines(L.packLines(all)), { ['ru|' + NOX]: { a: 'Раз' } });
  assert.deepEqual(L.unpackLines('broken'), {});
  assert.deepEqual(L.unpackLines('[1]'), {});
  assert.equal(L.packLines({}), '');
});

test('"Change" on the note, or another note, never loses translated lines', () => {
  const store = new Map(), view = translating(store);
  view.pickNote('');
  assert.deepEqual(L.unpackLines(store.get(LINES))['ru|' + NOX], { 'A|1': 'Раз.', 'B|2': 'Два.' });
  view.pickNote(NOX);
  assert.deepEqual(view.draft.pieces, { 'A|1': 'Раз.', 'B|2': 'Два.' });
  view.goTo(YUGO); // "Report" under another note
  assert.deepEqual(view.draft.pieces, {});
  view.pickNote(NOX);
  assert.deepEqual(view.draft.pieces, { 'A|1': 'Раз.', 'B|2': 'Два.' });
  view.set('language', 'fr', true); // another language has its own lines
  assert.deepEqual(view.draft.pieces, {});
  view.set('language', 'ru', true);
  assert.deepEqual(view.draft.pieces, { 'A|1': 'Раз.', 'B|2': 'Два.' });
});

test('"Start again" keeps the lines of a note for the next time', () => {
  const store = new Map(), view = translating(store);
  view.restart();
  assert.equal(L.unpackDrafts(store.get(KEPT), [NOX]).length, 1); // the report itself waits too
  const next = page(store);
  next.choose('whole'); next.set('language', 'ru', true); next.pickNote(NOX);
  assert.deepEqual(next.draft.pieces, { 'A|1': 'Раз.', 'B|2': 'Два.' });
});

test('a report that waits is not written over before the reader takes it up', () => {
  const store = new Map(); translating(store);
  const waiting = store.get(KEPT);
  assert.equal(L.unpackDrafts(waiting, [NOX])[0].id, 'whole');
  let view = page(store);
  assert.equal(view.waiting[0].note, NOX);
  view.choose('typo'); // only a look at another card
  assert.equal(store.get(KEPT), waiting);
  view = page(store);
  view.goTo(YUGO); // "Report" under another note
  assert.equal(store.get(KEPT), waiting);
  view = page(store);
  view.goTo(NOX); // the website loaded again at the same note
  assert.equal(view.draft.id, 'whole');
  assert.deepEqual(view.waiting, []);
  assert.deepEqual(view.draft.pieces, { 'A|1': 'Раз.', 'B|2': 'Два.' });
  assert.equal(view.step, 2);
});

test('a report about a note of another game is still offered', () => {
  const store = new Map(); translating(store);
  const view = page(store, [YUGO], [NOX, YUGO]); // one game is chosen, and Nox is not in it
  assert.equal(view.waiting[0] && view.waiting[0].note, NOX);
});

test('after one part of a translation is sent, the other parts stay', () => {
  const store = new Map(), view = translating(store);
  view.draft.skip = ['B'];
  view.sent();
  assert.deepEqual(view.draft.pieces, { 'B|2': 'Два.' });
  assert.deepEqual(view.draft.skip, []);
  assert.equal(view.step, 2);
  assert.deepEqual(L.unpackLines(store.get(LINES))['ru|' + NOX], { 'B|2': 'Два.' });
  view.sent(); // the rest
  assert.equal(view.step, 1);
  assert.equal(L.unpackLines(store.get(LINES))['ru|' + NOX], undefined);
  assert.equal(store.get(KEPT), '');
});

test('another fact, or another note, takes the old "what is missing" and "which part" away', () => {
  const view = page(new Map());
  view.choose('hole'); view.pickNote(NOX);
  view.set('fact', { n: '3', what: 'A', why: 'Unknown' }, true); view.set('gap', 'why', true);
  view.set('fact', { n: '5', what: 'B', why: 'Because.' }, true);
  assert.equal(view.draft.gap, '');
  view.choose('wrong'); view.set('part', 'when', true);
  view.pickNote(YUGO);
  assert.equal(view.draft.part, '');
  const text = L.reportText(L.caseOf('wrong'), { note: NOX, part: 'when', gap: 'why', says: 'x' }, 'Nox').full;
  assert.doesNotMatch(text, /Part|Still missing/);
});

test('"Start again" and a step change do not break before the page is drawn', () => {
  const view = page(new Map());
  assert.doesNotThrow(() => view.restart());
  assert.doesNotThrow(() => view.goStep(1));
});

test('a redraw gives the keyboard back to the field it was in', () => {
  const view = page(new Map());
  const calls = [], field = { id: 'lr-f-says', selectionStart: 3, selectionEnd: 3, closest: () => null };
  const again = { focus: () => calls.push('focus'), setSelectionRange: (a, b) => calls.push(`${a}-${b}`) };
  view.main = { ownerDocument: { activeElement: field }, contains: el => el === field, querySelector: sel => sel === '#lr-f-says' ? again : null };
  view.redraw();
  assert.deepEqual(calls, ['focus', '3-3']);
  for (const use of [/this\.cut = piecesOf\([^\n]*\n[^\n]*\n\s*this\.redraw\(\)/, /this\.keep\(\); this\.redraw\(\); \};\n\s*\}\n\s*\}\n\s*if \((?:empty|long)\)/, /this\.asked = false; this\.redraw\(\)/]) assert.match(code, use);
});

/* ---- What the forms on GitHub insist on ---- */

const requiredOf = name => form(name).split(/\n  - type: /).slice(1).filter(block => /required: true/.test(block)).map(block => (block.match(/\n    id: (\S+)/) || [])[1]).filter(Boolean);
const FULL = { note: NOX, weak: 'A wiki', flaw: 'nosource', ask: 'better', fact: { n: '2', what: 'A fact', why: 'Unknown' }, gap: 'why', part: 'when', says: 'Some words', work: 'WAKFU (MMORPG)', where: 'chapter 2', sourceKind: 'official', seen: 'yes',
  language: 'ru', name: 'Нокс', nameFrom: 'dub', line: 'Короткая строка', tool: 'Lore Map', device: 'web-phone', pieces: { 'A|1': 'Раз.' }, cut: [{ key: 'A|1', section: 'A', label: '', text: 'One.' }] };

test('a report that the plugin lets through fills every field its form insists on', () => {
  for (const [lang, own] of [['en', null], ['fr', ['4-francais', '8-traduction']], ['ru', ['5-russian', '9-russian-translation']]]) inLang(lang, () => {
    for (const c of L.CASES) {
      const draft = { id: c.id };
      for (const id of c.fields) if (c.needed.includes(id)) draft[id] = FULL[id];
      if (c.id === 'whole') draft.cut = FULL.cut;
      for (const id of L.missingOf(c, draft)) draft[id] = FULL[id]; // what it still asks for, such as where to check
      assert.deepEqual(L.missingOf(c, draft), [], `${lang} ${c.id}`);
      const url = L.reportUrl(c, draft, 'Nox').url, file = param(url, 'template');
      for (const id of requiredOf(file)) assert.ok(param(url, id), `${lang} ${c.id}: ${file} insists on "${id}"`);
    }
  });
});

test('new lore needs a place to check it, a question does not', () => {
  for (const id of ['hole', 'fact', 'source']) {
    const c = L.caseOf(id), draft = { note: NOX, fact: FULL.fact, gap: 'why', says: 'x' };
    assert.deepEqual(L.missingOf(c, draft), ['sourceKind', 'seen', 'where'], id);
    assert.deepEqual(L.missingOf(c, { ...draft, sourceKind: 'official', seen: 'yes', where: 'page 3' }), [], id);
  }
  assert.deepEqual(L.missingOf(L.caseOf('fact'), { note: NOX, says: 'x', sourceKind: 'official', seen: 'yes', work: 'WAKFU (MMORPG)' }), []); // the work alone is a place
  assert.deepEqual(L.missingOf(L.caseOf('question'), { says: 'x' }), []);
  for (const text of ['New lore needs a place where we can check it. No source yet? Choose the card "{0}" instead.']) assert.ok(L.WORDS[text], text);
});

test('a note without a table of facts can still be reported', () => {
  const hole = L.caseOf('hole'), draft = { note: NOX, says: 'x', sourceKind: 'official', seen: 'yes', where: 'page 3' };
  assert.deepEqual(L.missingOf(hole, draft), ['fact', 'gap']);
  assert.deepEqual(L.missingOf(hole, draft, true), []); // the note has no facts: nothing to choose
  assert.deepEqual(L.missingOf(hole, { ...draft, fact: FULL.fact }), ['gap']);
});

test('a title is never cut through an emoji', () => {
  for (const times of [40, 80]) assert.doesNotThrow(() => L.reportUrl(L.caseOf('question'), { says: 'a' + '🙂'.repeat(times) }), String(times));
  const title = new URL(L.reportUrl(L.caseOf('question'), { says: 'a' + '🙂'.repeat(80) }).url).searchParams.get('title');
  assert.ok(title.endsWith('🙂…'), title);
});

test('the English of a line shows no link to a website', () => {
  assert.equal(L.noWeb('Named in the bestiary ([krosmoz.com](http://web.archive.org/web/2012/http://www.krosmoz.com/x)) and by [[Nox]].'), 'Named in the bestiary (krosmoz.com) and by [[Nox]].');
  assert.equal(L.noWeb('See <https://example.org/a> or https://example.org/b.'), 'See or');
  assert.equal(L.noWeb('[[Nox|He]] made the [Eliacube](<Eliacube.md>).'), '[[Nox|He]] made the [Eliacube](<Eliacube.md>).');
  assert.match(code, /this\.rich\(english, noWeb\(p\.text\)\)/);
});

/* ---- The small points of the review ---- */

test('several reports can wait, and "Start again" only puts the one in work aside', () => {
  assert.deepEqual(L.unpackDrafts('', [NOX]), []);
  assert.deepEqual(L.unpackDrafts(L.packDraft({ id: 'tool', says: 'x' }), []), [{ id: 'tool', says: 'x' }]); // one report, as it was kept before
  assert.equal(L.packDrafts([]), '');
  assert.deepEqual(L.unpackDrafts(L.packDrafts([{ id: 'tool', says: 'x' }, { id: 'typo', note: NOX, says: 'y' }, { id: 'gone', says: 'z' }]), []), [{ id: 'tool', says: 'x' }]); // a note or a case that is gone
  const store = new Map(), view = page(store);
  view.choose('typo'); view.pickNote(NOX); view.set('says', 'A wrong letter');
  view.restart();
  assert.equal(view.step, 1);
  assert.equal(view.waiting.length, 1);
  assert.equal(L.unpackDrafts(store.get(KEPT), [NOX])[0].says, 'A wrong letter');
  view.choose('question'); view.set('says', 'Who built it?');
  view.restart();
  assert.deepEqual(view.waiting.map(d => d.id), ['question', 'typo']);
  const next = page(store);
  assert.deepEqual(next.waiting.map(d => d.id), ['question', 'typo']);
  next.resume(1);
  assert.equal(next.draft.says, 'A wrong letter');
  assert.deepEqual(next.waiting.map(d => d.id), ['question']);
  next.discard(0);
  assert.deepEqual(next.waiting, []);
  assert.deepEqual(L.unpackDrafts(store.get(KEPT), [NOX]).map(d => d.id), ['typo']); // the one in work
  const bare = page(new Map()); bare.choose('typo'); bare.pickNote(NOX); bare.restart();
  assert.deepEqual(bare.waiting, []); // nothing typed: nothing to put aside
  for (const text of ['Throw it away']) assert.ok(L.WORDS[text], text);
});

test('"I know this" on a fact opens the report with the note and the fact chosen', () => {
  const view = page(new Map());
  view.choose('question'); view.set('says', 'Who built it?');
  view.goTo('fact/5/why/' + NOX);
  assert.deepEqual([view.draft.id, view.draft.note, view.draft.fact.n, view.draft.gap, view.step], ['hole', NOX, '5', 'why', 2]);
  assert.deepEqual(view.waiting.map(d => d.id), ['question']); // what was in work waits
  view.goTo('fact/2//' + NOX);
  assert.deepEqual([view.draft.id, view.draft.fact.n, view.draft.gap], ['wrong', '2', '']);
  view.goTo('fact/2//No/Such.md');
  assert.equal(view.draft.note, NOX);
  view.set('says', 'He was older.');
  view.goTo('fact/5/why/' + NOX); // the first one was put aside without words, so this is a new one
  assert.deepEqual(view.waiting.map(d => d.id), ['wrong', 'question']);
  view.goTo('fact/2//' + NOX); // the page was loaded again: what was typed about fact 2 comes back
  assert.equal(view.draft.says, 'He was older.');
  assert.deepEqual(view.waiting.map(d => d.id), ['question']);
  const home = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-home/main.js'), 'utf8');
  assert.match(home, /view\.show\(`fact\/\$\{fact\.n\}\/\$\{gap\}\/\$\{path\}`\)/);
  assert.match(home, /plugin\.reportFact\(fact\.path, fact, gap\)/);
  assert.match(home, /gap \? this\.reportFact\(path, fact, gap\) : window\.open\(factUrl\(name, fact, ''\)/); // a mistake stays one click to the form
});

test('a note that cannot be read is not taken for an empty one', async () => {
  const view = page(new Map()), read = Object.getPrototypeOf(view).readNote;
  view.app.vault.getAbstractFileByPath = file => ({ path: file });
  view.app.vault.cachedRead = () => Promise.reject(new Error('offline'));
  view.redraw = () => {};
  view.choose('whole'); view.set('language', 'ru', true); view.pickNote(NOX);
  const loud = console.error; console.error = () => {};
  try { await read.call(view); } finally { console.error = loud; }
  assert.equal(view.failed, NOX);
  assert.equal(view.cut, null);
  assert.notEqual(view.readFor, NOX);
  view.app.vault.cachedRead = () => Promise.resolve('# Nox\n\n> A clockmaker.\n');
  await read.call(view);
  assert.equal(view.failed, '');
  assert.equal(view.cut.length, 2);
  for (const text of ['This note could not be read. Check the internet connection.', 'Try again']) assert.ok(L.WORDS[text], text);
});

test('lines that will not be sent do not count as a translation', () => {
  const view = translating();
  assert.deepEqual(view.missing(L.caseOf('whole')), []);
  view.draft.pieces = { 'Old|9': 'Старое.' }; // its English has changed since
  assert.deepEqual(view.missing(L.caseOf('whole')), ['pieces']);
  assert.ok(L.WORDS['No line is chosen to send. Tick a section, or go back and translate a line.']);
  assert.match(code, /if \(!long && !empty\)/);
});

test('a cell that holds only a picture is not offered for translation', () => {
  const cut = L.piecesOf('Amara', '# Amara\n\n## Looks\n\n| Game | Look |\n|---|---|\n| Waven | ![Amara in Waven](<Amara (baker) - Waven model.webp>) |\n');
  assert.deepEqual(cut.map(p => p.text), ['Amara', 'Waven']);
});

test('a wrong picture goes in with a link to it', () => {
  const text = L.reportText(L.caseOf('picture'), { note: NOX, picture: 'Nox - model.webp', pictureAt: 'Characters/Nox/Nox - model.webp', says: 'x' }, 'Nox').full;
  assert.ok(text.includes('**Picture:** Nox - model.webp (https://github.com/Toru8P/KrosmozLorePoint/blob/HEAD/Characters/Nox/Nox%20-%20model.webp)'), text);
  assert.ok(L.reportText(L.caseOf('picture'), { note: NOX, picture: 'a.webp', says: 'x' }, 'Nox').full.includes('**Picture:** a.webp\n'));
  assert.doesNotMatch(L.reportText(L.caseOf('typo'), { note: NOX, picture: 'a.webp', pictureAt: 'b/a.webp', says: 'x' }, 'Nox').full, /Picture/);
});

test('what is already reported is searched by the English name of the note', () => {
  assert.match(code, /seenUrl\(baseName\(this\.draft\.note\)\.replace\(/);
});

test('a very long "where" never makes the link too long', () => {
  const link = L.reportUrl(L.caseOf('fact'), { note: NOX, says: 'x', where: 'w'.repeat(9000), sourceKind: 'official', seen: 'yes' }, 'Nox');
  assert.equal(link.pasted, true);
  assert.ok(link.url.length <= L.LIMIT, String(link.url.length));
  assert.equal(param(link.url, 'template'), '2-new-lore.yml');
  assert.match(link.full, /w{9000}/);
});

test('on a phone the links of the last step are as tall as its buttons, and the search link looks like a button', () => {
  const css = fs.readFileSync(path.join(PLUGIN, 'styles.css'), 'utf8');
  assert.match(css, /\.lr-actions > a \{[^}]*min-height: 44px/);
  assert.match(css, /a\.lr-see \{[^}]*border/);
  assert.match(code, /addClass\('lr-see'\)/);
});

test('each field has a name a screen reader can say, and says when it is needed', () => {
  assert.match(code, /setAttr\('aria-required', 'true'\)/);
  assert.match(code, /removeAttribute\('for'\)/);
  assert.match(code, /setAttr\('aria-labelledby', head\.id\)/);
  assert.match(code, /cls: 'lr-lines', attr: \{ tabindex: '0', role: 'region', 'aria-label'/);
});

test('the page says so when the device does not keep what is typed, and keeps the last words when it is closed', () => {
  const view = page({ get: () => undefined, set() {} });
  view.choose('typo'); view.set('says', 'A wrong letter');
  assert.equal(view.unkept, true);
  const kept = page(new Map()); kept.choose('typo'); kept.set('says', 'x');
  assert.equal(kept.unkept, false);
  assert.ok(L.WORDS['This device does not keep what you type here. Copy your text before you leave the page.']);
  assert.match(code, /addEventListener\('pagehide'/);
});

test('a failed copy stays on the screen, and a middle click copies too', () => {
  assert.match(code, /this\.failedCopy = true/);
  assert.match(code, /if \(this\.failedCopy\) own\(false\)/);
  assert.match(code, /open\.onauxclick = ev => \{ if \(ev\.button === 1\) open\.onclick\(\); \}/);
});

/* ---- The report as a file for a chat ---- */

const linkIn = text => (text.match(/\]\(<(https:[^>\s]+)>\)/) || [])[1];

test('the file for a chat holds the report and the link to the filled-in form, in every case and language', () => {
  const draft = { note: NOX, fact: { n: '5', what: 'He was born.' }, says: 'Episode 26 (the last) says "no".', work: 'Wakfu (TV series)', where: 'season 1', name: 'Нокс', language: 'ru', tool: 'Lore Map', device: 'web-pc' };
  for (const lang of ['en', 'fr', 'ru']) inLang(lang, () => {
    for (const c of L.CASES) {
      const file = L.reportFile(c, draft, 'Nox'), link = linkIn(file.text);
      assert.ok(file.text.startsWith('# '), c.id);
      assert.ok(file.text.includes(L.tr(c.name)), c.id);
      assert.doesNotMatch(link, /[()]/, c.id); // a bracket would end the link too early
      const own = new URL(L.reportUrl(c, draft, 'Nox').url);
      assert.deepEqual([...new URL(link).searchParams], [...own.searchParams], `${lang} ${c.id}`);
      for (const line of L.reportText(c, draft, 'Nox').full.split('\n')) assert.ok(file.text.includes(line), `${lang} ${c.id}: ${line}`);
    }
  });
});

test('the lines of the file do not run together', () => {
  const text = L.reportFile(L.caseOf('wrong'), { note: NOX, fact: { n: '5', what: 'He was born.' }, says: 'One.\nTwo.' }, 'Nox').text;
  assert.match(text, /\*\*Note:\*\* Nox {2}\n\*\*Fact 5:/);
  assert.match(text, /One\. {2}\nTwo\.\n/);
});

test('a report too long for a link says how to pass it on', () => {
  const draft = { note: NOX, says: 'word '.repeat(3000) }, file = L.reportFile(L.caseOf('typo'), draft, 'Nox');
  assert.ok(linkIn(file.text).length <= L.LIMIT * 1.1);
  assert.match(file.text, /too long for the link/);
  assert.ok(file.text.includes(draft.says.trim()));
  assert.doesNotMatch(L.reportFile(L.caseOf('typo'), { note: NOX, says: 'short' }, 'Nox').text, /too long/);
});

test('the name of the file is one that every device takes', () => {
  const name = says => L.reportFile(L.caseOf('question'), { says }).name;
  assert.equal(L.reportFile(L.caseOf('typo'), { note: NOX, says: 'x' }, 'Nox').name, 'KrosmozLorePoint - Nox.md');
  assert.equal(name('Who: he/she? "A" <b> | #1 [x]'), 'KrosmozLorePoint - Who he she A b 1 x.md');
  assert.ok(name('long word '.repeat(40)).length <= 100);
  assert.equal(name('???'), 'KrosmozLorePoint - An open question.md');
});

/** The last step with a device of our making. `share`: what its share window does, or nothing when it has none. */
async function sendIn({ share, coarse = true, agent = 'iPhone', app = false, copy = true } = {}) {
  const view = page(new Map()), did = [];
  view.choose('question'); view.set('says', 'Who built it?'); view.step = 3;
  view.redraw = () => did.push('drawn');
  view.saveFile = file => did.push(`saved ${file.name}`);
  view.onApp = () => app;
  global.File = global.File || class { constructor(parts, name, more) { Object.assign(this, { name, ...more }); } };
  global.window.matchMedia = () => ({ matches: coarse });
  global.window.navigator = { userAgent: agent, clipboard: { writeText: async () => { if (!copy) throw new Error('no'); did.push('copied'); } },
    ...share && { canShare: () => true, share: async what => { did.push(`shared ${what.files[0].name}`); await share(); } } };
  await view.sendFile(L.reportFile(L.caseOf('question'), view.draft));
  return { view, did };
}
const failing = name => () => { throw Object.assign(new Error(name), { name }); };

test('a phone opens its share window, Android with a name it takes, and a computer saves the file', async () => {
  assert.deepEqual((await sendIn({ share() {} })).did, ['shared KrosmozLorePoint - Who built it.md', 'drawn']);
  assert.deepEqual((await sendIn({ share() {}, agent: 'Linux; Android 15' })).did, ['shared KrosmozLorePoint - Who built it.txt', 'drawn']);
  const pc = await sendIn({ share() {}, coarse: false });
  assert.deepEqual(pc.did, ['saved KrosmozLorePoint - Who built it.md', 'drawn']);
  assert.equal(pc.view.asked, 'new');
  assert.match(pc.view.told, /file is saved/);
});

test('a share window that was closed changes nothing, and one that fails gives the file instead', async () => {
  const closed = await sendIn({ share: failing('AbortError') });
  assert.equal(closed.view.asked, false);
  assert.equal(closed.view.draft.says, 'Who built it?');
  assert.ok(!closed.did.some(d => d.startsWith('saved')));
  assert.ok((await sendIn({ share: failing('NotAllowedError') })).did.includes('saved KrosmozLorePoint - Who built it.md'));
});

test('the Obsidian app on a phone cannot save a file, so the text is copied, and it says when that fails too', async () => {
  const app = await sendIn({ app: true });
  assert.deepEqual(app.did, ['copied', 'drawn']);
  assert.match(app.view.told, /text is copied/);
  const none = await sendIn({ app: true, copy: false });
  assert.equal(none.view.failedCopy, true);
  assert.equal(none.view.asked, false);
});

/* ---- A weak source ---- */

test('a weak source is reported with what is wrong, an example and what to do', () => {
  const c = L.caseOf('weak'), draft = { weak: 'Some wiki', note: NOX, fact: { n: '5', what: 'He was born.' }, flaw: 'nosource', ask: 'drop', says: 'The page gives no episode.', better: 'Episode 26' };
  assert.deepEqual(L.missingOf(c, {}), ['weak', 'flaw', 'says', 'ask']);
  assert.deepEqual(L.missingOf(c, { ...draft, note: '', fact: null, ask: 'stop', better: '' }), []); // about the source everywhere
  const text = L.reportText(c, draft, 'Nox'), url = L.reportUrl(c, draft, 'Nox').url;
  assert.equal(text.title, 'Weak source: Some wiki (Nox, fact 5)');
  for (const part of ['**Source:** Some wiki', '**What is wrong with it:** It gives no source of its own', '**What we should do:** Remove it from this fact', '**Example:** The page gives no episode.', '**A better source:** Episode 26']) assert.ok(text.full.includes(part), part);
  assert.equal(param(url, 'source'), 'Episode 26');
  assert.equal(L.reportText(c, { weak: 'Some wiki', flaw: 'ai', ask: 'stop', says: 'x' }).title, 'Weak source: Some wiki');
  assert.match(inLang('fr', () => L.reportText(c, draft, 'Nox').title), /^\[FR\] .*Some wiki \(Nox, fait 5\)$/);
  assert.equal(L.reportFile(c, draft, 'Nox').name, 'KrosmozLorePoint - Weak source Some wiki (Nox, fact 5).md');
});

test('everything from a source can be asked to go, without naming a note', () => {
  const c = L.caseOf('weak'), draft = { weak: 'Some wiki', flaw: 'trust', ask: 'purge', says: 'Three pages contradict the series.' };
  assert.deepEqual(L.missingOf(c, draft), []);
  const text = L.reportText(c, draft);
  assert.equal(text.title, 'Weak source: Some wiki');
  assert.ok(text.full.includes('**What is wrong with it:** It is not believable\n**What we should do:** Remove everything that comes from it'), text.full);
});

test('"Remove it from this fact" goes away with the fact', () => {
  const view = page(new Map());
  const fill = () => { view.pickNote(NOX); view.set('fact', { n: '5', what: 'x' }, true); view.set('ask', 'drop'); };
  view.choose('weak');
  fill(); view.set('fact', { n: '6', what: 'y' }, true); assert.equal(view.draft.ask, 'drop'); // another fact is still a fact
  view.set('fact', null, true); assert.equal(view.draft.ask, '');
  fill(); view.pickNote(YUGO); assert.equal(view.draft.ask, '');
  view.set('ask', 'stop'); view.pickNote(NOX); assert.equal(view.draft.ask, 'stop');
});

test('a quote mark in a name does not break the search for reports', () => {
  assert.equal(param(L.seenUrl('The "best" wiki'), 'q'), 'is:issue is:open "The best wiki"');
});
