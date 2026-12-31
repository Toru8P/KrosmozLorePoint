loreSite.plugin('lore-calendar', (require, module) => {
'use strict';
/*
 * Lore Calendar for the KrosmozLorePoint vault.
 *
 * Shows what each day is in the World of Twelve. Everything is read live from the notes. This plugin holds no lore,
 * never changes a note and never goes online. The only thing it saves is the language you picked. Links open in your browser, only when you click them.
 *
 * Part 1: logic, without any screen. Part 2: the screen.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, debounce, setIcon } = obsidian;

/* ------------------------------------------------------------------ Languages */

const LANGS = { en: 'English', fr: 'Français', ru: 'Русский' };
let lang = 'en';

/** Text in the reader's language. The English text is the key; {0}, {1} are filled in. */
function tr(key, ...values) {
  const found = WORDS[key];
  const text = lang === 'en' ? key : found ? found[lang === 'fr' ? 0 : 1] : key;
  return text.replace(/\{(\d)\}/g, (all, i) => values[i] ?? '');
}

/** The language picked in one of the lore plugins, or else the one of Obsidian. Only this choice is saved, on this device. */
function readLang(app) {
  const own = obsidian.getLanguage ? obsidian.getLanguage() : window.localStorage.getItem('language');
  const code = String((app.loadLocalStorage && app.loadLocalStorage('lore-language')) || own || 'en').slice(0, 2);
  lang = LANGS[code] ? code : 'en';
}

function langButtons(parent, app, cls) {
  const box = parent.createDiv({ cls: cls + ' lore-joined', attr: { role: 'group', 'aria-label': tr('Language') } });
  for (const code in LANGS) {
    const b = box.createEl('button', { text: code.toUpperCase(), attr: { 'aria-label': LANGS[code], 'aria-pressed': String(code === lang), lang: code } });
    b.onclick = () => {
      if (app.saveLocalStorage) app.saveLocalStorage('lore-language', code);
      app.workspace.trigger('lore-language', code); // the other lore plugins listen too
    };
  }
}

/** Light or dark, for the whole of Obsidian, so the notes and the plugins always match. This is Obsidian's own command. */
function themeButton(parent, app, cls) {
  const b = parent.createEl('button', { cls: cls + ' is-square', attr: { 'aria-label': tr('Switch between light and dark') } });
  setIcon(b, 'sun-moon');
  b.onclick = () => app.commands.executeCommandById('theme:toggle-light-dark');
  // The font for readers with dyslexia. Lore Home owns it, so without Lore Home this button is hidden.
  const easy = parent.createEl('button', { cls: cls + ' is-square lore-easy-button', text: 'Aa', attr: { 'aria-label': tr('OpenDyslexic: a font for readers with dyslexia'), 'aria-pressed': String(!!app.loadLocalStorage('lore-easy')) } });
  easy.onclick = () => app.workspace.trigger('lore-pick-font');
}

/** The corner at the top right. It is the same in all lore plugins, so the tour is always in the same place. */
function helpCorner(bar, app, cls, tour) {
  const end = bar.createDiv({ cls: cls + '-bar-end' });
  const around = end.createEl('button', { cls: cls + '-around' });
  setIcon(around.createSpan(), 'help-circle');
  around.appendText(tr('Show me around'));
  around.onclick = tour;
  themeButton(end, app, cls + '-theme');
  langButtons(end, app, cls + '-langs');
  return around;
}

/** The name of a note in the reader's language, if its properties have one: "Алибер / Альберт" gives the first. */
const localName = fm => lang === 'en' ? '' : asText(fm['name_' + lang]).split(' / ')[0].trim();

// The languages an English text has: [French, Russian]. Unreviewed translations: corrections are welcome.
const WORDS = {
  'OpenDyslexic: a font for readers with dyslexia': ['OpenDyslexic : une police pour les lecteurs dyslexiques', 'OpenDyslexic: шрифт для людей с дислексией'],
  'Switch between light and dark': ['Passer du clair au sombre', 'Светлая или тёмная тема'],
  'Find a day, a feast or a person': ['Chercher un jour, une fête ou un personnage', 'Найти день, праздник или персонажа'],
  'Nothing in the calendar fits.': ['Rien de tel dans le calendrier.', 'В календаре такого нет.'],
  'Language': ['Langue', 'Язык'],
  'Lore calendar': ['Calendrier du lore', 'Календарь лора'],
  'Open lore calendar': ['Ouvrir le calendrier du lore', 'Открыть календарь лора'],
  'Previous month': ['Mois précédent', 'Предыдущий месяц'],
  'Next month': ['Mois suivant', 'Следующий месяц'],
  'Month': ['Mois', 'Месяц'],
  'Today': ['Aujourd\'hui', 'Сегодня'],
  'today': ['aujourd\'hui', 'сегодня'],
  'Show me around': ['Visite guidée', 'Экскурсия'],
  'Protector of the month:': ['Protecteur du mois\u00a0:', 'Хранитель месяца:'],
  'Star sign: {0}': ['Signe\u00a0: {0}', 'Знак: {0}'],
  'Feast': ['Fête', 'Праздник'],
  'Birthday': ['Anniversaire', 'День рождения'],
  'On this day': ['Ce jour-là', 'В этот день'],
  'Meridia of the day': ['Méryde du jour', 'Меридия дня'],
  'Story of the day': ['Histoire du jour', 'История дня'],
  'Domain: {0}': ['Domaine\u00a0: {0}', 'Чем ведает: {0}'],
  'and': ['et', 'и'],
  'From Ankama': ['Vient d\'Ankama', 'Из материалов Ankama'],
  'From a fan wiki, not from Ankama': ['Vient d\'un wiki de fans, pas d\'Ankama', 'Из фанатской вики, не от Ankama'],
  'Source:': ['Source\u00a0:', 'Источник:'],
  'Year {0}': ['An {0}', '{0} год'],
  'Year unknown': ['Année inconnue', 'Год неизвестен'],
  'Ankama\'s page of this day': ['La page d\'Ankama pour ce jour', 'Страница этого дня на сайте Ankama'],
  'Moving feasts': ['Fêtes mobiles', 'Переходящие праздники'],
  'These change their day every year.': ['Leur jour change chaque année.', 'Каждый год они выпадают на разные дни.'],
  'In {0} on {1}': ['En {0}, le {1}', 'В {0} году: {1}'],
  'This is from {0}, when {1} fell on this day. It can differ in other years.': ['Ceci date de {0}, quand {1} tombait ce jour-là. Cela peut changer les autres années.', 'Так было в {0} году, когда на этот день выпал праздник {1}. В другие годы может быть иначе.'],
  'Our calendar has no such day.': ['Notre calendrier n\'a pas ce jour.', 'В нашем календаре такого дня нет.'],
  'Our calendar has this day only every fourth year.': ['Notre calendrier n\'a ce jour que tous les quatre ans.', 'В нашем календаре этот день бывает раз в четыре года.'],
  'We know nothing about this day yet.': ['Nous ne savons encore rien de ce jour.', 'Об этом дне пока ничего не известно.'],
  'The notes themselves are in English.': ['Les notes elles-mêmes sont en anglais.', 'Сами заметки на английском.'],
  'Reading the notes…': ['Lecture des notes…', 'Читаю заметки…'],
  'Not shown, because a note is missing or has changed: {0}': ['Non affiché, car une note manque ou a changé\u00a0: {0}', 'Не показано, потому что заметка пропала или изменилась: {0}'],
  'days': ['les jours', 'дни'],
  'feasts': ['les fêtes', 'праздники'],
  'birthdays': ['les anniversaires', 'дни рождения'],
  'Protectors and star signs': ['les Protecteurs et les signes', 'хранители и знаки'],
  '{0} of {1}': ['{0} sur {1}', '{0} из {1}'],
  'Next': ['Suivant', 'Далее'],
  'Back': ['Retour', 'Назад'],
  'Stop the tour': ['Arrêter la visite', 'Закончить экскурсию'],
  'Start exploring': ['Commencer à explorer', 'Начать исследовать'],
  'One month at a time': ['Un mois à la fois', 'Месяц за месяцем'],
  'The year of the World of Twelve has twelve months, like ours. Change the month with the arrows or choose it from the list.': ['L\'année du Monde des Douze a douze mois, comme la nôtre. Changez de mois avec les flèches ou choisissez-le dans la liste.', 'В году Мира Двенадцати двенадцать месяцев, как и у нас. Листайте их стрелками или выберите в списке.'],
  'Pick a day': ['Choisissez un jour', 'Выберите день'],
  'Small icons show a feast, a birthday or something that happened. The words below explain them.': ['De petites icônes montrent une fête, un anniversaire ou un événement. La légende est juste en dessous.', 'Значки показывают праздник, день рождения или событие. Что они значат, написано ниже.'],
  'Everything about the day': ['Tout sur ce jour', 'Всё об этом дне'],
  'Click a name to open its note.': ['Cliquez sur un nom pour ouvrir sa note.', 'Нажмите на имя, чтобы открыть заметку.'],
  'How sure is a birthday?': ['Un anniversaire est-il sûr\u00a0?', 'Насколько точен день рождения?'],
  'Each one says if it comes from Ankama or only from a fan wiki.': ['Chacun indique s\'il vient d\'Ankama ou seulement d\'un wiki de fans.', 'У каждого указано, взят он из материалов Ankama или только из фанатской вики.'],
  'Back to today': ['Revenir à aujourd\'hui', 'Вернуться к сегодняшнему дню'],
  'Today shows what day it is in the World of Twelve. That is all: enjoy the calendar!': ['Aujourd\'hui montre quel jour il est dans le Monde des Douze. C\'est tout\u00a0: bonne visite\u00a0!', 'Кнопка «Сегодня» показывает, какой сейчас день в Мире Двенадцати. Вот и всё, приятного чтения!'],
};

/* ------------------------------------------------------------------ Logic */

const NOTES = {
  almanax: 'Transcriptions/Documents/Almanax - Every Day of the Year.md',
  birthdays: 'Phenomena/Birthdays/Birthdays.md',
  months: 'Phenomena/Calendar of the Twelve/Calendar of the Twelve.md',
};
/** What is left out when a table cannot be read. */
const NOTE_NAMES = { days: 'days', feasts: 'feasts', birthdays: 'birthdays', months: 'Protectors and star signs' };
const MONTHS = ['Javian', 'Flovor', 'Martalo', 'Aperirel', 'Maysial', 'Junssidor', 'Jullier', 'Frauguctor', 'Septangel', 'Octolliard', 'Novamaire', 'Descendre'];
/** The French names, as the game writes them. For Russian only two names are known, so the others are not guessed. */
const MONTHS_FR = ['Javian', 'Flovor', 'Martalo', 'Aperirel', 'Maisial', 'Juinssidor', 'Joullier', 'Fraouctor', 'Septange', 'Octolliard', 'Novamaire', 'Descendre'];
const LENGTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const LINK = /\[\[([^\]|\\#]+)(?:#[^\]|\\]*)?(?:\\?\|([^\]]*))?\]\]/g;

const asText = v => Array.isArray(v) ? v.flat(9).join(', ') : v === null || v === undefined ? '' : String(v).trim();
const baseName = path => path.split('/').pop().replace(/\.md$/, '');
const monthName = m => (lang === 'fr' ? MONTHS_FR : MONTHS)[m - 1];
const dayName = (d, m) => `${d} ${monthName(m)}`;

/** Splits text into plain text, links to notes and links to web pages. */
function tokens(text) {
  const out = [];
  const plain = s => {
    s = s.replace(/[`*]/g, '').replace(/\\\|/g, '|');
    if (!s) return;
    const last = out[out.length - 1];
    if (last && last.t === 'text') last.text += s; else out.push({ t: 'text', text: s });
  };
  const any = new RegExp(LINK.source + '|\\[([^\\]]*)\\]\\(((?:[^()\\s]|\\([^()]*\\))+)\\)', 'g');
  let at = 0;
  text = asText(text);
  for (const m of text.matchAll(any)) {
    plain(text.slice(at, m.index));
    if (m[1]) out.push({ t: 'note', text: (m[2] || m[1]).trim(), to: m[1].trim().split('/').pop() });
    else if (/^https?:\/\//i.test(m[4])) out.push({ t: 'web', text: m[3], to: m[4] });
    else plain(m[3]);
    at = m.index + m[0].length;
  }
  plain(text.slice(at));
  return out;
}

/** "3 August" for the day 3/8, or nothing when our calendar has no such day. */
function realDay(d, m) {
  if (d > LENGTH[m - 1] + (m === 2 ? 1 : 0)) return '';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, m - 1, d)));
}
const realMonth = m => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, m - 1, 1)));

const monthOf = word => MONTHS.findIndex(n => n.toLowerCase() === word.toLowerCase().replace(/^septange$/i, 'septangel')) + 1;
const DAY = new RegExp(`(eve of )?\\b(?:(\\d{1,2}) (${MONTHS.join('|')}|Septange)|(${MONTHS.join('|')}|Septange) (\\d{1,2}))\\b`, 'gi');
const dayOf = date => ({ d: date.getDate(), m: date.getMonth() + 1 });
const turn = (m, by) => (m - 1 + by + 12) % 12 + 1;

/** The days that a text is sure about. Words in brackets and after a semicolon hold other versions. */
function findDays(text) {
  const out = [];
  const sure = asText(text).replace(/\([^)]*\)/g, '').replace(/;.*/, '');
  for (const m of sure.matchAll(DAY)) {
    const at = { d: Number(m[2] || m[5]), m: monthOf(m[3] || m[4]) };
    if (!at.d) continue;
    if (m[1] && --at.d < 1) { at.m = turn(at.m, -1); at.d = LENGTH[at.m - 1]; }
    out.push(at);
  }
  return out;
}

/** The year that stands beside the day, or null. */
function yearIn(text) {
  const rest = asText(text).replace(/\([^)]*\)/g, '').replace(/;.*/, '').replace(DAY, ' ').match(/-?\d+/);
  return rest ? Number(rest[0]) : null;
}

/** The rows of the first table that has these columns, as { column: cell }. Null when there is no such table. */
function table(text, columns) {
  const cells = line => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim());
  const lines = asText(text).replace(/\r/g, '').split('\n');
  const head = lines.findIndex(l => l.startsWith('|') && columns.every(c => cells(l).includes(c)));
  if (head < 0) return null;
  const names = cells(lines[head]);
  const rows = [];
  for (let i = head + 2; i < lines.length && lines[i].startsWith('|'); i++) {
    const row = cells(lines[i]);
    rows.push(Object.fromEntries(names.map((n, k) => [n, row[k] || ''])));
  }
  return rows;
}

/** "None on the English page" and "Unknown" are not names. */
const realName = text => /^(none\b|unknown$)/i.test(text) ? '' : text;
const feastName = f => (lang === 'fr' ? f.fr || f.en : f.en || f.fr);

/** The dated facts of an event note: [{ d, m, year, what }]. */
function datedFacts(text) {
  const part = asText(text).replace(/\r/g, '').split(/^## Facts[ ]*$/m)[1];
  const out = [];
  for (const row of part ? table(part.split(/^## /m)[0], ['What', 'When']) || [] : []) {
    const days = findDays(row.When);
    if (days.length !== 1) continue;
    out.push({ ...days[0], year: yearIn(row.When), what: row.What });
  }
  return out;
}

/** Puts all notes together. A part that cannot be read is left out and named in "missing". */
function buildCalendar({ almanax, birthdays, months, events }) {
  const missing = [];
  const need = (key, rows) => { if (!rows || !rows.length) { missing.push(key); return []; } return rows; };
  const book = new Map(); // "d/m" -> day
  const month = MONTHS.map(() => ({ moving: [], protector: '', extra: 0 }));
  const at = (d, m) => {
    const key = d + '/' + m;
    if (!book.has(key)) book.set(key, { d, m, meridia: '', domain: '', story: '', page: '', feasts: [], births: [], events: [], rare: d <= LENGTH[m - 1] ? '' : m === 2 && d === 29 ? 'leap' : 'none' });
    if (d > LENGTH[m - 1]) month[m - 1].extra = Math.max(month[m - 1].extra, d);
    return book.get(key);
  };

  const days = [];
  for (const part of asText(almanax).replace(/\r/g, '').split(/^### /m).slice(1)) {
    const m = monthOf(part.split('\n')[0].trim());
    if (m) for (const row of table(part, ['Day', 'Meridia', 'Of what', 'Story of the day']) || []) days.push([m, row]);
  }
  for (const [m, row] of need('days', days)) {
    const cell = row.Day.match(/^\[(\d+)\]\(([^)]+)\)|^(\d+)/);
    if (cell) Object.assign(at(Number(cell[1] || cell[3]), m), { meridia: row.Meridia, domain: row['Of what'], story: row['Story of the day'], page: cell[2] || '' });
  }

  for (const row of need('feasts', table(almanax, ['Day', 'English name', 'French name', 'Why it is a feast']))) {
    const [on] = findDays(row.Day);
    if (!on) continue;
    const feast = { en: realName(row['English name']), fr: realName(row['French name']), why: row['Why it is a feast'] };
    if (/^moving/i.test(row.Day)) {
      Object.assign(feast, on, { year: Number((row.Day.match(/\b\d{4}\b/) || [])[0]) || null });
      month[on.m - 1].moving.push(feast);
      at(on.d, on.m).moved = feast;
    } else at(on.d, on.m).feasts.push(feast);
  }

  for (const row of need('birthdays', table(birthdays, ['Day in the World of Twelve', 'Who', 'Status', 'Source']))) {
    const [on] = findDays(row['Day in the World of Twelve']);
    if (on) at(on.d, on.m).births.push({ who: row.Who, official: row.Status === 'official', source: row.Source, more: row['Good to know'] || '' });
  }

  const signs = [];
  for (const row of need('months', table(months, ['Month', 'The Protector', 'Who', 'Sign', 'Days of the sign']))) {
    const m = monthOf(row.Month);
    if (!m) continue;
    month[m - 1].protector = row.Who;
    const [from, to] = findDays(row['Days of the sign']);
    if (from && to) signs.push({ name: row.Sign, from: from.m * 100 + from.d, to: to.m * 100 + to.d });
  }

  const told = new Set();
  const put = (on, year, name, what) => {
    const day = at(on.d, on.m);
    const born = !what && /^birth of /i.test(name) && day.births.some(b => tokens(b.who).some(t => t.t === 'note' && name.includes(t.to)));
    if (!born) day.events.push({ year, name, what });
  };
  for (const { name, fm } of events) {
    const on = findDays(fm.when);
    if (fm.precision !== 'exact' || on.length !== 1) continue;
    const sort = asText(fm.sort_year); // its decimals only put events of one year in order
    const year = yearIn(fm.when) ?? (sort && Number.isFinite(Number(sort)) ? Math.floor(Number(sort)) : null);
    told.add(`${on[0].d}/${on[0].m}/${year}`);
    put(on[0], year, name, '');
  }
  for (const { name, fm, text } of events) {
    const own = findDays(fm.when); // the note itself speaks of this day already, or is not sure about it
    for (const f of datedFacts(text)) {
      if (!told.has(`${f.d}/${f.m}/${f.year}`) && !own.some(o => o.d === f.d && o.m === f.m)) put(f, f.year, name, f.what);
    }
  }
  for (const day of book.values()) day.events.sort((a, b) => (a.year ?? 1e9) - (b.year ?? 1e9));

  return {
    missing,
    month: m => ({ ...month[m - 1], days: Math.max(LENGTH[m - 1], month[m - 1].extra) }),
    day: at,
    all: () => [...book.values()],
    signOf(d, m) {
      const n = m * 100 + d;
      const sign = signs.find(s => s.from <= s.to ? n >= s.from && n <= s.to : n >= s.from || n <= s.to);
      return sign ? sign.name : '';
    },
  };
}

/* >>> The search of the lore plugins. The same lines stand in all eight, so a name is found by the same rules everywhere. */

const plainKeys = new Map();
/** Letters and numbers only: "Xélor's" and "xelor s" are the same, and so are "Ёж" and "еж". */
function plainKey(text) {
  if (!plainKeys.has(text)) plainKeys.set(text, asText(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^\p{L}\p{N}]+/gu, ' ').trim());
  return plainKeys.get(text);
}

/** How many slips lie between two words, up to `most`: a wrong, a missing or an extra letter, or two that changed places. */
function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let older = [], old = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const now = [i];
    for (let j = 1; j <= b.length; j++) {
      now[j] = Math.min(old[j] + 1, now[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) now[j] = Math.min(now[j], older[j - 2] + 1);
    }
    if (Math.min(...now) > most) return most + 1;
    older = old;
    old = now;
  }
  return Math.min(old[b.length], most + 1);
}

/** The slips in a typed word, for the word of these that is nearest, or 9. Short words and numbers must be right. */
function nearestWord(typed, words) {
  const most = /\d/.test(typed) || typed.length < 4 ? 0 : typed.length < 8 ? 1 : 2;
  let best = 9;
  for (const w of words) {
    if (w.startsWith(typed)) return 0;
    if (!most) continue;
    best = Math.min(best, slips(typed, w, most), w.length > typed.length ? slips(typed, w.slice(0, typed.length), most) : 9);
  }
  return best > most ? 9 : best;
}

/** How well a typed text fits one of the names: { rank, as }, or null. A lower rank is better. `loose` forgives slips. */
function fitNames(names, typed, loose = false) {
  const q = plainKey(typed), words = q.split(' ');
  if (!q) return null;
  let found = null;
  names.forEach((name, i) => {
    const k = plainKey(name), own = k.split(' ');
    let rank = k === q ? 0 : k.startsWith(q) ? 2 : (' ' + k).includes(' ' + q) ? 4 : words.every(w => own.some(o => o.startsWith(w))) ? 5 : k.includes(q) ? 6 : words.every(w => k.includes(w)) ? 7 : 99;
    if (rank === 99 && loose) {
      const off = words.map(w => nearestWord(w, own));
      if (!off.includes(9)) rank = 10 + off.reduce((a, b) => a + b, 0) + (words.length === own.length ? 0 : .3);
    }
    if (rank < 99 && (!found || rank + (i ? .5 : 0) < found.rank)) found = { rank: rank + (i ? .5 : 0), as: name };
  });
  return found;
}

/** The things with a fitting name, the best first: [{ item, rank, as, loose }]. Slips are only forgiven when nothing else fits. */
function findNamed(items, typed, namesOf, then = () => 0) {
  items = [...items]; // some lists can only be walked through once
  for (const loose of [false, true]) {
    const out = [];
    for (const item of items) { const fit = fitNames(namesOf(item), typed, loose); if (fit) out.push({ item, ...fit, loose }); }
    if (out.length) return out.sort((a, b) => a.rank - b.rank || then(a.item, b.item));
  }
  return [];
}

/** The things with every typed word somewhere in their text, in the order they had. Slips again only when nothing else fits. */
function siftBy(items, typed, textOf) {
  const words = plainKey(typed).split(' ').filter(Boolean);
  if (!words.length) return items;
  const strict = items.filter(x => { const k = plainKey(textOf(x)); return words.every(w => k.includes(w)); });
  return strict.length ? strict : items.filter(x => { const own = plainKey(textOf(x)).split(' '); return words.every(w => nearestWord(w, own) < 9); });
}
/* ---- One game at a time. Lore Home holds the choice, and every plugin asks here what belongs to it. ---- */

const GAMES = ['WAKFU', 'DOFUS', 'Waven'];
/** Works whose name does not say to which game they belong. Works of all games, such as Krosmaster, are left out on purpose. */
const WORLD_OF = {
  WAKFU: ['Boufbowl (comic)', 'Lance Dur (series)', 'Maskemane (comic)', 'Noximilien the Watchmaker (special)', 'Ogrest (manga)', 'Ogrest the Legend', 'One More Gate', 'Oropo Battle for the Eliacube', 'Remington (comic)', 'Shak Shaka', 'Goultard Bazar'],
  DOFUS: ['Eliocalypse - L\'enfant lumiere', 'Goultard Bazar', 'Goultard the Barbarian', 'Hyrkul le tendancieux', 'Julith & Jahash', 'MaxiMini', 'Pandala (comic)', 'The Chronicles of Ecaron', 'Trool Park', 'Welsh & Shedar'],
  Waven: ['Lance Dur (series)'],
};

/** The game the reader picked, or '' for all of them. */
function chosenGame(app) {
  const game = app.loadLocalStorage && app.loadLocalStorage('lore-game');
  return GAMES.includes(game) ? game : '';
}

/** The games a text names. The names of the ages do not count: "Era of Wakfu" is a time, not the game. */
function gamesNamed(text) {
  const words = [text].flat(3).map(v => v == null ? '' : String(v)).join(' | ').replace(/\b(age|era) of (the )?(wakfu|dofus|waven)\b/gi, '');
  return GAMES.filter(g => new RegExp(g, 'i').test(words) || WORLD_OF[g].some(work => words.includes(work)));
}

/** The games a note belongs to: what its properties say, else the works it links to, else the age it is about. */
function gamesOf(app, file, deep = true) {
  const { metadataCache: mc } = app;
  const fm = (mc.getFileCache(file) || {}).frontmatter || {};
  const age = String(fm.era || '');
  const byAge = /creation|primitive/i.test(age) ? GAMES : [/dofus/i.test(age) && 'DOFUS', /wakfu/i.test(age) && 'WAKFU', (/waven/i.test(age) || Number(fm.sort_year) >= 1000) && 'Waven'].filter(Boolean);
  const linked = () => gamesNamed(Object.keys((mc.resolvedLinks || {})[file.path] || {}).filter(p => p.startsWith('Sources/')).map(p => p.split('/').pop().slice(0, -3)));
  const one = (...lists) => [...new Set(lists.flat())];
  switch (fm.type) {
    case 'quest': case 'item': case 'spells': case 'map': case 'transcription': return gamesNamed(fm.work);
    case 'version-change': return gamesNamed(fm.game);
    case 'source': return gamesNamed(file.basename);
    case 'creator': case 'company': return one(gamesNamed(fm.works), linked());
    case 'event': return one(byAge, gamesNamed([file.basename, fm.source, fm.first_seen]), linked()); // the beginning belongs to all
    case 'conflict': case 'statement': case 'community': {
      const about = deep ? [fm.about].flat(2).map(a => String(a || '').match(/\[\[([^\]|#]+)/)).filter(Boolean).map(m => mc.getFirstLinkpathDest(m[1], file.path)).filter(Boolean) : [];
      return one(linked(), ...about.map(f => gamesOf(app, f, false)));
    }
  }
  const shown = ((mc.getFileCache(file) || {}).embeds || []).map(e => (String(e.link).match(/ - (WAKFU|DOFUS|Waven) (?:model|dialogue)/) || [])[1]).filter(Boolean); // a picture out of that game
  const met = value => value && !['not checked', 'not named'].includes(String(value));
  const said = one(met(fm.in_wakfu) ? ['WAKFU'] : [], met(fm.in_dofus) ? ['DOFUS'] : [], shown, gamesNamed(fm.first_seen));
  if (said.length) return said;
  const cited = linked();
  if (cited.length || !deep) return cited.length ? cited : byAge;
  const told = Object.keys(mc.resolvedLinks || {}).filter(p => /^(Quests|Items|Spells|Transcriptions)\//.test(p) && mc.resolvedLinks[p][file.path]).map(p => app.vault.getFileByPath && app.vault.getFileByPath(p)).filter(Boolean);
  return one(byAge, ...told.map(f => gamesOf(app, f, false))); // the quests and scenes that speak of it
}

/** No big movements: the reader picked the light mode on the home page, or the device asks for it. */
const isCalm = doc => doc.body.classList.contains('lore-light') || doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Only the notes of the picked game, or all of them. */
function ofGame(app, files) {
  const game = chosenGame(app);
  return game ? files.filter(file => gamesOf(app, file).includes(game)) : files;
}

/* ---- The line that fills while the notes are read. No numbers and no text, a screen reader hears what it is. ---- */

/** Fills the line up to this share, from 0 to 1. It never goes back. */
function fillLine(view, share) {
  if (!view.lineEl || !view.lineEl.isConnected) {
    view.lineEl = view.contentEl.createDiv({ cls: 'lore-load', attr: { role: 'progressbar', 'aria-label': tr('Reading the notes…'), 'aria-valuemin': '0', 'aria-valuemax': '100' } });
    view.lineEl.createDiv({ cls: 'lore-load-part' });
  }
  view.lineAt = Math.max(view.lineAt || 0, Math.min(share, 1));
  view.lineEl.setAttribute('aria-valuenow', String(Math.round(view.lineAt * 100)));
  view.lineEl.firstElementChild.style.transform = `scaleX(${view.lineAt})`;
}

function endLine(view) {
  if (view.lineEl) view.lineEl.remove();
  view.lineEl = null;
  view.lineAt = 0;
}

/** How many of the notes Obsidian knows already, from 0 to 1. Before the window stands, it has not even counted them. */
function shareKnown(app) {
  const files = app.vault.getMarkdownFiles();
  if (app.workspace.layoutReady === false) return Math.min(files.length ? files.filter(f => app.metadataCache.getFileCache(f)).length / files.length : 0, .99);
  return files.length ? files.filter(f => app.metadataCache.getFileCache(f)).length / files.length : 1;
}

/** Waits until Obsidian knows every note. `most` is the part of the line this fills, when the plugin has more to read afterwards. */
async function waitForNotes(view, most = 1) {
  if (view.notesKnown) return;
  let share = shareKnown(view.app), last = -1, still = 0;
  while (share < 1 && still < 60) { // a file that can never be read must not hold the page for more than some seconds
    fillLine(view, share * most);
    still = share === last ? still + 1 : 0;
    last = share;
    await new Promise(done => window.setTimeout(done, 80));
    if (!view.contentEl.isConnected) break; // the tab was closed
    share = shareKnown(view.app);
  }
  view.notesKnown = true;
}
/* <<< */

/** What can be found in the calendar: { d, m, text, names }. `other`: every name of a person in the other languages. */
function daysToFind(cal, other = () => []) {
  const flat = text => tokens(text).map(t => t.text).join('');
  const out = [];
  for (const day of cal.all()) {
    const add = (text, ...names) => { if (text) out.push({ d: day.d, m: day.m, text, names: [text, ...names].filter(Boolean) }); };
    add(dayName(day.d, day.m), `${day.d} ${MONTHS[day.m - 1]}`, `${MONTHS[day.m - 1]} ${day.d}`, realDay(day.d, day.m));
    for (const f of day.feasts) add(flat(feastName(f)), flat(f.en), flat(f.fr));
    if (day.moved) add(flat(feastName(day.moved)), flat(day.moved.en), flat(day.moved.fr)); // a feast whose day moves from year to year
    for (const b of day.births) add(flat(b.who), ...tokens(b.who).filter(t => t.t === 'note').flatMap(t => other(t.to)));
    for (const e of day.events) add(e.what ? flat(e.what) : e.name, e.name, ...other(e.name));
    if (day.meridia) add(flat(day.meridia) + (day.domain ? `, ${flat(day.domain)}` : ''));
    if (day.story) add(flat(day.story));
  }
  return out;
}

/** The days that fit, each day once, the best first. */
function search(list, typed, max = 12) {
  const seen = new Set();
  return findNamed(list, typed, x => x.names).map(x => x.item).filter(x => !seen.has(x.d + '/' + x.m) && seen.add(x.d + '/' + x.m)).slice(0, max);
}

/** Which small signs a day gets. */
const marksOf = day => [day.feasts.length && 'feast', day.births.length && 'birth', day.events.length && 'event'].filter(Boolean);

const logic = { daysToFind, search, WORDS, NOTES, NOTE_NAMES, tr, speak: code => { lang = code; }, tokens, table, findDays, feastName, realDay, monthName, dayOf, turn, buildCalendar, marksOf };

/* ------------------------------------------------------------------ Screen */

const VIEW = 'lore-calendar';
const MARK = { feast: ['party-popper', 'Feast'], birth: ['cake', 'Birthday'], event: ['history', 'On this day'] };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

class CalendarView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.cal = null;
    this.at = dayOf(new Date()); // the day that is shown
    this.tour = null;            // { steps, at, home } while the reader is shown around
  }

  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore calendar'); }
  getIcon() { return 'calendar-days'; }

  async onOpen() {
    this.build();
    this.draw();
    const reload = debounce(() => this.load_(), 800, true);
    const mc = this.app.metadataCache;
    const ours = f => f && (Object.values(NOTES).includes(f.path) || f.path.startsWith('Events/'));
    this.registerEvent(mc.on('changed', f => { if (ours(f)) reload(); }));
    this.registerEvent(mc.on('deleted', f => { if (ours(f)) reload(); }));
    this.registerEvent(mc.on('resolved', reload));
    this.registerEvent(this.app.vault.on('rename', reload));
    await this.load_();
  }

  async onClose() { this.run = (this.run || 0) + 1; }

  /* ---- reading the vault ---- */

  async load_() {
    const { metadataCache: mc, vault } = this.app;
    const run = this.run = (this.run || 0) + 1;
    this.reading = true; // until this is over, show() waits: the notes here may still be those of another game
    await waitForNotes(this);
    if (run !== this.run) return; // a newer reading has started
    const read = async path => { const f = vault.getFileByPath ? vault.getFileByPath(path) : vault.getAbstractFileByPath(path); return f ? vault.cachedRead(f) : null; };
    const [almanax, birthdays, months] = await Promise.all([read(NOTES.almanax), read(NOTES.birthdays), read(NOTES.months)]);
    const events = await Promise.all(ofGame(this.app, vault.getMarkdownFiles()).filter(f => f.path.startsWith('Events/')).sort((a, b) => a.path < b.path ? -1 : 1)
      .map(async f => ({ name: baseName(f.path), fm: (mc.getFileCache(f) || {}).frontmatter || {}, text: await vault.cachedRead(f) })));
    if (run !== this.run) return;
    endLine(this);
    const mark = JSON.stringify([chosenGame(this.app), almanax, birthdays, months, events]);
    this.reading = false;
    if (mark !== this.mark) {
      this.mark = mark;
      this.cal = buildCalendar({ almanax, birthdays, months, events });
      const theirs = b => { const files = tokens(b.who).filter(t => t.t === 'note').map(t => mc.getFirstLinkpathDest(t.to, NOTES.birthdays)).filter(Boolean); return !files.length || ofGame(this.app, files).length; };
      if (chosenGame(this.app)) for (const day of this.cal.all()) day.births = day.births.filter(theirs);
      this.redraw();
    }
    const spot = this.wantedSpot; // another plugin sent the reader here before the notes were read
    if (spot) { this.wantedSpot = ''; this.show(spot); }
  }

  /* ---- moving around ---- */

  /** Shows a day. The keyboard follows it into the grid when it came from there. */
  go(d, m, focus = false) {
    const days = this.cal ? this.cal.month(m).days : LENGTH[m - 1];
    const was = this.at;
    this.at = { d: clamp(d, 1, days), m };
    if (was.m !== m) this.way = (m - was.m + 12) % 12 <= 6 ? ' is-later' : ' is-earlier'; // the shorter way through the year
    this.fresh = was.m !== m || was.d !== this.at.d;
    this.draw();
    this.way = '';
    this.fresh = false;
    if (focus) { const b = this.main.querySelector('.lc-day[aria-pressed="true"]'); if (b) b.focus(); }
  }

  /** The row under a card: the same thing in the other lore plugins, the way back, and the bookmark. Lore Home draws it. */
  seeIn(el, path, key = path, label = '', only = null) { this.app.workspace.trigger('lore-places', { el, path, key, label, only, view: VIEW }); }

  /** Another lore plugin sends the reader to a day: "day:31/12", or the note of an event with a known day. */
  show(key) {
    if (!this.cal || this.reading) { this.wantedSpot = key; return; }
    const file = this.app.vault.getFileByPath(key);
    const fm = file && (this.app.metadataCache.getFileCache(file) || {}).frontmatter;
    const at = key.startsWith('day:') ? key.slice(4).split('/').map(Number) : fm && findDays(fm.when).map(x => [x.d, x.m])[0];
    if (at) this.go(at[0], at[1]);
  }

  move(by) {
    let { d, m } = this.at;
    d += by;
    if (d < 1) { m = turn(m, -1); d += this.cal.month(m).days; }
    else if (d > this.cal.month(m).days) { d -= this.cal.month(m).days; m = turn(m, 1); }
    this.go(d, m, true);
  }

  /* ---- drawing ---- */

  build() {
    const root = this.contentEl;
    root.empty();
    root.addClass('lore-calendar');
    root.toggleClass('is-ru', lang === 'ru');
    this.bar = root.createDiv({ cls: 'lc-bar' });
    const bar = this.bar.createDiv({ cls: 'lc-bar-left' });
    const pick = this.pickEl = bar.createDiv({ cls: 'lc-pick lore-joined' });
    const arrow = (icon, label, by) => {
      const b = pick.createEl('button', { cls: 'lc-arrow is-square', attr: { 'aria-label': label } });
      setIcon(b, icon);
      b.onclick = () => this.go(this.at.d, turn(this.at.m, by));
    };
    arrow('chevron-left', tr('Previous month'), -1);
    this.select = pick.createEl('select', { cls: 'dropdown', attr: { 'aria-label': tr('Month') } });
    MONTHS.forEach((name, i) => this.select.createEl('option', { value: String(i + 1), text: `${monthName(i + 1)} (${realMonth(i + 1)})` }));
    this.select.onchange = () => this.go(this.at.d, Number(this.select.value));
    arrow('chevron-right', tr('Next month'), 1);
    this.todayBtn = bar.createEl('button', { cls: 'lc-main', text: tr('Today') });
    this.todayBtn.onclick = () => { const t = dayOf(new Date()); this.go(t.d, t.m); };
    this.drawFind(bar.createDiv({ cls: 'lc-find' }));
    this.aroundBtn = helpCorner(this.bar, this.app, 'lc', () => this.startTour());
    this.main = root.createDiv({ cls: 'lc-page' });
    this.hearEl = root.createDiv({ cls: 'lc-hear', attr: { role: 'status' } }); // for screen readers
    this.tourEl = root.createDiv({ cls: 'lc-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  /** The search: a day, a feast, a birthday, an event or the story of a day. */
  drawFind(box) {
    const input = box.createEl('input', { type: 'search', placeholder: tr('Find a day, a feast or a person'), attr: { 'aria-label': tr('Find a day, a feast or a person'), role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': 'lc-results', spellcheck: 'false' } });
    const list = box.createDiv({ cls: 'lc-results', attr: { id: 'lc-results', role: 'listbox' } });
    let found = [], on = 0;
    const close = () => { found = []; list.hide(); input.setAttr('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const choose = x => { input.value = ''; close(); this.go(x.d, x.m); };
    const paint = () => {
      list.empty();
      list.show();
      input.setAttr('aria-expanded', 'true');
      if (!found.length) return list.createDiv({ cls: 'lc-none', text: tr('Nothing in the calendar fits.') });
      found.forEach((x, i) => {
        const row = list.createDiv({ cls: 'lc-result' + (i === on ? ' is-on' : ''), attr: { role: 'option', id: 'lc-result-' + i, 'aria-selected': String(i === on) } });
        const day = dayName(x.d, x.m);
        row.createEl('strong', { text: day });
        if (x.text !== day) row.createEl('small', { text: x.text });
        row.onmousedown = ev => { ev.preventDefault(); choose(x); };
      });
      input.setAttr('aria-activedescendant', 'lc-result-' + on);
      list.children[on].scrollIntoView({ block: 'nearest' });
    };
    close();
    input.oninput = () => {
      on = 0;
      if (!this.cal || !plainKey(input.value)) return close();
      const { metadataCache: mc } = this.app;
      const others = name => {
        const file = mc.getFirstLinkpathDest(name, ''), fm = (file && mc.getFileCache(file) || {}).frontmatter || {};
        return [fm.name_en, fm.name_fr, fm.name_ru, fm.aliases].flat(9).flatMap(n => asText(n).split(' / ')).filter(Boolean);
      };
      found = search(daysToFind(this.cal, others), input.value);
      paint();
    };
    input.onkeydown = ev => {
      if (ev.key === 'Escape') close();
      else if (ev.key === 'Enter' && found[on]) choose(found[on]);
      else if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && found.length) { on = (on + (ev.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length; paint(); }
      else return;
      ev.preventDefault();
    };
    input.onblur = close;
  }

  /** Draws everything again in the language that was picked. */
  speak() {
    const had = this.bar.contains(this.bar.ownerDocument.activeElement);
    if (this.tour) { this.at = this.tour.home; this.tour = null; this.app.workspace.trigger('lore-tour'); }
    this.build();
    this.draw();
    if (this.leaf.updateHeader) this.leaf.updateHeader(); // the title of the tab
    if (this.titleEl) this.titleEl.setText(this.getDisplayText());
    if (had) { const b = this.contentEl.querySelector('.lc-langs [aria-pressed="true"]'); if (b) b.focus(); }
  }

  /** Draws again after a change in the notes, and leaves the reader where they were. */
  redraw() {
    const top = this.main.scrollTop;
    const inGrid = this.main.contains(this.main.ownerDocument.activeElement);
    this.go(this.at.d, this.at.m, inGrid);
    this.main.scrollTop = top;
    if (this.tour) this.placeTour();
  }

  draw() {
    const { d, m } = this.at;
    const main = this.main;
    const top = main.scrollTop;
    main.empty();
    this.select.value = String(m);
    this.aroundBtn.disabled = !this.cal;
    const inner = main.createDiv({ cls: 'lc-inner' });
    if (!this.cal) return; // until then the loading line stands here
    if (this.cal.missing.length) inner.createEl('p', { cls: 'lc-warn', text: tr('Not shown, because a note is missing or has changed: {0}', this.cal.missing.map(k => tr(NOTE_NAMES[k])).join(', ')) });
    const month = this.cal.month(m);
    const left = inner.createDiv({ cls: 'lc-month' + (this.way || '') });
    left.createEl('h2', { text: monthName(m) }).createSpan({ cls: 'lc-soft', text: ' ' + realMonth(m) });
    if (month.protector) this.rich(left.createEl('p', { cls: 'lc-soft', text: tr('Protector of the month:') + ' ' }), month.protector);
    this.drawGrid(left, month);
    const key = left.createDiv({ cls: 'lc-key lc-soft' });
    for (const k in MARK) { const one = key.createSpan(); this.drawIcon(one, MARK[k][0], 'is-' + k); one.appendText(tr(MARK[k][1])); }
    if (month.moving.length) {
      left.createEl('h3', { text: tr('Moving feasts') });
      left.createEl('p', { cls: 'lc-soft', text: tr('These change their day every year.') });
      for (const f of month.moving) {
        const p = left.createEl('p');
        this.rich(p.createEl('strong'), feastName(f));
        p.createEl('br');
        this.rich(p, f.why);
        if (f.year) { p.createEl('br'); p.createSpan({ cls: 'lc-soft', text: tr('In {0} on {1}', f.year, dayName(f.d, f.m)) }); }
      }
    }
    this.drawDay(inner.createDiv({ cls: 'lc-card' + (this.fresh ? ' is-new' : '') }), this.cal.day(d, m));
    main.scrollTop = top;
    this.hearEl.setText(dayName(d, m));
  }

  drawGrid(parent, month) {
    const { d, m } = this.at;
    const now = dayOf(new Date());
    const grid = parent.createDiv({ cls: 'lc-grid', attr: { role: 'group', 'aria-label': monthName(m) } });
    for (let n = 1; n <= month.days; n++) {
      const day = this.cal.day(n, m);
      const marks = marksOf(day);
      const today = n === now.d && m === now.m;
      const label = [dayName(n, m), today && tr('today'), ...marks.map(k => tr(MARK[k][1]))].filter(Boolean).join(', ');
      const b = grid.createEl('button', { cls: 'lc-day' + (day.rare ? ' is-rare' : '') + (today ? ' is-today' : ''), attr: { 'aria-label': label, 'aria-pressed': String(n === d), tabindex: n === d ? '0' : '-1' } });
      b.createSpan({ text: String(n) });
      const row = b.createSpan({ cls: 'lc-marks' });
      for (const k of marks) this.drawIcon(row, MARK[k][0], 'is-' + k);
      b.onclick = () => this.go(n, m, true);
    }
    grid.onkeydown = ev => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return; // the browser's and Obsidian's own shortcuts
      const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key];
      if (by) this.move(by);
      else if (ev.key === 'Home') this.go(1, m, true);
      else if (ev.key === 'End') this.go(99, m, true);
      else if (ev.key === 'PageUp' || ev.key === 'PageDown') this.go(d, turn(m, ev.key === 'PageUp' ? -1 : 1), true);
      else return;
      ev.preventDefault();
    };
  }

  drawDay(card, day) {
    const { d, m } = day;
    card.createEl('h2', { text: dayName(d, m) });
    const sign = this.cal.signOf(d, m);
    const real = realDay(d, m);
    card.createEl('p', { cls: 'lc-soft', text: [real || tr('Our calendar has no such day.'), sign && tr('Star sign: {0}', sign)].filter(Boolean).join(real ? ' · ' : ' ') });
    if (day.rare === 'leap') card.createEl('p', { cls: 'lc-soft', text: tr('Our calendar has this day only every fourth year.') });
    this.seeIn(card, '', `day:${d}/${m}`, dayName(d, m));

    for (const f of day.feasts) {
      const box = this.part(card, 'feast');
      this.rich(box.createEl('p').createEl('strong'), feastName(f));
      this.rich(box.createEl('p'), f.why);
    }
    if (day.births.length) {
      const box = this.part(card, 'birth');
      for (const b of day.births) {
        const p = box.createEl('p');
        this.rich(p, b.who);
        p.createEl('br');
        p.createSpan({ cls: 'lc-trust' + (b.official ? ' is-official' : ''), text: b.official ? tr('From Ankama') : tr('From a fan wiki, not from Ankama') });
        if (b.more) this.rich(box.createEl('p', { cls: 'lc-soft' }), b.more);
        if (b.source) this.rich(box.createEl('p', { cls: 'lc-soft', text: tr('Source:') + ' ' }), b.source);
      }
    }
    if (day.events.length) {
      const box = this.part(card, 'event');
      for (const e of day.events) {
        const p = box.createEl('p');
        p.createSpan({ cls: 'lc-soft', text: e.year === null ? tr('Year unknown') : tr('Year {0}', e.year) });
        p.createEl('br');
        if (e.what) { this.rich(p, e.what); p.createEl('br'); }
        this.name(p, this.call(e.name), e.name);
        const file = this.app.metadataCache.getFirstLinkpathDest(e.name, '');
        if (file) this.seeIn(box, file.path, `day:${d}/${m}`, dayName(d, m), ['lore-timeline', 'lore-connections']);
      }
    }
    const from = day.moved;
    if (from && (day.meridia || day.story)) card.createEl('p', { cls: 'lc-note', text: tr('This is from {0}, when {1} fell on this day. It can differ in other years.', from.year || '?', feastName(from)) });
    if (day.meridia) {
      const box = this.part(card, '', 'sparkles', tr('Meridia of the day'));
      this.rich(box.createEl('p'), day.meridia);
      if (day.domain) box.createEl('p', { cls: 'lc-soft', text: tr('Domain: {0}', day.domain) });
    }
    if (day.story) this.rich(this.part(card, '', 'book-open', tr('Story of the day')).createEl('p'), day.story);
    if (!card.querySelector('.lc-part')) card.createEl('p', { text: tr('We know nothing about this day yet.') });
    const foot = card.createDiv({ cls: 'lc-foot' });
    if (day.page) this.web(foot, tr('Ankama\'s page of this day'), day.page);
    if (lang !== 'en') foot.createEl('p', { cls: 'lc-soft', text: tr('The notes themselves are in English.') });
  }

  /* ---- Show me around: a few short steps ---- */

  startTour() {
    const $ = sel => () => this.contentEl.querySelector(sel);
    // The fullest days show every part.
    let full = this.at, birth = null, most = -1;
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= this.cal.month(m).days; d++) {
      const day = this.cal.day(d, m);
      const n = marksOf(day).length * 2 + (day.story ? 1 : 0);
      if (n > most) { most = n; full = { d, m }; }
      if (!birth && day.births.length) birth = { d, m };
    }
    const show = at => () => { this.at = at; this.draw(); };
    const home = this.at;
    const steps = [
      [show(full), $('.lc-pick'), tr('One month at a time'), tr('The year of the World of Twelve has twelve months, like ours. Change the month with the arrows or choose it from the list.')],
      [show(full), $('.lc-grid'), tr('Pick a day'), tr('Small icons show a feast, a birthday or something that happened. The words below explain them.')],
      [show(full), $('.lc-card'), tr('Everything about the day'), tr('Click a name to open its note.')],
      birth && [show(birth), $('.lc-trust'), tr('How sure is a birthday?'), tr('Each one says if it comes from Ankama or only from a fan wiki.')],
      [show(home), () => this.todayBtn, tr('Back to today'), tr('Today shows what day it is in the World of Twelve. That is all: enjoy the calendar!')],
    ].filter(Boolean);
    this.tour = { steps, at: 0, home };
    this.bar.inert = this.main.inert = true; // the keyboard stays with the tour
    this.showStep();
  }

  showStep() {
    const { steps, at } = this.tour;
    this.app.workspace.trigger('lore-tour'); // Lore Home shows a stop button while a tour runs
    const [prepare, target, title, text] = steps[at];
    prepare();
    const part = target();
    if (part && this.main.contains(part)) part.scrollIntoView({ block: part.offsetHeight > this.main.clientHeight * .6 ? 'start' : 'center' });
    const el = this.tourEl;
    const from = this.spotEl && this.spotEl.isConnected ? this.spotEl.style.cssText : '';
    el.empty();
    el.show();
    this.spotEl = el.createDiv({ cls: 'lc-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'lc-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lc-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lc-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lc-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lc-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lc-main', text: last ? tr('Start exploring') : tr('Next') });
    next.onclick = () => last ? this.endTour() : go(1);
    if (at) buttons.createEl('button', { text: tr('Back') }).onclick = () => go(-1);
    if (!last) buttons.createEl('button', { text: tr('Stop the tour') }).onclick = () => this.endTour();
    this.placeTour();
    next.focus({ preventScroll: true });
  }

  /** Puts the light on the part this step is about, and the text where there is room. */
  placeTour() {
    const root = this.contentEl.getBoundingClientRect();
    const target = this.tour.steps[this.tour.at][1]();
    const b = target && target.getBoundingClientRect();
    const pad = 6, gap = 14;
    const x1 = b ? clamp(b.left - root.left - pad, 3, root.width - 3) : root.width / 2;
    const y1 = b ? clamp(b.top - root.top - pad, 3, root.height - 3) : root.height / 2;
    const x2 = b ? clamp(b.right - root.left + pad, 3, root.width - 3) : x1;
    const y2 = b ? clamp(b.bottom - root.top + pad, 3, root.height - 3) : y1;
    Object.assign(this.spotEl.style, { left: `${x1}px`, top: `${y1}px`, width: `${x2 - x1}px`, height: `${y2 - y1}px` });
    const w = this.bubbleEl.offsetWidth, h = this.bubbleEl.offsetHeight;
    const low = Math.max(8, root.height - h - 12);
    const top = root.height - y2 > h + gap ? y2 + gap : y1 > h + gap ? y1 - h - gap : low; // no room: stay low, inside
    Object.assign(this.bubbleEl.style, { left: `${clamp((x1 + x2 - w) / 2, 8, Math.max(8, root.width - w - 8))}px`, top: `${top}px` });
  }

  onResize() { if (this.tour) this.placeTour(); }

  endTour() {
    this.at = this.tour.home;
    this.tour = null;
    this.app.workspace.trigger('lore-tour');
    this.tourEl.empty();
    this.tourEl.hide();
    this.bar.inert = this.main.inert = false;
    this.main.scrollTop = 0;
    this.draw();
    this.aroundBtn.focus();
  }

  /* ---- small parts ---- */

  drawIcon(parent, name, cls = '') {
    setIcon(parent.createSpan({ cls: 'lc-icon ' + cls, attr: { 'aria-hidden': 'true' } }), name);
  }

  part(card, kind, icon = '', title = '') {
    const box = card.createDiv({ cls: 'lc-part' });
    const head = box.createEl('h3');
    this.drawIcon(head, icon || MARK[kind][0], kind && 'is-' + kind);
    head.appendText(title || tr(MARK[kind][1]));
    return box;
  }

  /** What a note is called in the reader's language. */
  call(name) {
    const file = this.app.metadataCache.getFirstLinkpathDest(name, '');
    const fm = file && (this.app.metadataCache.getFileCache(file) || {}).frontmatter;
    return fm && localName(fm) || name;
  }

  rich(parent, text) {
    const all = tokens(text);
    // A bare list of names is shown in the reader's language; inside an English sentence they stay as written.
    const bare = all.every(t => t.t === 'note' || t.t === 'text' && /^(\s|[,;.·]|\band\b)*$/.test(t.text));
    for (const t of all) {
      if (t.t === 'text') parent.appendText(bare ? t.text.replace(/\band\b/, tr('and')) : t.text);
      else if (t.t === 'web') this.web(parent, t.text, t.to);
      else this.name(parent, bare && t.text === t.to ? this.call(t.to) : t.text, t.to);
    }
    return parent;
  }

  web(parent, text, href) {
    return parent.createEl('a', { cls: 'external-link', text, href, attr: { target: '_blank', rel: 'noopener' } });
  }

  /** A name that has a note opens it. Any other name is plain text. */
  name(parent, text, link) {
    const file = this.app.metadataCache.getFirstLinkpathDest(link, '');
    if (!file) return parent.appendText(text);
    parent.createEl('button', { cls: 'lc-name', text, attr: { 'data-lore': file.path } }).onclick = () => this.app.workspace.openLinkText(file.path, '', 'tab');
  }
}

class LoreCalendar extends Plugin {
  async onload() {
    readLang(this.app);
    this.registerView(VIEW, leaf => new CalendarView(leaf, this));
    this.registerEvent(this.app.workspace.on('lore-language', code => this.speak(code)));
    this.registerEvent(this.app.workspace.on('lore-game', () => { for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.load_) leaf.view.load_(); }));
    this.addRibbonIcon('calendar-days', tr('Open lore calendar'), () => this.open());
    this.addCommand({ id: 'open', name: tr('Open lore calendar'), callback: () => this.open() });
  }

  /** Another language was picked, here or in another lore plugin. */
  speak(code) {
    lang = LANGS[code] ? code : 'en';
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.speak) leaf.view.speak();
  }

  async open() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW)[0];
    if (!leaf) {
      leaf = workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW, active: true });
    }
    await workspace.revealLeaf(leaf);
    if (workspace.setActiveLeaf) workspace.setActiveLeaf(leaf, { focus: true }); // to show a tab is not yet to work in it
  }
}

module.exports = LoreCalendar;
module.exports.logic = logic;

});
