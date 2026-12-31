// Tests of the Lore Calendar plugin (.obsidian/plugins/lore-calendar). Run: node --test _tools/lore-calendar/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

// main.js asks for "obsidian", which only exists inside the app.
const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin: class {}, ItemView: class {}, debounce: f => f, setIcon() {} };
  return load.call(this, id, ...rest);
};
const VAULT = path.resolve(__dirname, '../..');
const { logic: L } = require(path.join(VAULT, '.obsidian/plugins/lore-calendar/main.js'));

const FEASTS = `### The feasts

| Day | English name | French name | Why it is a feast |
|---|---|---|---|
| 1 Javian | The Clockwork Ball | Le Bal | The clock of [[Xelor (god)\\|Xelor]] was made |
| Moving, 5 Aperirel in 2026 | Fleaster | Pwâk | Eggs |
| 2 Septangel | None on the English page | La Fiole Alliée | A plague ended |
| 29 Flovor, only every fourth year | The Krozolympiks | Unknown | Games |
`;
const DAYS = `### Javian

| Day | Meridia | Of what | Story of the day |
|---|---|---|---|
| [1](https://www.krosmoz.com/en/almanax/2026-01-01) | [[Mazic]] | Birth | [[Count Harebourg\\|He]] made watches |
| [2](https://www.krosmoz.com/en/almanax/2026-01-02) | Arouz | Famine |  |

### Aperirel

| Day | Meridia | Of what | Story of the day |
|---|---|---|---|
| [5](https://www.krosmoz.com/en/almanax/2026-04-05) | [[Etnop]] | Eggs |  |
`;
const ALMANAX = '# A\n\n' + FEASTS + '\n' + DAYS;
const BIRTHDAYS = `## The days

| Day in the World of Twelve | Our day | Who | Status | Source | Good to know |
|---|---|---|---|---|---|
| 1 Javian | 1 January | [[Yugo]] and [[Adamai]] | reported | [Wiki](https://x.org/a_(b)) | See |
| 1 Javian | 1 January | Will Tell | official | [Book](https://x.org) | Good |
| 32 Descendre | None | [[Joris Jurgen]] | official | [Board](https://x.org) | Long |
`;
const MONTHS = `## The twelve months

| Month | The Protector | Who | What they do | Star sign on the 15th | Sign | Days of the sign | Calendar page |
|---|---|---|---|---|---|---|---|
| Javian | ![J](<a.webp>) | [[Jiva]] | Cold | ![S](<b.webp>) | Seadragon | 22 Descendre to 20 Javian | x |
| Descendre | ![D](<a.webp>) | [[Djaul]] | Winter | ![C](<b.webp>) | Centoror | 22 Novamaire to 21 Descendre | x |
`;
const event = (name, when, year, facts = [], precision = 'exact') => ({ name, fm: { when, sort_year: year, precision },
  text: '## Facts\n\n| # | What | Who | Why | When | Status | Source |\n|---|---|---|---|---|---|---|\n' + facts.map(([w, d], i) => `| ${i + 1} | ${w} | X | Unknown | ${d} | official | y |`).join('\n') + '\n' });
const all = (events = []) => L.buildCalendar({ almanax: ALMANAX, birthdays: BIRTHDAYS, months: MONTHS, events });

test('a day can be written in several ways', () => {
  assert.deepEqual(L.findDays('21 Martalo, year 113'), [{ d: 21, m: 3 }]);
  assert.deepEqual(L.findDays('Descendre 32, 390'), [{ d: 32, m: 12 }]);
  assert.deepEqual(L.findDays('12 Septange 26'), [{ d: 12, m: 9 }]);
  assert.deepEqual(L.findDays('Year 545, eve of 17 Martalo'), [{ d: 16, m: 3 }]);
  assert.deepEqual(L.findDays('eve of 1 Martalo'), [{ d: 28, m: 2 }]);
  assert.deepEqual(L.findDays('End of year 10 (other source: 31 Descendre 11)'), []);
  assert.deepEqual(L.findDays('3 Frauguctor 25 (P.); the book says 4 Frauguctor 24'), [{ d: 3, m: 8 }]);
  assert.deepEqual(L.findDays('12 people in 981'), []);
});

test('table cells keep a link that holds a |', () => {
  const [row] = L.table('| A | B |\n|---|---|\n| [[x\\|y]] | 2 |', ['A', 'B']);
  assert.deepEqual(row, { A: '[[x\\|y]]', B: '2' });
  assert.equal(L.table('| A | C |\n|---|---|\n| 1 | 2 |', ['A', 'B']), null);
});

test('one day has its Meridia, story, feast and all birthdays', () => {
  const day = all().day(1, 1);
  assert.equal(day.meridia, '[[Mazic]]');
  assert.equal(day.domain, 'Birth');
  assert.match(day.story, /made watches/);
  assert.equal(day.page, 'https://www.krosmoz.com/en/almanax/2026-01-01');
  assert.equal(day.feasts[0].en, 'The Clockwork Ball');
  assert.deepEqual(day.births.map(b => b.official), [false, true]);
  assert.equal(day.births[0].source, '[Wiki](https://x.org/a_(b))');
  assert.equal(all().day(2, 1).story, '');
});

test('a feast is called by the name that exists', () => {
  L.speak('en');
  assert.equal(L.feastName({ en: '', fr: 'La Fiole Alliée' }), 'La Fiole Alliée');
  L.speak('fr');
  assert.equal(L.feastName({ en: 'Fleaster', fr: 'Pwâk' }), 'Pwâk');
  assert.equal(L.feastName({ en: 'The Krozolympiks', fr: '' }), 'The Krozolympiks');
  L.speak('en');
  assert.equal(all().day(2, 9).feasts[0].en, '');
});

test('a moving feast is never on a fixed day', () => {
  const c = all();
  assert.deepEqual(c.day(5, 4).feasts, []);
  assert.equal(c.month(4).moving[0].en, 'Fleaster');
  assert.deepEqual([c.month(4).moving[0].d, c.month(4).moving[0].year], [5, 2026]);
  assert.equal(c.day(5, 4).moved.en, 'Fleaster'); // the Meridia of this day belongs to that year
  assert.equal(c.day(1, 1).moved, undefined);
});

test('29 Flovor and 32 Descendre are days of their own', () => {
  const c = all();
  assert.equal(c.month(2).days, 29);
  assert.equal(c.day(29, 2).rare, 'leap');
  assert.equal(c.month(12).days, 32);
  assert.equal(c.day(32, 12).rare, 'none');
  assert.equal(c.day(31, 12).rare, '');
  assert.equal(c.month(4).days, 30);
});

test('Protector and star sign, also over the end of the year', () => {
  const c = all();
  assert.equal(c.month(1).protector, '[[Jiva]]');
  assert.equal(c.signOf(20, 1), 'Seadragon');
  assert.equal(c.signOf(21, 1), '');
  assert.equal(c.signOf(22, 12), 'Seadragon');
  assert.equal(c.signOf(32, 12), 'Seadragon');
  assert.equal(c.signOf(21, 12), 'Centoror');
});

test('events: only certain days, told once, births not repeated', () => {
  const c = all([
    event('Founding', '2 Javian 25', 25, [['Same thing', '2 Javian 25'], ['Later', '3 Javian 26 '], ['No day', '981']]),
    event('Other note', 'About the year 30', 30, [['Told again', '2 Javian 25']], 'approx'),
    event('Unsure', '2 Javian 40', 40, [], 'approx'),
    event('Birth of Joris Jurgen', 'Descendre 32, 390', 390),
  ]);
  assert.deepEqual(c.day(2, 1).events.map(e => [e.year, e.name, e.what]), [[25, 'Founding', '']]);
  assert.deepEqual(c.day(3, 1).events.map(e => [e.year, e.name, e.what]), [[26, 'Founding', 'Later']]);
  assert.deepEqual(c.day(32, 12).events, []);
});

test('a note does not repeat its own day as a fact', () => {
  const c = all([
    event('Dawn', '2 Javian 26', 26, [['It is a grim feast', '2 Javian'], ['Another day', '4 Javian']]),
    event('Letter', '3 Javian 711 (date of the letter)', 700, [['Hearts exist', '3 Javian 711']], 'approx'),
  ]);
  assert.deepEqual(c.day(2, 1).events.map(e => e.what), ['']);
  assert.deepEqual(c.day(3, 1).events, []);
  assert.deepEqual(c.day(4, 1).events.map(e => e.what), ['Another day']);
});

test('the sorting number of an event is not its year', () => {
  const c = all([event('Founding', '2 Javian 24', 24.95, [['Same thing', '2 Javian 24']]), event('No year told', '3 Javian', 30.5)]);
  assert.deepEqual(c.day(2, 1).events, [{ year: 24, name: 'Founding', what: '' }]);
  assert.equal(c.day(3, 1).events[0].year, 30);
});

test('old events are in the order of their years', () => {
  const c = all([event('B', '2 Javian 90', 90), event('A', '2 Javian 11', 11)]);
  assert.deepEqual(c.day(2, 1).events.map(e => e.name), ['A', 'B']);
});

test('a missing or changed note leaves a part out and is named', () => {
  const c = L.buildCalendar({ almanax: ALMANAX.replace('| Day | English name', '| Date | English name'), birthdays: null, months: MONTHS, events: [] });
  assert.deepEqual(c.missing, ['feasts', 'birthdays']);
  assert.equal(c.day(1, 1).meridia, '[[Mazic]]');
  assert.deepEqual(c.day(1, 1).births, []);
  const none = L.buildCalendar({ almanax: null, birthdays: null, months: null, events: [] });
  assert.deepEqual(none.missing, ['days', 'feasts', 'birthdays', 'months']);
  assert.equal(none.month(12).days, 31);
});

test('Windows line endings are read too', () => {
  const c = L.buildCalendar({ almanax: ALMANAX.replace(/\n/g, '\r\n'), birthdays: BIRTHDAYS.replace(/\n/g, '\r\n'), months: MONTHS.replace(/\n/g, '\r\n'), events: [] });
  assert.deepEqual(c.missing, []);
  assert.equal(c.day(32, 12).births.length, 1);
});

test('today, and the next and previous month', () => {
  assert.deepEqual(L.dayOf(new Date(2028, 1, 29)), { d: 29, m: 2 });
  assert.deepEqual(L.dayOf(new Date(2026, 11, 30)), { d: 30, m: 12 });
  assert.equal(L.turn(12, 1), 1);
  assert.equal(L.turn(1, -1), 12);
});

test('all words exist in three languages, with the same gaps', () => {
  const src = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-calendar/main.js'), 'utf8');
  const used = [...src.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'"));
  assert.ok(used.length > 20);
  for (const key of new Set([...used, ...Object.values(L.NOTE_NAMES)])) assert.ok(L.WORDS[key], key);
  for (const [key, both] of Object.entries(L.WORDS)) {
    assert.equal(both.length, 2, key);
    for (const text of both) assert.deepEqual((text.match(/\{\d\}/g) || []).sort(), (key.match(/\{\d\}/g) || []).sort(), key);
  }
  L.speak('fr');
  assert.equal(L.monthName(9), 'Septange');
  assert.equal(L.realDay(3, 8), '3 août');
  L.speak('ru');
  assert.equal(L.realDay(3, 8), '3 августа');
  L.speak('en');
  assert.equal(L.realDay(3, 8), '3 August');
  assert.equal(L.realDay(32, 12), '');
});

test('the plugin never writes to the vault and never goes online', () => {
  const src = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-calendar/main.js'), 'utf8');
  assert.doesNotMatch(src, /vault\.(modify|create|delete|append|process|trash|rename)|fetch\(|requestUrl|XMLHttpRequest|innerHTML|adapter/);
});

test('no part of the screen is named like something that every Obsidian view has', () => {
  // Obsidian writes these on the view itself, so a method with the same name is lost ("this.icon is not a function").
  const taken = ['app', 'leaf', 'icon', 'navigation', 'scope', 'containerEl', 'contentEl', 'headerEl', 'titleEl', 'actionsEl', 'open', 'close', 'load', 'unload', 'register', 'addChild', 'removeChild', 'getState', 'setState', 'getEphemeralState', 'setEphemeralState', 'addAction', 'width', 'height'];
  const src = fs.readFileSync(path.join(VAULT, '.obsidian/plugins/lore-calendar/main.js'), 'utf8');
  const view = src.slice(src.indexOf('class CalendarView'), src.indexOf('class LoreCalendar'));
  const own = [...view.matchAll(/^  (?:async )?(\w+)\(.*\) \{/gm)].map(m => m[1]).concat([...view.matchAll(/this\.(\w+) = /g)].map(m => m[1]));
  assert.ok(own.length > 20);
  assert.deepEqual(own.filter(n => taken.includes(n)), []);
});

test('the real vault', () => {
  const read = p => fs.readFileSync(path.join(VAULT, p), 'utf8');
  const events = [];
  for (const dir of fs.readdirSync(path.join(VAULT, 'Events'), { recursive: true })) {
    if (!dir.endsWith('.md')) continue;
    const text = read(path.join('Events', dir));
    const get = k => ((text.match(new RegExp(`^${k}: *"?(.*?)"?\\r?$`, 'm')) || [])[1] || '');
    events.push({ name: path.basename(dir, '.md'), text, fm: { when: get('when'), sort_year: Number(get('sort_year')), precision: get('precision') } });
  }
  const c = L.buildCalendar({ almanax: read(L.NOTES.almanax), birthdays: read(L.NOTES.birthdays), months: read(L.NOTES.months), events });
  assert.deepEqual(c.missing, []);
  let meridia = 0, stories = 0, feasts = 0, moving = 0, own = 0, facts = 0;
  const people = new Set();
  for (let m = 1; m <= 12; m++) {
    moving += c.month(m).moving.length;
    assert.ok(c.month(m).protector, 'Protector of month ' + m);
    for (let d = 1; d <= c.month(m).days; d++) {
      const day = c.day(d, m);
      if (day.meridia) meridia++;
      if (day.story) stories++;
      feasts += day.feasts.length;
      assert.ok(c.signOf(d, m), `sign on ${d}/${m}`);
      for (const e of day.events) assert.ok(e.year === null || Number.isInteger(e.year), `${e.name}: ${e.year}`);
      for (const e of day.events) e.what ? facts++ : own++;
      for (const b of day.births) for (const n of b.who.split(' and ')) people.add(n);
    }
  }
  // At least what was there when the plugin was made. New notes may add more.
  assert.equal(meridia, 365);
  assert.equal(feasts + moving, 38);
  assert.equal(moving, 4);
  assert.ok(stories >= 125, `stories ${stories}`);
  assert.ok(people.size >= 23, `people ${people.size}`);
  assert.ok(own >= 13 && facts >= 8, `events ${own}, facts ${facts}`);
});

test('the search finds days, feasts, birthdays and stories, each day once', () => {
  const read = name => fs.readFileSync(path.join(VAULT, name), 'utf8');
  const cal = L.buildCalendar({ almanax: read(L.NOTES.almanax), birthdays: read(L.NOTES.birthdays), months: read(L.NOTES.months), events: [] });
  const list = L.daysToFind(cal);
  const first = typed => { const [x] = L.search(list, typed); return x && `${x.d}/${x.m}`; };
  assert.equal(first('21 martalo'), '21/3');
  assert.equal(first('Martalo 21'), '21/3');
  assert.equal(first('21 matralo'), '21/3');
  assert.equal(first('zzzzzz'), undefined);
  assert.ok(list.every(x => !x.names.some(n => n.includes('[['))), 'links are shown as plain words');
  assert.ok(L.search(L.daysToFind(cal, name => name === 'Yugo' ? ['Юго'] : []), 'юго').length);
  const yugo = L.search(list, 'yugo');
  assert.ok(yugo.length > 1);
  assert.equal(new Set(yugo.map(x => x.d + '/' + x.m)).size, yugo.length);
});
