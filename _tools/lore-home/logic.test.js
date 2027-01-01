// Tests of the Lore Home plugin (.obsidian/plugins/lore-home). Run: node --test _tools/lore-home/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin: class {}, ItemView: class {}, Modal: class {}, PluginSettingTab: class {}, Setting: class {}, Notice: class {}, debounce: f => f, setIcon() {} };
  return load.call(this, id, ...rest);
};
const VAULT = path.join(__dirname, '..', '..');
const PLUGIN = path.join(VAULT, '.obsidian/plugins/lore-home');
const { logic: L } = require(path.join(PLUGIN, 'main.js'));
const read = file => fs.readFileSync(path.join(VAULT, file), 'utf8');

test('the buttons keep their order in every language', () => {
  const sorted = ids => ids.filter(id => L.placeOf(id) !== null).sort((a, b) => L.placeOf(a) - L.placeOf(b)).map(id => id.split(':')[0]);
  const want = ['lore-home', 'lore-timeline', 'lore-map', 'lore-mysteries', 'lore-calendar', 'lore-connections', 'lore-quests', 'lore-sources', 'dataview', 'command-palette'];
  assert.deepEqual(sorted(['bases:База', 'command-palette:Палитра', ...want.slice(0, 9).reverse().map(x => x + ':Любое'), 'canvas:Create new canvas']), want);
});

test('the guide and the mini-games have their own buttons, and the guide leads to every plugin', () => {
  assert.ok(L.placeOf('lore-home') < L.ownPlace('guide') && L.ownPlace('guide') < L.ownPlace('start') && L.ownPlace('start') < L.placeOf(L.LORE[0][0]));
  const pages = L.LORE.filter(p => p[0] !== 'lore-report'); // Lore Report stands apart, after everything else
  assert.ok(L.ownPlace('games') > L.placeOf(pages.at(-1)[0]) && L.ownPlace('games') < L.placeOf('dataview'));
  assert.deepEqual(['', 'facts', 'guide', 'start', 'games', 'who', 'guess', 'choose'].map(L.ownOf), ['', '', 'guide', 'start', 'games', 'games', 'games', 'games']);
  for (const [play] of L.OWN) assert.ok(Number.isInteger(L.ownPlace(play)), play); // the style "order" takes whole numbers only
  assert.deepEqual(L.WISHES.map(w => w[0]).sort(), [...L.LORE.map(p => p[0]), 'search', 'start', 'games'].sort());
  for (const text of [...L.OWN.flatMap(o => o.slice(2)), ...L.WISHES.flatMap(w => w.slice(1, 3)), ...L.KNOW.flatMap(k => k.slice(1)), ...L.TRUST.flat()]) assert.ok(L.WORDS[text], text);
  for (const page of ['index', 'fr', 'ru']) for (const [, , , at] of L.WISHES) if (at) assert.ok(read(`docs/${page}.html`).includes(`id="${at}"`), page + ' ' + at);
});

test('where to start: every work has its note, its words and a place', () => {
  const notes = new Set(fs.readdirSync(path.join(VAULT, 'Sources'), { recursive: true }).map(f => path.basename(String(f), '.md')));
  for (const w of L.WORKS) { assert.ok(notes.has(w.note), w.note); for (const text of [w.title, w.short, w.facts]) assert.ok(L.WORDS[text], text); }
  for (const text of [...L.WORK_LINKS.map(l => l[2]), ...Object.values(L.STORIES).flatMap(s => s.slice(0, 2)), ...Object.values(L.STOPS).flatMap(s => [s[0], s[1], s[3]]), ...L.START_VIEWS.map(v => v[1])]) assert.ok(L.WORDS[text], text);
  for (const [a, b] of L.WORK_LINKS) assert.ok(L.WORKS.some(w => w.id === a) && L.WORKS.some(w => w.id === b), `${a} ${b}`);
  assert.equal(L.WORKS.find(w => w.id === 'ova').n, 12); // the hints name these two numbers
  assert.equal(L.WORKS.find(w => w.id === 'wave').n, 17);
  assert.deepEqual(['', 'zzz', 'sky', 'one:ova', 'one:stop-ova', 'one:zzz', 'ask:d.see', 'ask:x'].map(L.startSpot), [['trail', ''], ['trail', ''], ['sky', ''], ['one', 'ova'], ['one', 'stop-ova'], ['one', 's1'], ['ask', 'd.see'], ['ask', 'w.all']]);
});

test('where to start: the own list puts Dofus where it helps, and nothing comes twice', () => {
  for (const answers of ['w.all', 'w.see', 'd.all', 'd.see']) {
    const ids = L.myList(answers).map(l => l.work.id);
    assert.equal(new Set(ids).size, ids.length, answers);
    assert.ok(ids.indexOf('kerubim') >= 0 && ids.indexOf('kerubim') < ids.indexOf('ova'), answers);
    if (answers.endsWith('all')) assert.ok(ids.indexOf('welsh') < ids.indexOf('wave'), answers); else assert.ok(L.myList(answers).every(l => l.work.kind === 'w'), answers);
  }
  assert.equal(L.startText('trail', '').split('\n').filter(l => /^(\d+\.|-) /.test(l)).length, L.WORKS.length);
  assert.ok(L.startText('sky', '').includes('Watch The Treasures of Kerubim before number 12.'));
});

test('where to start: the shared picture is the map, with every work of the view on it', () => {
  for (const [view, at, wanted] of [['trail', '', 24], ['sky', '', 24], ['metro', '', 24], ['one', 'ova', 1], ['one', 'stop-wave', 1], ['ask', 'd.see', 14]]) {
    const said = [], canvas = { getContext: () => new Proxy({ measureText: text => ({ width: text.length * 11 }), fillText: (text, x, y) => { assert.ok(x >= 0 && x <= 1200 && y > 0 && y < canvas.height, `${view}: ${text}`); said.push(text); } }, { get: (all, key) => all[key] || (() => {}), set: () => true }) };
    L.drawStartMap(canvas, view, at, name => name);
    assert.ok(canvas.height >= 630 && canvas.height < 2600, `${view} ${canvas.height}`);
    const numbers = said.filter(text => /^(\d+|•)$/.test(text)).length;
    assert.ok(numbers >= wanted, `${view} ${numbers}`);
    assert.ok(said.includes('KrosmozLorePoint'));
  }
});

test('both settings start switched on and remember a no', () => {
  assert.deepEqual(L.readSettings({}), { open: true, tidy: true, side: true, tree: true });
  assert.deepEqual(L.readSettings({ loadLocalStorage: () => ({ open: false }) }), { open: false, tidy: true, side: true, tree: true });
});

test('the search forgives order, accents, languages and small slips', () => {
  const note = (name, type, fm = {}) => ({ path: name, name, fm: { type, ...fm } });
  const notes = L.toFind([note('Dofus of Yugo', 'object'), note('Yugo', 'character', { name_ru: 'Юго' }), note('Count Harebourg', 'character', { name_fr: 'Comte Harebourg' }), note('Ogrest', 'character', { name_ru: 'Огрест' }),
    note('Xelor (god)', 'character', { name_fr: 'Xélor', aliases: ['Lord of Time'] }), note('Ogre site', 'source', { medium: 'website' }), note('Rules', 'doc'), note('Yugo talks', 'transcription')], { a: { Yugo: 3 } });
  const names = typed => L.search(notes, typed).map(h => h.item.name);
  assert.deepEqual(names('yugo'), ['Yugo', 'Yugo talks', 'Dofus of Yugo']);
  assert.deepEqual(names('Юго'), ['Yugo']);
  assert.deepEqual(names('harebourg count'), ['Count Harebourg']);
  assert.deepEqual(names('XELOR'), ['Xelor (god)']);
  assert.deepEqual(names('ogrets'), ['Ogrest']);
  assert.deepEqual(names('огерст'), ['Ogrest']);
  assert.deepEqual(names('harbourg'), ['Count Harebourg']);
  assert.equal(L.search(notes, 'ogrets')[0].loose, true);
  assert.equal(L.search(notes, 'lord of')[0].as, 'Lord of Time');
  for (const none of ['', '  ', '.*', 'zzzz', 'rules', 'ogre site', 'yg']) assert.deepEqual(names(none), [], none);
});

test('the search window does not take over a name that belongs to Obsidian', () => {
  const code = read('.obsidian/plugins/lore-home/main.js');
  const box = code.slice(code.indexOf('class SearchBox'), code.indexOf('class LoreHome'));
  for (const taken of ['open', 'close', 'setTitle', 'setContent', 'scope']) assert.ok(!new RegExp(`^  (async )?${taken}\\(`, 'm').test(box), taken);
});

test('the card beside a note shows only what is known', () => {
  const facts = L.factsOf('Yugo', { type: 'character', name_en: 'Yugo', name_fr: 'Yugo', name_ru: 'Юго', aliases: ['King', 'yugo'], era: 'Unknown', status: 'alive', in_wakfu: 'met', in_dofus: 'not checked' });
  assert.deepEqual(facts, [['Russian name', 'Юго'], ['Also called', 'King'], ['State', 'Alive'], ['In WAKFU', 'You can meet them'], ['In DOFUS', 'Not checked']]);
});

test('a name with variants: all are shown, the joking ones are marked', () => {
  const fm = { type: 'character', name_en: 'Goultard', name_fr: 'Goultard', name_ru: 'Гултард / Голтард / Барабек', name_ru_from: 'game / dub / mail.ru' };
  assert.deepEqual(L.factsOf('Goultard', fm), [['Russian name', 'Гултард / Голтард / Барабек (Mail.ru)']]);
  L.speak('ru');
  assert.ok(L.factsOf('Goultard', fm).some(f => f[1] === 'Голтард, Барабек (Mail.ru)'));
  L.speak('en');
});

test('a picture is shown only with its credit', () => {
  assert.equal(L.pictureOf('![A](a.png)\nno credit'), null);
  assert.deepEqual(L.pictureOf("![A](<A b.png>)\n*Pictures: WAKFU 1.80, © Ankama. Not under the licence.*"), { file: 'A b.png', credit: 'WAKFU 1.80, © Ankama' });
});

test('the picture follows the chosen game, else the first one stays', () => {
  const text = '![A](<A - WAKFU model.webp>)\n*Picture: WAKFU 1.80, © Ankama.*\n![A](<A - Waven model.webp>)\n*Picture: Waven, © Ankama.*';
  assert.deepEqual(L.pictureOf(text, 'Waven'), { file: 'A - Waven model.webp', credit: 'Waven, © Ankama' });
  assert.equal(L.pictureOf(text, 'DOFUS').file, 'A - WAKFU model.webp');
  assert.equal(L.pictureOf(text).file, 'A - WAKFU model.webp');
  const cra = read('Characters/Cra (god)/Cra (god).md');
  assert.deepEqual(['', 'Waven', 'DOFUS'].map(g => L.pictureOf(cra, g).file), ['Cra (god) - KROSMAGA.webp', 'Cra (god) - Waven singing head model.webp', 'Cra (god) - DOFUS painting.webp']);
});

test('notes that speak of a note: sites stay out, the closest come first', () => {
  const n = (path, type, medium) => ({ path, name: path, type, fm: { type, medium }, names: [path] });
  const got = L.speakersOf('me', [n('me', 'character'), n('a', 'event'), n('b', 'event'), n('c', 'source', 'website'), n('d', 'place')], { a: { me: 1 }, b: { me: 3 }, c: { me: 1 } });
  assert.deepEqual(got.map(g => [g.type, g.notes.map(x => x.path)]), [['event', ['b', 'a']]]);
});

test('the newest update is the first entry of Updates.md', () => {
  L.speak('en');
  assert.deepEqual(L.newest('# U\nx\n\n## 3 May 2026\n\n- **Lore:** 40 [[Quests|quests]].\n- plain\n\n## 1 May 2026\n- old'), { when: '3 May 2026', lines: [['Lore:', '40 quests.'], ['', 'plain']] });
  assert.equal(L.newest('nothing'), null);
  const all = read('Updates.md').split(/^## +/m).slice(1).map(p => Date.parse(p.split('\n')[0] + ' UTC'));
  assert.ok(all.length && all.every((d, i) => d && (!i || d < all[i - 1])), 'each entry starts with a day, the newest first');
  for (const part of read('Updates.md').split(/^## +/m).slice(1)) assert.ok(part.split('\n').filter(l => l.startsWith('- ')).length <= 6, 'short entries');
});

test('the file list: every folder and list has its group, own files come first, scripts stay out', () => {
  const top = fs.readdirSync(VAULT, { withFileTypes: true }).filter(e => !e.name.startsWith('.') && (e.isDirectory() || e.name.endsWith('.md'))).map(e => e.name);
  const got = L.shelve([...top, 'My ideas.md', 'Zoo']);
  assert.deepEqual(got.slice(0, 3).map(x => [x.name, x.head]), [['My ideas.md', 'Added by you'], ['Zoo', ''], ['Characters', 'The world']]);
  assert.equal(got.length, top.length + 2 - 2); // without _tools and docs
  assert.equal(new Set(got.map(x => x.name)).size, got.length);
  assert.deepEqual(L.shelve(['Quests']).map(x => x.head), ['From the games and series']);
});

test('all eight plugins have the same rows of buttons', () => {
  const block = (id, pre) => read(`.obsidian/plugins/${id}/styles.css`).split('/* >>> One height')[1].replaceAll(id, 'NAME').replaceAll(pre + '-', 'P-');
  const pres = { 'lore-timeline': 'lt', 'lore-map': 'lp', 'lore-mysteries': 'lm', 'lore-calendar': 'lc', 'lore-connections': 'lk', 'lore-quests': 'lq', 'lore-sources': 'ls' };
  const own = block('lore-home', 'lh');
  for (const id in pres) assert.equal(block(id, pres[id]), own, id);
});

test('all eight plugins search by the same lines', () => {
  const block = id => { const code = read(`.obsidian/plugins/${id}/main.js`); return code.slice(code.indexOf('/* >>> The search of'), code.indexOf('/* <<< */')); };
  const own = block('lore-home');
  assert.ok(own.length > 2000);
  for (const [id] of L.LORE) assert.equal(block(id), own, id);
});

test('the cards and links lead to things that exist', () => {
  const listed = JSON.parse(read('.obsidian/community-plugins.json'));
  assert.deepEqual(listed, [...L.LORE.map(p => p[0]), 'lore-home']);
  for (const id of listed) assert.ok(fs.existsSync(path.join(VAULT, '.obsidian/plugins', id, 'main.js')), id);
  for (const [name] of [...L.LISTS, ...L.HELP]) assert.ok(['', 'Research help'].some(d => fs.existsSync(path.join(VAULT, d, name + '.md'))), name);
  for (const p of L.LORE) for (const text of p.slice(2, 4)) assert.ok(L.WORDS[text], text);
  for (const s of L.SUBJECTS) assert.ok(L.WORDS[s[1]], s[1]);
});

test('it never writes a note and never goes online', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  for (const word of ['fetch(', 'requestUrl', 'XMLHttpRequest', 'vault.modify', 'vault.create', 'vault.delete', 'processFrontMatter', 'innerHTML', 'require(\'fs\')']) assert.ok(!code.includes(word), word);
});

test('a button is only there when it leads somewhere', () => {
  const note = (path, type, more = {}) => ({ path, fm: { type, ...more } });
  const notes = [note('Yugo', 'character'), note('Bill', 'character'), note('Birth', 'event', { sort_year: 0, who: ['[[Yugo|the king]]', '[[Yugo]]'], where: '[[Emrub]]', precision: 'exact', when: '3 Flovor, year 0 (or 5 Flovor)' }),
    note('Undated', 'event', { who: '[[Bill]]' }), note('Emrub', 'place'), note('Duel', 'conflict', { ruling: 'open', about: '[[Yugo]]' }), note('Solved', 'conflict', { ruling: 'explained', about: '[[Bill]]' }),
    note('Quest', 'quest'), note('Game', 'source', { medium: 'game' }), note('Site', 'source', { medium: 'website' }), note('Timeline', 'generated'), note('Change', 'version-change'), note('Chart', 'map', { place: '[[Emrub]]' })];
  const at = L.buildPlaces(notes, { Quest: { Yugo: 2, Game: 1 } }, name => notes.some(n => n.path === name) ? name : '');
  const ids = path => at(path).map(([id, n]) => id.slice(5) + (n || ''));
  assert.deepEqual(ids('Yugo'), ['timeline1', 'mysteries1', 'connections', 'quests1']);
  assert.deepEqual(ids('Bill'), ['connections']);
  assert.deepEqual(ids('Birth'), ['timeline', 'calendar', 'connections']);
  assert.deepEqual(ids('Undated'), ['connections']);
  assert.deepEqual(ids('Change'), ['timeline', 'connections']);
  assert.deepEqual(ids('Duel'), ['mysteries', 'connections']);
  assert.deepEqual(ids('Solved'), ['connections']);
  assert.deepEqual(ids('Quest'), ['connections', 'quests']);
  assert.deepEqual(ids('Game'), ['timeline', 'connections', 'sources']);
  assert.deepEqual(ids('Site'), ['connections']); // what comes from websites is not shown
  assert.deepEqual(ids('Timeline'), []);
  assert.deepEqual(ids('Chart'), ['map', 'connections']);
  assert.deepEqual(ids('Emrub'), ['timeline1', 'map', 'connections']);
  assert.deepEqual(ids('nothing'), []);
});

test('bookmarks survive a broken file, and git leaves them out', () => {
  assert.deepEqual(L.readMarks(null), []);
  assert.deepEqual(L.readMarks({ bookmarks: 'no' }), []);
  assert.deepEqual(L.readMarks({ bookmarks: [{ path: 'Characters/Yugo.md' }, { path: 'Characters/Yugo.md', name: 'double' }, null, { name: 'no path' }] }), [{ path: 'Characters/Yugo.md', name: 'Yugo' }]);
  const ignored = read('.gitignore').split(/\r?\n/);
  for (const file of ['.obsidian/plugins/lore-home/data.json', '.obsidian/bookmarks.json']) assert.ok(ignored.includes(file), file);
});

test('every lore plugin can be sent to a place and asks for the row', () => {
  for (const [id] of L.LORE) {
    const code = read(`.obsidian/plugins/${id}/main.js`);
    assert.ok(/^  show\(/m.test(code), id + ' has no show()');
    assert.ok(code.includes("trigger('lore-places'") && /this\.seeIn\(/.test(code), id + ' draws no row');
    assert.ok(L.WORDS[L.SHORT[id]], id);
  }
});

test('light and dark is one press away in every lore plugin, at the same place', () => {
  for (const [id] of L.LORE) {
    const code = read(`.obsidian/plugins/${id}/main.js`);
    assert.match(code, /themeButton\(end, app, cls \+ '-theme'\);\s+langButtons\(end/, id);
    assert.ok(code.includes("'theme:toggle-light-dark'"), id);
    assert.ok(/^  startTour\(/m.test(code), id); // the button at the top of the window calls it
  }
});

test('a running tour can be stopped in every plugin, and Lore Home hears of it', () => {
  for (const id of ['lore-home', ...L.LORE.map(p => p[0])]) {
    const code = read(`.obsidian/plugins/${id}/main.js`);
    assert.ok(/tr\('Stop the tour'\) \}\)\.onclick = \(\) => this\.endTour\(\)/.test(code), id);
    assert.ok(code.split("trigger('lore-tour')").length > 2, id + ' does not say when a tour starts and ends');
  }
});

test('a note belongs to the games its properties, works, pictures or age name', () => {
  const notes = {
    'Quests/A.md': { type: 'quest', work: '[[WAKFU (MMORPG)]]', era: 'Age of the Dofus' },
    'Characters/Met.md': { type: 'character', in_wakfu: 'met', in_dofus: 'not checked', era: 'Age of the Dofus' },
    'Characters/Linked.md': { type: 'character', in_wakfu: 'not checked', in_dofus: 'not checked', era: 'Era of Wakfu' },
    'Characters/Age.md': { type: 'character', era: 'Era of Wakfu' },
    'Events/Start.md': { type: 'event', era: 'Creation', sort_year: -9999 },
    'Events/Late.md': { type: 'event', era: 'Era of Wakfu', sort_year: 1000 },
    'Sources/Dofus 2.md': { type: 'source' }, 'Sources/Krosmaster.md': { type: 'source' }, 'Sources/Ogrest the Legend.md': { type: 'source' },
    'Peoples/Seen.md': { type: 'people' }, 'Peoples/Told.md': { type: 'people' }, 'Peoples/Nothing.md': { type: 'people' },
    'Conflicts/C.md': { type: 'conflict', about: ['[[Met]]'] },
  };
  const file = p => notes[p] && { path: p, basename: p.split('/').pop().slice(0, -3) };
  const app = { vault: { getFileByPath: file }, metadataCache: {
    resolvedLinks: { 'Characters/Linked.md': { 'Sources/Dofus 2.md': 1 }, 'Quests/A.md': { 'Peoples/Told.md': 1 } },
    getFileCache: f => ({ frontmatter: notes[f.path], embeds: f.path === 'Peoples/Seen.md' ? [{ link: 'Seen - WAKFU model.webp' }] : [] }),
    getFirstLinkpathDest: name => file(Object.keys(notes).find(p => p.endsWith(`/${name}.md`))),
  } };
  const games = p => L.gamesOf(app, file(p));
  assert.deepEqual(games('Quests/A.md'), ['WAKFU']);
  assert.deepEqual(games('Characters/Met.md'), ['WAKFU']);
  assert.deepEqual(games('Characters/Linked.md'), ['DOFUS']);
  assert.deepEqual(games('Characters/Age.md'), ['WAKFU']);
  assert.deepEqual(games('Events/Start.md'), L.GAMES); // the beginning belongs to all
  assert.deepEqual(games('Events/Late.md').sort(), ['WAKFU', 'Waven']);
  assert.deepEqual(games('Sources/Krosmaster.md'), []);
  assert.deepEqual(games('Sources/Ogrest the Legend.md'), ['WAKFU']);
  assert.deepEqual(games('Peoples/Seen.md'), ['WAKFU']);
  assert.deepEqual(games('Peoples/Told.md'), ['WAKFU']);
  assert.deepEqual(games('Peoples/Nothing.md'), []);
  assert.deepEqual(games('Conflicts/C.md'), ['WAKFU']);
});

test('every plugin listens to the picked game, and every page of a game has its words', () => {
  for (const [id] of L.LORE) {
    const code = read(`.obsidian/plugins/${id}/main.js`);
    assert.ok(code.includes("on('lore-game'") && /ofGame\(this\.app/.test(code), id);
  }
  for (const game of L.GAMES) {
    assert.ok(L.WORDS[L.WORLDS[game].what], game);
    assert.ok(read('.obsidian/plugins/lore-home/styles.css').includes('lore-game-' + game.toLowerCase()), game);
  }
});

test('Who am I? gives fair clues without the name', () => {
  const note = (name, fm = {}) => ({ path: `Characters/${name}.md`, name, fm: { type: 'character', kind: 'mortal', summary: 'Alchemist who made Ogrest', ...fm } });
  const otomai = note('Otomai', { name_fr: 'Otomaï', era: 'Era of Wakfu' });
  assert.equal(L.hideName("Otomai's Disciples follow Otomaï on Otomai Island", otomai), "…'s Disciples follow … on … Island");
  assert.equal(L.hideName('Patron of Eniripsas', note('Eniripsa (god)')), 'Patron of …');
  assert.equal(L.hideName('Gods; patron of Cras', note('Cra (god)')), 'Gods; patron of …');
  assert.equal(L.hideName('The king of Bonta', note('King Agon')), 'The king of Bonta'); // a title is no name
  const text = '\n## Profile\n\n| | |\n|---|---|\n| Kind | Mortal |\n| People or class | [[Fecas\\|Feca]] |\n| Home | Otomai Island; [[Incarnam]] |\n| Died | Alive |\n| Born | Unknown |\n\n## Story\n| Powers | none of this |';
  const clues = L.cluesOf(otomai, text);
  assert.deepEqual(clues, [['Kind', 'Mortal'], ['Era', 'Era of Wakfu'], ['People or class', 'Feca'], ['Where they live', '… Island; Incarnam'], ['In short', 'Alchemist who made Ogrest']]);
  assert.deepEqual(L.cluesOf(otomai, '\n## Profile\n| Kind | Mortal |'), []); // too little to guess
  const others = L.othersFor(otomai, clues, [otomai, note('Ogrest'), note('Yugo', { kind: 'god' }), note('Alibert'), note('Ruel'), note('Amalia')]);
  assert.deepEqual(others.map(o => o.name).sort(), ['Alibert', 'Amalia', 'Ruel', 'Yugo']); // not itself, not one the clues name
  assert.equal(others[3].name, 'Yugo'); // the same kind first
  assert.ok(L.reach(0, 400) < L.reach(5, 400) && L.reach(5, 400) < L.reach(9, 400) && L.reach(0, 30) === 30);
});

test('Who am I? never starts with clues that fit every name', () => {
  // The owner found this one: four gods, and "God" and "Creation" were all there was to see.
  const god = (name, home) => ({ note: { path: name, name, fm: {} }, clues: [['Kind', 'God'], ['Era', 'Creation'], ['Where they live', home], ['Groups', 'The Twelve'], ['In short', 'x']] });
  const all = [god('Pandawa', 'Ingloriom, Pandalia'), god('Xelor', 'Ingloriom, Xelorium'), god('Enutrof', 'Ingloriom, Enutrosor')];
  const { clues, others } = L.fairQuestion(god('Iop', 'Ingloriom, Iopabagar').clues, all);
  assert.equal(others.length, 3);
  assert.deepEqual(clues, [['Where they live', 'Ingloriom, Iopabagar'], ['In short', 'x']]);
  assert.equal(L.fairQuestion(god('Iop', 'Ingloriom').clues, all), null); // nothing tells them apart, so nobody is asked
  assert.equal(L.tellsApart(['Powers', 'Fire'], [['Kind', 'God']]), false); // we do not know the powers of the other one
});

test('Choose one: the winner stays, the loser never comes back in the round', () => {
  const paths = Array.from({ length: 50 }, (_, i) => 'c' + i);
  let round = L.newRound(paths, 'WAKFU');
  assert.equal(round.pair.length + round.left.length, 30);
  const out = new Set(), first = round.pair[0];
  let turns = 0;
  while (round.pair.length === 2) {
    const mine = turns < 5 ? first : round.pair[1 - round.pair.indexOf(round.champion)]; // five times the same one, then always the new one
    const loser = round.pair.find(p => p !== mine), at = round.pair.indexOf(mine);
    round = L.choose(round, mine);
    out.add(loser);
    assert.ok(round.pair.length < 2 || round.pair.indexOf(mine) === at, 'the winner keeps its place');
    assert.ok([...round.pair, ...round.left].every(p => !out.has(p)), 'a loser came back');
    assert.equal(round.streak, ++turns <= 5 ? turns : 1);
  }
  assert.equal(turns, 29);
  assert.equal(round.past.length, 29); // every choice is remembered, the newest first
  assert.equal(round.past[0].won, round.champion);
  assert.deepEqual(new Set(round.past.map(p => p.lost)), out);
  assert.deepEqual(round.top, { path: first, streak: 5 });
  assert.deepEqual(round.pair, [round.champion]);
  assert.ok(L.sameRound(round, 'WAKFU', new Set(paths)));
  assert.equal(L.sameRound(round, '', new Set(paths)), null);
  assert.equal(L.sameRound(round, 'WAKFU', new Set(['x'])), null);
  assert.equal(L.sameRound({ pair: 'broken' }, '', new Set()), null);
});

test('a shared link names the note or the spot in a plugin', () => {
  assert.equal(L.spotOf({ view: 'markdown', key: 'Yugo', path: 'Characters/Yugo.md' }), 'note/Characters/Yugo.md');
  assert.equal(L.spotOf({ view: 'lore-home', key: 'x', path: 'Characters/Yugo.md' }), 'note/Characters/Yugo.md');
  assert.equal(L.spotOf({ view: 'lore-calendar', key: '31/12' }), 'calendar/31/12');
  assert.equal(L.spotOf({ view: 'lore-calendar' }), '');
});

test('the font for readers with dyslexia comes with its license, for Obsidian and for the website', () => {
  for (const folder of ['.obsidian/plugins/lore-home/fonts', 'docs/explore/fonts']) {
    assert.match(read(folder + '/OFL.txt'), /Reserved Font Name OpenDyslexic[\s\S]*SIL Open Font License, Version 1\.1/);
    assert.match(read(folder + '/OFL-Andika.txt'), /Reserved Font Names "Andika"[\s\S]*SIL Open Font License, Version 1\.1/);
    for (const one of ['OpenDyslexic-Regular', 'OpenDyslexic-Bold', 'andika-cyrillic-400-normal', 'andika-cyrillic-700-normal']) assert.equal(fs.readFileSync(path.join(VAULT, folder, `${one}.woff2`)).toString('latin1', 0, 4), 'wOF2');
  }
  for (const [id] of L.LORE) assert.ok(read(`.obsidian/plugins/${id}/main.js`).includes("trigger('lore-pick-font')"), id);
});

test('every text of the screen has French and Russian', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  for (const [, key] of code.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) assert.ok(L.WORDS[key.replace(/\\'/g, "'")], key);
  for (const key in L.WORDS) assert.ok(L.WORDS[key].length === 2 && L.WORDS[key].every(Boolean), key);
});

/* ---- the facts ---- */

const factsNow = () => {
  const yaml = text => { const fm = {}; for (const line of (text.match(/^---\r?\n([\s\S]*?)\r?\n---/) || ['', ''])[1].split(/\r?\n/)) { const m = line.match(/^(\w+): *(.*)$/); if (m) fm[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); } return fm; };
  const names = {}, texts = [], notes = [];
  const walk = dir => { for (const e of fs.readdirSync(path.join(VAULT, dir), { withFileTypes: true })) { const p = dir ? `${dir}/${e.name}` : e.name; if (/^([._]|docs$|Templates$)/.test(e.name)) continue; if (e.isDirectory()) walk(p); else if (p.endsWith('.md')) { const text = read(p); texts.push([p, text]); notes.push({ path: p, name: e.name.slice(0, -3), fm: yaml(text) }); names[e.name.slice(0, -3)] = p; } } };
  walk('');
  return L.indexFacts(L.toFind(notes, {}), texts, link => names[link] || '');
};
const all = factsNow();

test('the words of a fact find it, in any form and with a slip', () => {
  assert.ok(all.length > 6000, String(all.length));
  const top = typed => L.searchFacts(all, typed).hits;
  assert.ok(top('immortal').length > 15 && top('immortal').some(f => f.note.name === 'Amara'));
  assert.ok(top('prophecy').length > 15);
  assert.ok(top('kill wives').some(f => f.note.name === 'Goultard')); // the fact says "killed"
  assert.ok(top('Огрест').length > 20); // names count in every language
  assert.ok(L.searchFacts(all, 'imortal').hits.length > 15 && L.searchFacts(all, 'imortal').instead);
  for (const none of ['', ' ', 'x', 'zzzzzzzz', '.*']) assert.equal(top(none).length, 0, none);
  const keys = all.map(f => f.key);
  assert.equal(new Set(keys).size, keys.length, 'the same words are shown once');
});

test('the search of the facts is quick enough to follow the typing', () => {
  const t = performance.now();
  for (const typed of ['i', 'im', 'imm', 'immo', 'immortal', 'imortal', 'zzzzzzzz']) L.searchFacts(all, typed);
  assert.ok(performance.now() - t < 1500);
});

test('no website is named as the source of a fact', () => {
  assert.equal(L.workOf('[Wakfu wiki: Timeline](https://wakfu.fandom.com/wiki/Timeline)'), '');
  assert.equal(L.workOf('[Extracts from Goultard\'s Childhood](https://api.dofusdb.fr/documents/144) (DOFUS book, via DofusDB)'), "Extracts from Goultard's Childhood");
  assert.equal(L.workOf('WAKFU 1.80 game text, the card about him ([WAKFU](https://www.wakfu.com/))').startsWith('WAKFU 1.80 game text, the card about him'), true);
  for (const f of all) assert.ok(!/wiki|https?:|dofusdb|fandom|\.(com|fr|gg)\b/i.test(L.workOf(f.source)), f.source);
});

test('the forms open with the fact in them, in the words the forms know', () => {
  const fact = { n: '10', what: '[[Katar]] killed & left', why: 'Unknown', when: '', who: '[[Goultard]]' };
  for (const [code, file] of [['fr', '4-francais.yml'], ['ru', '5-russian.yml']]) {
    const form = read('.github/ISSUE_TEMPLATE/' + file);
    for (const kind of ['mistake', 'fresh', 'research', 'tool']) assert.ok(form.includes(`"${L.FORM[code][kind]}"`), kind);
    assert.ok(fs.existsSync(path.join(VAULT, '.github/ISSUE_TEMPLATE', L.FORM[code].translation + '.yml')), 'translation form');
    for (const id of ['kind', 'about', 'details']) assert.ok(form.includes(`id: ${id}\n`), id);
  }
  for (const [file, ids] of [['1-mistake.yml', ['note', 'wrong']], ['2-new-lore.yml', ['about', 'found']]]) for (const id of ids) assert.ok(read('.github/ISSUE_TEMPLATE/' + file).includes(`id: ${id}\n`), id);
  L.speak('en');
  const url = new URL(L.factUrl('Goultard', fact));
  assert.equal(url.searchParams.get('note'), 'Goultard, fact 10');
  assert.match(url.searchParams.get('wrong'), /Katar killed & left/);
  assert.equal(new URL(L.factUrl('Goultard', fact, 'why')).searchParams.get('template'), '2-new-lore.yml');
  L.speak('ru');
  assert.ok(L.factUrl('Гултард', { ...fact, what: 'ж'.repeat(5000) }).length < 8000);
  L.speak('en');
  assert.deepEqual(['Unknown', 'unknown.', '', 'None', 'Unknown to the hero', '-1111'].map(L.isGap), [true, true, true, true, false, false]);
});

/* ---- spoilers ---- */
test('spoilers: the part of the series is read from the words and the years', () => {
  const s = L.stageOfText;
  assert.equal(s('Becomes the Iop god at the end of season 2'), 2);
  assert.equal(s('Is 16 in season 1, 17 in season 2, 23 in the specials'), 3);
  assert.equal(s('He returns, S3E4'), 4);
  assert.equal(s('Seasons 1 and 4'), 5);
  assert.equal(s('Born in 982'), 0);
  assert.equal(s('Born in 982', true), 2);
  assert.equal(s('Year 988 and about 990', true), 4);
  for (const text of ['-982', '1,982 notes', '9820', 'year 969', 'fact 12']) assert.equal(s(text, true), 0, text);
});

test('spoilers: nothing is hidden until the reader asks for it', () => {
  const app = value => ({ loadLocalStorage: () => value });
  assert.equal(L.watchedOf(app(null)), 9);
  assert.equal(L.watchedOf(app(0)), 0);
  assert.equal(L.watchedOf(app(3)), 3);
  for (const odd of ['2', 7, -1, true]) assert.equal(L.watchedOf(app(odd)), 9);
  // Obsidian forgets a plain 0 when it saves, so "Not started" is kept in a box.
  assert.equal(L.watchedOf(app({ at: 0 })), 0);
  assert.equal(L.watchedOf(app({ at: 4 })), 4);
  assert.equal(L.watchedOf(app({ at: 12 })), 9);
  assert.match(fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8'), /saveLocalStorage\('lore-watched', at === NOW \? null : \{ at \}\)/, 'a plain number must not be saved');
});

test('spoilers: events, summaries and facts are found on the screen, also cut off or with a name before them', () => {
  const event = { path: 'Events/Fall.md', name: 'Fall of the hero', names: ['Fall of the hero', 'Chute du héros'], type: 'event', fm: { type: 'event', sort_year: 982.5, summary: 'The hero falls in the last battle of the tower' } };
  const hero = { path: 'Characters/Hero.md', name: 'Hero', names: ['Hero'], type: 'character', fm: { summary: 'A brave fighter from the hills' } };
  const work = { path: 'Sources/W.md', name: 'W', names: ['W'], type: 'source', fm: { summary: 'Season 2 aired in 2012' } };
  const all = L.spoilersIn([event, hero, work], [{ note: hero, path: hero.path, n: '3', what: 'Marries the queen of the distant islands and stays', why: 'Love', when: '990' }]);
  assert.equal(L.spoilerOf(all, 'fall of the hero').stage, 2);
  assert.ok(L.spoilerOf(all, 'Chute du héros').name);
  assert.equal(L.spoilerOf(all, 'The hero falls in the last battle of…').id, event.path);
  assert.equal(L.spoilerOf(all, 'Hero: Marries the queen of the distant islands…').stage, 4);
  assert.equal(L.spoilerOf(all, 'Long after the fall of the hero, the hills are quiet').stage, 2);
  assert.equal(L.spoilerOf(all, 'A brave fighter from the hills'), null);
  assert.equal(L.spoilerOf(all, 'Season 2 aired in 2012'), null); // about the making of the series
  assert.equal(L.spoilerOf(all, 'Hero'), null);
  assert.equal(L.spoilerOf(all, 'Family: the Iop god (father), reborn as [[Percedal]]').stage, 2);
  assert.equal(L.spoilerOf(all, 'Evangelyne (wife); Elely, Flopin, Pin (children)').stage, 4); // Pin is born in season 3
  assert.equal(L.spoilerOf(all, 'Family: Evangelyne (wife)').stage, 3);
  assert.equal(L.stageOfText('981-982', true), 2);
  assert.equal(L.spoilerOf(all, 'Oropo'), null); // a bare name in a list
});

test('spoilers: every name on the list has its note', () => {
  const names = new Set(fs.readdirSync(VAULT, { recursive: true }).filter(f => /\.md$/.test(f) && !/^(docs|_tools|\.)/.test(f)).map(f => path.basename(f, '.md')));
  assert.deepEqual(L.TELLS.flat().filter(name => !names.has(name)), []);
});

test('the random life: nobody comes twice before everybody had a turn', () => {
  const all = ['a', 'b', 'c'];
  let left; const seen = [];
  for (let i = 0; i < 6; i++) { const next = L.nextLife(all, left); left = next.left; seen.push(next.path); }
  assert.deepEqual(seen.slice(0, 3).sort(), all);
  assert.deepEqual(seen.slice(3).sort(), all);
  assert.equal(L.nextLife(['d'], ['a', 'b']).path, 'd'); // another game was picked: those who are gone do not come
  assert.equal(L.nextLife([]).path, '');
});

test('a shared picture only shows figures from the games, each with the credit of the same game', () => {
  const card = '![x](<A - Krosmaster drawing.webp>)\n*Picture: Krosmaster, © Ankama.*\n![x](<A - Waven model.webp>)\n*Pictures: Waven, © Ankama. Not ours.*';
  assert.deepEqual(L.figureOf(card), { file: 'A - Waven model.webp', credit: 'Waven, © Ankama' });
  assert.equal(L.figureOf('![x](<A - Wakfu TCG card.webp>)\n*Picture: Wakfu TCG, © Ankama.*'), null);
  assert.equal(L.figureOf('![x](<A - The Guardians model.webp>)\n*Picture: WAKFU The Guardians, © Ankama.*'), null);
  assert.equal(L.figureOf('![x](<A - WAKFU model.webp>)'), null, 'without a credit');
  assert.equal(L.figureOf(read('Characters/Yugo/Yugo.md')).credit, 'WAKFU 1.80, © Ankama');
});

test('a shared text says how sure its fact is and ends with the link', () => {
  const fact = { n: '3', what: '[[Yugo]] is found', status: 'reported', source: '[Fandom](https://x.fandom.com)' };
  assert.equal(L.shareText({ title: 'Yugo', summary: 'King.', fact }, 'https://a/#b'), 'Yugo\nKing.\nYugo is found (Told by a wiki or the press)\nKrosmozLorePoint: https://a/#b');
  assert.equal(L.shareText({ title: 'Theory', tag: 'Not official' }, 'l'), 'Theory (Not official)\nKrosmozLorePoint: l');
  assert.equal(L.shareText({ title: 'Who am I?', say: 'My streak is 4.' }, 'l'), 'My streak is 4.\nKrosmozLorePoint: l');
});

test('words on a shared picture never leave their place', () => {
  const wide = t => [...t].length;
  assert.deepEqual(L.wrapWords('one two three', 7, wide), ['one two', 'three']);
  assert.deepEqual(L.wrapWords('abcdefghij klm', 4, wide), ['abcd', 'efgh', 'ij', 'klm']);
  assert.deepEqual(L.wrapWords('', 4, wide), []);
});

test('the Home button on the left is green, in Obsidian and on the website', () => {
  const css = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-home/styles.css'), 'utf8');
  assert.match(css, /\.side-dock-ribbon-action\.lore-first \{[^}]*color:[^}]*background/);
  assert.match(css, /\.theme-dark \.side-dock-ribbon-action\.lore-first \{/);
  const code = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-home/main.js'), 'utf8');
  assert.match(code, /classList\.toggle\('lore-first', place === 1\)/);
  assert.equal(L.placeOf('lore-home:Open the home page'), 1);
  const site = fs.readFileSync(path.join(VAULT, '_tools/site/app.css'), 'utf8');
  assert.match(site, /\.site-rail a\.site-first \{[^}]*background/);
  assert.match(fs.readFileSync(path.join(VAULT, '_tools/site/app.js'), 'utf8'), /addClass\('site-first'\)/);
});

test('Lore Report has a card, a short name and the last button on the left, in the bottom corner', () => {
  assert.ok(L.LORE.some(p => p[0] === 'lore-report'));
  assert.equal(L.SHORT['lore-report'], 'Report');
  for (const text of [...L.LORE.find(p => p[0] === 'lore-report').slice(2, 4), 'Report', 'Ways to help: {0}']) assert.ok(L.WORDS[text], text);
  assert.ok(L.WISHES.some(w => w[0] === 'lore-report'));
  const place = L.placeOf('lore-report:Open lore report');
  assert.ok(place > L.ownPlace('games') && place > L.placeOf('some-plugin:x') && place > L.placeOf('command-palette:Open command palette')); // after everything
  const css = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-home/styles.css'), 'utf8');
  assert.match(css, /\.side-dock-ribbon-action\.lore-apart \{[^}]*margin-top/);
  assert.match(css, /\.side-dock-ribbon-action\.lore-corner \{[^}]*margin-top: auto/); // pushed down to the corner
  assert.match(css, /\.side-dock-actions:has\(\.lore-corner\) \{[^}]*flex/);
  assert.match(fs.readFileSync(path.join(VAULT, '_tools/site/app.css'), 'utf8'), /\.site-rail a\.site-apart \{[^}]*margin-top: auto/);
  assert.match(css, /\.side-dock-ribbon-action\.lore-warn/);
  const code = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-home/main.js'), 'utf8');
  assert.match(code, /classList\.toggle\('lore-apart'/);
  assert.match(code, /classList\.toggle\('lore-corner'/);
  assert.match(code, /classList\.toggle\('lore-warn'/);
  assert.match(code, /jump\('lore-report', at\.path, at\)/);
});

test('Choose one: the list says who was chosen over whom', () => {
  const past = [{ won: 'b', lost: 'd' }, { won: 'b', lost: 'a' }, { won: 'a', lost: 'c' }]; // the newest first
  assert.deepEqual(L.runsOf(past), [{ won: 'b', lost: ['d', 'a'] }, { won: 'a', lost: ['c'] }]);
  assert.deepEqual(L.runsOf([]), []);
  assert.deepEqual([['A'], ['A', 'B'], ['A', 'B', 'C', 'D'], ['A', 'B', 'C', 'D', 'E']].map(n => L.fewNames(n)), ['A', 'A and B', 'A, B, C and D', 'A, B, C and 2 more']);
  L.speak('ru');
  assert.equal(L.fewNames(['A', 'B', 'C', 'D', 'E']), 'A, B, C и ещё 2');
  L.speak('fr');
  assert.equal(L.fewNames(['A', 'B', 'C', 'D', 'E']), 'A, B, C et 2 autres');
  L.speak('en');
});

test('Choose one: a link holds every choice and gives it back', () => {
  const real = fs.readdirSync(path.join(VAULT, 'Characters')).map(name => `Characters/${name}/${name}.md`);
  assert.equal(new Set(real.map(L.signOf)).size, real.length, 'two characters have the same signs');
  let round = L.newRound(real), turn = 0;
  while (round.pair.length === 2) {
    round = L.choose(round, round.pair[++turn % 3 ? 0 : 1]);
    const code = L.packChoices(round.past);
    assert.match(code, /^[\w-]+$/);
    assert.deepEqual(L.unpackChoices(code, real), round.past, 'after ' + turn);
  }
  const code = L.packChoices(round.past);
  assert.ok(code.length < 130, String(code.length));
  assert.equal(L.packChoices([]), '');
  for (const bad of ['', 'x', 'WAKFU', code.slice(1), code + 'A', '%%%%%%%%%', undefined]) assert.equal(L.unpackChoices(bad, real), null, String(bad));
  assert.equal(L.unpackChoices(code, real.filter(p => p !== round.champion)), null); // a note is gone
  assert.deepEqual(L.newRound(real, '', [real[3], real[1]]).pair, [real[3], real[1]]); // the same two for a friend
});

test('One fact at a time: a wrong name opens a fact and costs points, a right one ends the turn', () => {
  const hints = Array.from({ length: L.GUESS.facts }, (_, i) => 'fact ' + i);
  const start = L.askGuess(L.newGuess('WAKFU'), 'yugo', hints);
  assert.equal(L.tellGuess(start, 'yugo').done[0].points, 100);
  let round = L.tellGuess(L.tellGuess(start, 'nox'), ''); // a wrong name, then "next fact"
  assert.deepEqual([round.now.wrong, round.now.given, round.done.length], [['nox', ''], '', 0]);
  round = L.tellGuess(round, 'yugo');
  assert.deepEqual([round.now.given, round.done], ['right', [{ path: 'yugo', points: 70 }]]);
  assert.equal(L.tellGuess(round, 'yugo'), round, 'a second click brings nothing');
  let lost = start;
  for (let i = 0; i < L.GUESS.facts; i++) { assert.equal(lost.now.given, ''); assert.ok(L.worthOf(i) > 0); lost = L.tellGuess(lost, 'x' + i); }
  assert.deepEqual([lost.now.given, lost.done[0].points], ['none', 0]);
  const left = L.leaveGuess(L.tellGuess(start, 'nox')); // gives up after one wrong name
  assert.deepEqual([left.now.given, left.done.length, left.done[0].points], ['none', 1, 0]);
  const over = { ...round, now: null, done: Array(L.GUESS.people).fill({ path: 'yugo', points: 70 }) };
  assert.equal(L.sumOf(over), 350);
  assert.ok(L.isOver(over) && !L.isOver(round));
  const known = new Set(['yugo']);
  assert.ok(L.sameGuess(round, 'WAKFU', known));
  for (const bad of [null, {}, { ...round, now: { path: 'yugo' } }]) assert.equal(L.sameGuess(bad, 'WAKFU', known), null);
  assert.equal(L.sameGuess(round, '', known), null);
  assert.equal(L.sameGuess(round, 'WAKFU', new Set()), null);
});

test('each new character brings another figure, guessed or not, and it stays until the next one', () => {
  const hints = Array.from({ length: L.GUESS.facts }, (_, i) => 'fact ' + i);
  let round = { ...L.newGuess('WAKFU'), figure: L.FIGURES[0].code };
  for (let i = 0; i < L.GUESS.people; i++) {
    const { figure } = round;
    round = L.askGuess(round, 'p' + i, hints);
    round = i % 2 ? L.leaveGuess(round) : L.tellGuess(L.tellGuess(round, 'x'), 'p' + i);
    assert.equal(round.figure, figure, 'the same one until the turn is over');
    round = L.nextTurn(round);
    assert.equal(round.now, null);
    if (i < L.GUESS.people - 1) { assert.notEqual(round.figure, figure); assert.ok(L.FIGURES.some(f => f.code === round.figure)); }
    else assert.equal(round.figure, figure, 'the result shows the last one');
  }
  assert.ok(L.isOver(round));
});

test('six figures go from a laugh to tears, and never the same one twice in a row', () => {
  assert.equal(L.MOODS, L.GUESS.facts + 1); // one for each fact, and the tears at the end
  assert.equal(L.FIGURES.length, 6);
  for (const { code, draw } of L.FIGURES) {
    const moods = [...Array(L.MOODS).keys()].map(draw), tears = moods.map(m => (m.match(/class="[lm] t"/g) || []).length);
    assert.equal(new Set(moods).size, L.MOODS, code + ': each mood has its own drawing');
    assert.deepEqual(tears, [0, 0, 0, 0, 0, 0, 1, 2], code + ': tears');
    for (const m of moods) {
      assert.doesNotMatch(m, /NaN|undefined|Infinity/, code);
      assert.doesNotMatch(m, /(?:cx|cy|r|rx|ry|x|y)=[^"]/, code + ': values need quotes, or Obsidian cannot read the drawing');
      assert.equal((m.match(/<g/g) || []).length, (m.match(/<\/g>/g) || []).length, code);
    }
  }
  const codes = L.FIGURES.map(f => f.code), chances = codes.map((c, i) => (i + .5) / codes.length);
  assert.deepEqual(chances.map(n => L.pickFigure('', () => n).code), codes);
  for (const last of codes) for (const n of [...chances, 0, .999999]) assert.notEqual(L.pickFigure(last, () => n).code, last);
  assert.deepEqual([L.moodOf(0), L.moodOf(6), L.moodOf(3, 'right'), L.moodOf(2, 'none')], [0, 6, 0, 7]);
  assert.deepEqual([1, .5, 0].map(L.moodAfter), [0, 4, 7]);
});

test('One fact at a time: the real notes give enough characters, and no fact holds the name', () => {
  let enough = 0;
  for (const dir of fs.readdirSync(path.join(VAULT, 'Characters'))) {
    const file = path.join(VAULT, 'Characters', dir, dir + '.md');
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8'), prop = key => ((text.match(new RegExp(`^${key}: *(.*)$`, 'm')) || [])[1] || '').replace(/^["']|["']$/g, '');
    const note = { path: file, name: dir, fm: { summary: prop('summary'), name_fr: prop('name_fr'), name_ru: prop('name_ru') } };
    const hints = L.hintsOf(note, text);
    if (!hints.length) continue;
    enough++;
    assert.equal(hints.length, L.GUESS.facts, dir);
    assert.equal(new Set(hints).size, hints.length, dir);
    const name = dir.replace(/\s*\(.*\)/, '');
    for (const hint of hints) { assert.ok(hint.length <= 221, dir); assert.ok(!new RegExp(`(?<![\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(hint), `${dir}: ${hint}`); }
  }
  assert.ok(enough >= 100, String(enough));
  const note = { path: 'x', name: 'Yugo', fm: { summary: 'King of a lost people' } };
  assert.deepEqual(L.hintsOf(note, '\n## Facts\n\n| # | What | Who | Why | When | Status | Source |\n|---|---|---|---|---|---|---|\n| 1 | Opens a portal | x | x | x | official | x |\n'), []); // too few
});
