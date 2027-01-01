// Tests of the Lore Quests plugin (.obsidian/plugins/lore-quests). Run: node --test _tools/lore-quests/logic.test.js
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
const PLUGIN = path.join(VAULT, '.obsidian/plugins/lore-quests');
const { logic: L } = require(path.join(PLUGIN, 'main.js'));
const read = file => fs.readFileSync(path.join(VAULT, file), 'utf8');

const quest = (name, after = [], part = 'A') => ({ name: name + ' (quest)', title: name, story: part, chapter: '', after: after.map(to => ({ to: to + ' (quest)' })) });

test('a quest without a known place stands apart', () => {
  const p = L.placed([quest('Betrayed'), quest('Alpha', ['Zulu']), quest('Zulu'), quest('Hunt II'), quest('Hunt I'), quest('Lonely 2')]);
  assert.deepEqual(p.loose.map(q => q.title), ['Betrayed', 'Lonely 2']);
  assert.deepEqual(p.quests.map(q => q.title), ['Hunt I', 'Hunt II', 'Zulu', 'Alpha']);
});

test('what you get is named without the amounts', () => {
  assert.equal(L.noAmounts('7,350 experience. 45 kamas'), 'Experience, kamas');
  assert.equal(L.noAmounts('1 Infernal Token. 7,350 experience'), 'Infernal Token, experience');
  assert.equal(L.noAmounts('[[Dofus|The Dofus]]'), '[[Dofus|The Dofus]]');
  // The notes of the games split with commas. A comma inside a number or a link is no split.
  assert.equal(L.noAmounts('20 Fragile Token, 25,000 kamas, 248,559 experience'), 'Fragile Token, kamas, experience');
  assert.equal(L.noAmounts('the title Ascent of Zinit - Gold, 200,000 kamas, 1,000,000,000 experience'), 'The title Ascent of Zinit - Gold, kamas, experience');
  assert.equal(L.noAmounts('1 Almoken and up to 8,164 experience for each monster'), 'Almoken and experience for each monster');
  assert.equal(L.noAmounts('1 [[Ebony Dofus|Ebony, the Dofus]], 3 kamas'), '[[Ebony Dofus|Ebony, the Dofus]], kamas');
  assert.equal(L.noAmounts(''), '');
});

test('a quest comes after the one it follows, and a circle does not stop the list', () => {
  assert.deepEqual(L.inOrder([quest('Alpha', ['Zulu']), quest('Zulu'), quest('Mike')]).map(q => q.title), ['Mike', 'Zulu', 'Alpha']);
  assert.deepEqual(L.inOrder([quest('Part II'), quest('Part I'), quest('Part X'), quest('Part 2')]).length, 4);
  assert.equal(L.inOrder([quest('A', ['B']), quest('B', ['A'])]).length, 2);
});

test('the story and its chapter', () => {
  assert.deepEqual(L.storyOf('Mount Zinit, chapter 1'), { story: 'Mount Zinit', chapter: 'chapter 1' });
  assert.deepEqual(L.storyOf('Unknown'), { story: '', chapter: '' });
});

test('every quest note can be read: nothing is lost', () => {
  const quests = fs.readdirSync(path.join(VAULT, 'Quests')).map(f => {
    const text = read('Quests/' + f);
    return L.readQuest({ path: 'Quests/' + f, name: f.slice(0, -3), fm: { part: (text.match(/^part: "?(.*?)"?$/m) || [])[1] }, text });
  });
  for (const q of quests) assert.ok(q.reason || q.ask || q.get, q.name);
  const linked = quests.filter(q => q.after.length || q.next.length || q.during.length).length;
  assert.ok(linked >= 84, String(linked));
  assert.equal(L.buildStories(quests).reduce((n, s) => n + s.count, 0), quests.length);
});

test('a quest in another language: the same rows under other headings', () => {
  const text = '# A\n\n## The quest\n\n| The reason | What you are asked to do | What you get |\n|---|---|---|\n| Why | Do | Gold |\n\n## Who and where\n\n| | |\n|---|---|\n| Part of | Main |\n| Places | [[Bonta]] |\n';
  const told = '# Б\n\n## Квест\n<!-- The quest 1a2b3c4d -->\n\n| Причина | Что | Награда |\n|---|---|---|\n| Почему | Сделать | Золото |\n\n## Кто и где\n\n| | |\n|---|---|\n| Часть | Основные |\n| Места | [[Bonta\\|Бонта]] |\n';
  const q = L.readQuest({ path: 'Quests/A (quest).md', name: 'A (quest)', fm: { part: 'Main' }, text, told });
  assert.deepEqual([q.reason, q.mine.reason, q.mine.ask, q.mine.get, q.mine.story], ['Why', 'Почему', 'Сделать', 'Золото', 'Основные']);
  assert.match(q.mine.places, /Бонта/);
  assert.equal(q.story, 'Main', 'the groups keep their English name as a key');
  assert.deepEqual(L.readTold('# Б\n\n## Квест {en}\n\n| a | b | c |\n|---|---|---|\n| d | e | f |\n', text), {}, 'a part left in English');
  assert.deepEqual(L.readQuest({ path: 'x', name: 'A (quest)', fm: {}, text }).mine, {});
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

test('the badges of the quest menu: one for each person with a note', () => {
  const text = '| ![A\\|54](<Ogrest - Waven badge.webp>) | 8 | [[Ogrest]] | [[X (quest)\\|X]] |\n| ![A](<Ogrest - Waven badge 2.webp>) | 9 | [[Ogrest]] |\n| ![A](<Bozu - Waven badge.webp>) | 15 | Bozu |\n| ![A](<Ruel Stroud - Waven badge.webp>) | 2 | [[Ruel Stroud\\|Ruel]] |';
  assert.deepEqual(L.badgesIn(text).slice(0, 1), [{ file: 'Ogrest - Waven badge.webp', to: 'Ogrest' }]);
  assert.ok(L.badgesIn(text).some(b => b.to === 'Ruel Stroud'));
  const real = L.badgesIn(read('Sources/Waven.md'));
  for (const name of ['Evangelyne', 'Ogrest', 'Percedal', 'Goultard', 'Count Harebourg']) assert.ok(real.some(b => b.to === name), name);
  assert.ok(!real.some(b => / \(quest\)$/.test(b.to)), 'a quest is no person');
  for (const { file } of real) assert.ok(fs.existsSync(path.join(VAULT, 'Sources', file)), file);
});
