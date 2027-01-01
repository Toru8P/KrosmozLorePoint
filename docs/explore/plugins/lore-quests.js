loreSite.plugin('lore-quests', (require, module) => {
'use strict';
/*
 * Lore Quests for the KrosmozLorePoint vault.
 *
 * Shows the quests of the games in the order of their story: the reason, what you are asked to do, what you get, who
 * and where. Everything is read live from the notes in Quests. This plugin holds no lore, never changes a note and never goes online.
 * The only thing it saves is the language you picked.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, debounce, setIcon } = obsidian;

const VIEW = 'lore-quests';
const ICON = 'scroll-text';
const OPEN = 'Open lore quests';

/* ------------------------------------------------------------------ Languages */

const LANGS = { en: 'English', fr: 'Français', ru: 'Русский' };
let lang = 'en';

/** Text in the reader's language. The English text is the key; {0}, {1} are filled in. */
function tr(key, ...values) {
  const found = WORDS[key];
  const text = lang === 'en' ? key : found ? found[lang === 'fr' ? 0 : 1] : key;
  return text.replace(/\{(\d)\}/g, (all, i) => typeof values[i] === 'number' ? values[i].toLocaleString(lang) : values[i] ?? '');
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

// The languages an English text has: [French, Russian]. Unreviewed translations: corrections are welcome.
const WORDS = {
  'OpenDyslexic: a font for readers with dyslexia': ['OpenDyslexic : une police pour les lecteurs dyslexiques', 'OpenDyslexic: шрифт для людей с дислексией'],
  'Switch between light and dark': ['Passer du clair au sombre', 'Светлая или тёмная тема'],
  'Language': ['Langue', 'Язык'],
  'Show me around': ['Visite guidée', 'Экскурсия'],
  'The notes could not be read. Check your connection, then try again.': ['Les notes n\'ont pas pu être lues. Vérifiez votre connexion, puis réessayez.', 'Не удалось загрузить заметки. Проверьте интернет и попробуйте ещё раз.'],
  'Try again': ['Réessayer', 'Попробовать ещё раз'],
  '{0} of {1}': ['{0} sur {1}', '{0} из {1}'],
  'Next': ['Suivant', 'Дальше'],
  'Back': ['Retour', 'Назад'],
  'Stop the tour': ['Arrêter la visite', 'Закончить экскурсию'],
  'Start exploring': ['Commencer à explorer', 'Начать'],
  'Reading the notes…': ['Lecture des notes…', 'Читаем заметки…'],
  'Nothing found.': ['Rien trouvé.', 'Ничего не найдено.'],
  'Show more': ['Afficher plus', 'Показать ещё'],
  'Open the note': ['Ouvrir la note', 'Открыть заметку'],
  'Back to the list': ['Retour à la liste', 'Назад к списку'],
  'We do not know yet.': ['On ne sait pas encore.', 'Пока неизвестно.'],
  'Most notes are in English.': ['La plupart des notes sont en anglais.', 'Большинство заметок на английском.'],
  'No quests from {0} yet': ['Pas encore de quêtes de {0}', 'Квестов из {0} пока нет'],
  'So far we have read quests of WAKFU, Waven and One More Gate.': ['Pour l\'instant, nous avons lu des quêtes de WAKFU, de Waven et de One More Gate.', 'Пока мы прочитали квесты из WAKFU, Waven и One More Gate.'],
  'Show all games': ['Afficher tous les jeux', 'Показать все игры'],
  'Lore quests': ['Quêtes du lore', 'Квесты лора'],
  'Open lore quests': ['Ouvrir les quêtes du lore', 'Открыть квесты лора'],
  'Find a quest, a person or a place': ['Trouver une quête, un personnage ou un lieu', 'Найти квест, персонажа или место'],
  'Quests about {0}': ['Quêtes en lien avec {0}', 'Квесты, где есть {0}'],
  'Show all quests': ['Afficher toutes les quêtes', 'Показать все квесты'],
  'Surprise me': ['Surprise !', 'Удиви меня'],
  'A line joins quests that follow each other.': ['Un trait relie les quêtes qui se suivent.', 'Черта соединяет квесты, которые идут друг за другом.'],
  'Order not known': ['Ordre inconnu', 'Порядок неизвестен'],
  'Other quests': ['Autres quêtes', 'Другие квесты'],
  'The reason': ['La raison', 'Причина'],
  'What you are asked to do': ['Ce qu\'on vous demande', 'Что нужно сделать'],
  'What you get': ['Ce que vous recevez', 'Награда'],
  'Who has to do with it': ['Qui est concerné', 'Кто связан с квестом'],
  'Places': ['Lieux', 'Места'],
  'Read the scene': ['Lire la scène', 'Прочитать сцену'],
  'In the story': ['Dans l\'histoire', 'Место в сюжете'],
  'Comes after': ['Vient après', 'Идёт после'],
  'Takes place during': ['Se passe pendant', 'Происходит во время'],
  'Leads to': ['Mène à', 'Ведёт к'],
  'This quest': ['Cette quête', 'Этот квест'],
  'with other quests in between': ['avec d\'autres quêtes entre les deux', 'между ними есть другие квесты'],
  'No link to another quest is known.': ['Aucun lien connu avec une autre quête.', 'Связь с другими квестами неизвестна.'],
  'Quests of one story': ['Les quêtes d\'une même histoire', 'Квесты одной истории'],
  'Click a story to open or close it. A line between two quests means that the second one follows right after the first.': ['Cliquez sur une histoire pour l\'ouvrir ou la fermer. Un trait entre deux quêtes signifie que la deuxième suit juste après la première.', 'Нажмите на историю, чтобы открыть или закрыть её. Линия между двумя квестами значит, что второй идёт сразу после первого.'],
  'Picture: {0}, © Ankama': ['Image : {0}, © Ankama', 'Изображение: {0}, © Ankama'],
  'Find it by a person': ['Chercher par personnage', 'Поиск по персонажу'],
  'You can type the name of a quest, a person or a place, for example Ogrest.': ['Tapez le nom d\'une quête, d\'un personnage ou d\'un lieu, par exemple Ogrest.', 'Введите название квеста, имя персонажа или место, например Ogrest.'],
  'What the quest is about': ['De quoi parle la quête', 'О чём этот квест'],
  'Why it starts, what you do and what you get for it. Click a name to open its note.': ['Pourquoi elle commence, ce que vous faites et ce que vous recevez. Cliquez sur un nom pour ouvrir sa note.', 'Почему он начинается, что нужно сделать и что вы получите. Нажмите на имя, чтобы открыть заметку.'],
  'Before and after': ['Avant et après', 'До и после'],
  'Here you can follow the story from quest to quest.': ['Ici, vous pouvez suivre l\'histoire de quête en quête.', 'Здесь можно идти по истории от квеста к квесту.'],
  'We wrote this translation. It may still change.': ['Nous avons écrit cette traduction. Elle peut encore changer.', 'Это наш перевод, он ещё может измениться.'],
};

/* ------------------------------------------------------------------ Logic that all lore plugins share */

const LINK = /\[\[([^\]|\\#]+)(?:#[^\]|\\]*)?(?:\\?\|([^\]]*))?\]\]/g;
const asText = v => Array.isArray(v) ? v.flat(9).join(', ') : v === null || v === undefined ? '' : String(v).trim();
const baseName = path => path.split('/').pop().replace(/\.md$/, '');
const fold = text => asText(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const byName = (a, b) => a.localeCompare(b, lang, { numeric: true, sensitivity: 'base' });
const listOf = v => Array.isArray(v) ? v.flat(9) : v ? [v] : [];
/** The name of a note in the reader's language, if its properties have one: "Алибер / Альберт" gives the first. */
const localName = fm => lang === 'en' ? '' : asText(fm['name_' + lang]).split(' / ')[0].trim();
/** Every name a note can be found by. */
const allNames = (name, fm) => [...new Set([name.replace(/ \(quest\)$/, ''), name, ...listOf(fm.aliases), ...[fm.name_en, fm.name_fr, fm.name_ru].flatMap(n => asText(n).split(' / '))].map(n => asText(n).trim()).filter(Boolean))];
const namesIn = (name, fm) => allNames(name, fm).join('\n');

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
const plainText = text => tokens(text).map(t => t.text).join('');
const linksIn = text => tokens(text).filter(t => t.t === 'note').map(t => t.to);

/** The rows of the first table under a heading, without its head. */
function rowsUnder(text, heading) {
  const lines = asText(text).split(/\r?\n/);
  const start = lines.findIndex(l => l.trim() === '## ' + heading);
  if (start < 0) return [];
  const rows = [];
  let body = false;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#')) break;
    if (!line.startsWith('|')) { if (body) break; continue; }
    if (/^\|[\s:|-]+$/.test(line) && line.includes('-')) { body = true; continue; }
    if (body) rows.push(line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim()));
  }
  return rows;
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

/** "Mount Zinit, chapter 1" is chapter "chapter 1" of the story "Mount Zinit". */
function storyOf(part) {
  const text = asText(part);
  if (!text || /^unknown$/i.test(text)) return { story: '', chapter: '' };
  const [story, ...rest] = text.split(', ');
  return { story, chapter: rest.join(', ') };
}

/** The quest badges that a note shows beside a name, the first one of each person: [{ file, to }]. */
function badgesIn(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const file = badgeOf(line), to = file && linksIn(line).find(l => !/ \(quest\)$/.test(l));
    if (to && !out.some(b => b.to === to)) out.push({ file, to });
  }
  return out;
}
const badgeOf = text => (text.match(/!\[[^\]]*\]\(<([^>]* badge(?: \d+)?\.webp)>\)/) || [])[1] || '';

/** The words of a quest in another language. Its tables have the same rows as the English ones, only the headings differ. A part left in English does not count. */
function readTold(told, text) {
  const tables = [...asText(told).matchAll(/^## (.+?)\s*$/gm)].filter(m => !/\{\w+\}$/.test(m[1])).map(m => rowsUnder(told, m[1]));
  const keys = rowsUnder(text, 'Who and where').map(row => row[0]), out = {};
  const three = tables.find(rows => rows[0] && rows[0].length === 3), two = tables.find(rows => rows.length === keys.length && rows[0] && rows[0].length === 2);
  if (three) [out.reason, out.ask, out.get] = three[0];
  if (two) for (const [name, key] of [['story', 'Part of'], ['who', 'Who has to do with it'], ['places', 'Places'], ['game', 'Game and version'], ['told', 'Told in']]) if (keys.includes(key)) out[name] = two[keys.indexOf(key)][1];
  return out;
}

function readQuest({ path, name, fm, text, told }, namesOf = () => '') {
  const facts = {};
  for (const [key, ...value] of rowsUnder(text, 'Who and where')) facts[key] = value.join('|');
  const known = v => !v || /^(unknown|none)\.?$/i.test(v.trim()) ? '' : v;
  const [reason = '', ask = '', get = ''] = (rowsUnder(text, 'The quest')[0] || []).map(known);
  const steps = v => known(v).split(';').map(s => ({ to: linksIn(s)[0], gap: /in between/.test(s) })).filter(s => s.to);
  const mine = told ? readTold(told, text) : {};
  return {
    mine, path, name, title: name.replace(/ \(quest\)$/, ''), fm, badge: badgeOf(text), ...storyOf(fm.part), reason, ask, get,
    who: known(facts['Who has to do with it']), places: known(facts['Places']), told: known(facts['Told in']), game: known(facts['Game and version']),
    after: steps(facts['Comes after']), during: steps(facts['Takes place during']), next: steps(facts['Leads to']),
    // Also by the people and places in it, under each of their names, so "Tristepin" finds the quests of Percedal.
    find: [namesIn(name, fm), plainText([facts['Who has to do with it'], facts['Places'], fm.part, mine.who, mine.places].map(asText).join(' ')), linksIn([facts['Who has to do with it'], facts['Places']].map(asText).join(' ')).map(namesOf)].flat().join('\n'),
  };
}

/** Does a quest follow another one? Either of the two notes may say so. */
const follows = (q, o) => q !== o && (q.after.some(s => s.to === o.name) || (o.next || []).some(s => s.to === q.name));
/** "Name II" and "Name, part 3" belong to a row that the numbers put in order. */
const rowName = title => (title.match(/^(.+?)[\s,:-]+(?:part\s+)?(?:[IVX]+|\d+)$/i) || [])[1];

/** Puts quests in order: each one after those it comes after. Without a link the names decide, so "II" follows "I". */
function inOrder(quests) {
  const left = [...quests].sort((a, b) => byName(a.title, b.title));
  const out = [];
  while (left.length) {
    const last = out[out.length - 1];
    const free = left.filter(q => !left.some(o => follows(q, o)));
    // The next step of the same story goes on; a circle in the notes must not stop the list.
    const pick = free.find(q => last && follows(q, last)) || free[0] || left[0];
    out.push(left.splice(left.indexOf(pick), 1)[0]);
  }
  return out;
}

/** Only quests that a note, or a number in the name, puts before or after another one have a place. The others stand apart. */
function placed(quests) {
  const rows = quests.map(q => rowName(q.title));
  const known = quests.filter((q, i) => quests.some(o => follows(q, o) || follows(o, q)) || (rows[i] && rows.filter(n => n === rows[i]).length > 1));
  return { quests: inOrder(known), loose: quests.filter(q => !known.includes(q)).sort((a, b) => byName(a.title, b.title)) };
}

/** What you get, without the amounts: "7,350 experience, 45 kamas" says "Experience, kamas". The amounts stay in the note. */
function noAmounts(text) {
  // Parts end with ". " or ", ". A comma inside a number (25,000) or inside a link has no part after it.
  const kept = text.split(/(?<=[^\s.\d])\. +|, +(?![^[\]]*\]\])/).map(p => p.replace(/\b(?:up to )?\d[\d,.]*\d\s+(?=\D)|\b(?:up to )?\d\s+(?=\D)/gi, '').replace(/\.$/, '').trim()).filter(Boolean).join(', ');
  return kept && kept[0].toUpperCase() + kept.slice(1);
}

function buildStories(quests) {
  const stories = new Map();
  for (const q of quests) {
    if (!stories.has(q.story)) stories.set(q.story, new Map());
    const chapters = stories.get(q.story);
    if (!chapters.has(q.chapter)) chapters.set(q.chapter, []);
    chapters.get(q.chapter).push(q);
  }
  const rank = s => s === '' ? 2 : /^main quest$/i.test(s) ? 0 : 1;
  return [...stories].sort(([a], [b]) => rank(a) - rank(b) || byName(a, b)).map(([name, chapters]) => ({
    name, count: [...chapters.values()].flat().length,
    chapters: [...chapters].sort(([a], [b]) => byName(a, b)).map(([title, list]) => ({ title, ...placed(list) })),
  }));
}

const logic = { WORDS, tr, speak: code => { lang = code; }, tokens, rowsUnder, storyOf, badgesIn, readQuest, inOrder, placed, noAmounts, buildStories, readTold };

/* ------------------------------------------------------------------ The screen */

/** What the screens of the lore plugins have in common: the bar, the tour, names that open notes. */
class LoreView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.data = null;
    this.query = '';
    this.tour = null; // { steps, at, back } while the reader is shown around
  }

  async onOpen() {
    this.build();
    this.draw();
    const reload = debounce(() => this.load_(), 800, true);
    this.registerEvent(this.app.metadataCache.on('changed', reload));
    this.registerEvent(this.app.metadataCache.on('deleted', reload));
    this.registerEvent(this.app.metadataCache.on('resolved', reload));
    this.registerEvent(this.app.vault.on('rename', reload));
    await this.load_();
  }

  async onClose() { this.run = (this.run || 0) + 1; }

  async load_() {
    const run = this.run = (this.run || 0) + 1;
    this.reading = true; // until this is over, show() waits: the notes on the screen may be those of another game
    let found;
    try {
      await waitForNotes(this);
      if (run !== this.run) return; // a newer reading has started
      found = await this.read();
    } catch (error) { // online, when the notes do not arrive
      if (run !== this.run) return;
      console.error(error);
      this.reading = false;
      endLine(this);
      if (!this.data) this.drawFailed();
      return;
    }
    if (run !== this.run) return;
    this.reading = false;
    endLine(this);
    const mark = JSON.stringify(found);
    if (mark !== this.mark) {
      this.data = this.prepare(found);
      this.mark = mark; // only now, so that a reading that failed is tried again
      this.draw(true);
      if (this.tour) this.placeTour();
    }
    const spot = this.wantedSpot; // another plugin sent the reader here before the notes were read
    if (spot) { this.wantedSpot = ''; this.show(spot); }
  }

  drawFailed() {
    this.main.empty();
    const inner = this.main.createDiv({ cls: 'lq-inner' });
    inner.createEl('p', { text: tr('The notes could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
    inner.createEl('button', { cls: 'lq-main', text: tr('Try again') }).onclick = () => { this.main.empty(); this.load_(); };
  }

  /** Every note with its properties, in a fixed order. */
  notes(wanted = () => true) {
    const { metadataCache: mc, vault } = this.app;
    return ofGame(this.app, vault.getMarkdownFiles()).filter(f => !/^(Templates|docs|Translations)\//.test(f.path) && wanted(f.path)).sort((a, b) => a.path < b.path ? -1 : 1)
      .map(file => ({ file, path: file.path, name: baseName(file.path), fm: (mc.getFileCache(file) || {}).frontmatter || {} }));
  }

  build() {
    const root = this.contentEl;
    root.empty();
    root.addClass('lore-quests');
    root.toggleClass('is-ru', lang === 'ru');
    this.bar = root.createDiv({ cls: 'lq-bar' });
    this.fillBar(this.bar.createDiv({ cls: 'lq-bar-left' }));
    this.aroundBtn = helpCorner(this.bar, this.app, 'lq', () => this.startTour());
    this.main = root.createDiv({ cls: 'lq-page' });
    this.tourEl = root.createDiv({ cls: 'lq-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  searchField(parent, text) {
    const field = this.field = parent.createEl('input', { cls: 'lq-search', attr: { type: 'search', placeholder: text, 'aria-label': text } });
    field.value = this.query;
    field.oninput = () => { this.query = field.value; this.found(); };
    return field;
  }

  /** Draws everything again in the language that was picked. */
  speak() {
    const had = this.bar.contains(this.bar.ownerDocument.activeElement);
    if (this.tour) this.endTour();
    if (this.data) this.data = this.prepare(JSON.parse(this.mark)); // names are sorted in the new language
    this.build();
    this.draw();
    if (this.leaf.updateHeader) this.leaf.updateHeader(); // the title of the tab
    if (this.titleEl) this.titleEl.setText(this.getDisplayText());
    if (had) { const b = this.contentEl.querySelector('.lq-langs [aria-pressed="true"]'); if (b) b.focus(); }
  }

  draw(keep = false) {
    const top = this.main.scrollTop;
    this.main.empty();
    this.aroundBtn.disabled = !this.data;
    const inner = this.main.createDiv({ cls: 'lq-inner' });
    if (this.data) this.drawPage(inner); // until then the loading line stands here
    this.main.scrollTop = keep ? top : 0;
  }

  /* ---- Show me around: a few short steps ---- */

  startTour() {
    const { steps, back } = this.tourSteps(sel => () => this.contentEl.querySelector(sel));
    this.tour = { steps: steps.filter(Boolean), at: 0, back };
    this.bar.inert = this.main.inert = true; // the keyboard stays with the tour
    this.showStep();
  }

  showStep() {
    const { steps, at } = this.tour;
    this.app.workspace.trigger('lore-tour'); // Lore Home shows a stop button while a tour runs
    const [prepare, target, title, text] = steps[at];
    if (prepare) prepare();
    const part = target();
    if (part && this.main.contains(part)) part.scrollIntoView({ block: part.offsetHeight > this.main.clientHeight * .6 ? 'start' : 'center' });
    const el = this.tourEl;
    const from = this.spotEl && this.spotEl.isConnected ? this.spotEl.style.cssText : '';
    el.empty();
    el.show();
    this.spotEl = el.createDiv({ cls: 'lq-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'lq-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lq-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lq-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lq-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lq-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lq-main', text: last ? tr('Start exploring') : tr('Next') });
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
    const { back } = this.tour;
    this.tour = null;
    this.app.workspace.trigger('lore-tour');
    this.tourEl.empty();
    this.tourEl.hide();
    this.bar.inert = this.main.inert = false;
    if (back) back();
    this.draw();
    this.aroundBtn.focus();
  }

  /* ---- small parts ---- */

  /** Starts a short movement. styles.css leaves it out when the computer asks for less motion. */
  move(el, name) {
    el.classList.remove('is-new', 'is-later', 'is-earlier', 'is-back');
    void el.offsetWidth;
    el.classList.add(name);
    el.onanimationend = ev => { if (ev.target === el) el.classList.remove(name); };
  }

  drawIcon(parent, name, cls = '') {
    setIcon(parent.createSpan({ cls: ('lq-icon ' + cls).trim(), attr: { 'aria-hidden': 'true' } }), name);
  }

  /** What a note is called in the reader's language. */
  call(name) {
    const file = this.app.metadataCache.getFirstLinkpathDest(name, '');
    const fm = file && (this.app.metadataCache.getFileCache(file) || {}).frontmatter;
    return fm && localName(fm) || name.replace(/ \(quest\)$/, '');
  }

  rich(parent, text) {
    const all = tokens(text);
    // A bare list of names is shown in the reader's language; inside an English sentence they stay as written.
    const bare = all.every(t => t.t === 'note' || t.t === 'text' && /^[\s,;.·]*$/.test(t.text));
    for (const t of all) {
      if (t.t === 'text') parent.appendText(t.text);
      else if (t.t === 'web') this.web(parent, t.text, t.to);
      else this.name(parent, bare ? this.call(t.to) : t.text, t.to);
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
    parent.createEl('button', { cls: 'lq-name', text, attr: { 'data-lore': file.path } }).onclick = () => this.openNote(file.path);
  }

  openNote(path) { this.app.workspace.openLinkText(path, '', 'tab'); }

  /** The row under a card: the same thing in the other lore plugins, the way back, and the bookmark. Lore Home draws it. */
  seeIn(el, path, key = path, label = '', only = null) { this.app.workspace.trigger('lore-places', { el, path, key, label, only, view: VIEW }); }

  /** Another lore plugin sends the reader to one place on this screen. */
  show(key) {
    if (!this.data || this.reading) this.wantedSpot = key; // also while the notes of another game are still on the screen
    else this.goTo(key);
  }

  goTo() {}


  /** Draws a long list in parts: a button shows the rest. */
  parts(parent, all, size, one) {
    let at = 0;
    const more = () => {
      const old = parent.querySelector(':scope > .lq-more');
      if (old) old.remove();
      const first = at;
      for (const x of all.slice(at, at + size)) one(parent, x);
      at += size;
      if (at < all.length) parent.createEl('button', { cls: 'lq-more', text: `${tr('Show more')} (${all.length - at})` }).onclick = more;
      if (first) { const next = parent.children[first]; const to = next && (next.matches('button, a') ? next : next.querySelector('button, a')); if (to) to.focus(); }
    };
    more();
  }
}

/** A screen with a list on the left and a card on the right. A narrow screen shows one of them at a time. */
class ListView extends LoreView {
  constructor(leaf, plugin) { super(leaf, plugin); this.at = null; this.read_ = false; }

  drawPage(inner) {
    inner.toggleClass('is-reading', this.read_);
    this.listEl = inner.createDiv({ cls: 'lq-list' });
    this.cardEl = inner.createDiv({ cls: 'lq-card' });
    this.found();
    this.drawCard();
  }

  /** On a narrow screen the card hides the list. Typing in the search brings the list back, or nothing would seem to happen. */
  searchField(parent, text) {
    const field = super.searchField(parent, text), typed = field.oninput;
    field.oninput = () => {
      if (this.read_ && this.listEl && !this.listEl.offsetParent) { this.read_ = false; this.listEl.parentElement.classList.remove('is-reading'); }
      typed();
    };
    return field;
  }

  /** The search changed: only the list is drawn again. */
  found() {
    if (!this.data || !this.listEl) return;
    this.listEl.empty();
    this.drawList(this.listEl);
    if (!this.listEl.children.length) this.listEl.createEl('p', { cls: 'lq-soft', text: tr('Nothing found.') });
    this.press();
  }

  press() { for (const b of this.listEl.querySelectorAll('[data-id]')) b.setAttribute('aria-pressed', String(b.dataset.id === this.at)); }

  /** Shows one entry. `way` says where it lies: it comes from the right when it is later in the story, from the left when it is earlier. */
  pick(id, focus = true, way = 'is-new') {
    const same = this.at === id && this.read_;
    this.at = id;
    this.read_ = true;
    this.listEl.parentElement.addClass('is-reading');
    this.press();
    this.drawCard();
    if (!same) this.move(this.cardEl, way);
    const row = [...this.listEl.querySelectorAll('[data-id]')].find(b => b.dataset.id === id);
    if (row && row.offsetParent) row.scrollIntoView({ block: 'nearest' });
    if (!focus) return;
    this.cardEl.querySelector('h2').focus({ preventScroll: true });
    if (this.cardEl.getBoundingClientRect().top < this.main.getBoundingClientRect().top) this.cardEl.scrollIntoView({ block: 'start' });
  }

  drawCard() {
    const card = this.cardEl;
    card.empty();
    const back = card.createEl('button', { cls: 'lq-to-list' });
    this.drawIcon(back, 'arrow-left');
    back.appendText(tr('Back to the list'));
    back.onclick = () => {
      this.read_ = false;
      this.listEl.parentElement.classList.remove('is-reading');
      this.move(this.listEl, 'is-back');
      const row = this.listEl.querySelector('[aria-pressed="true"]');
      if (row) row.focus();
    };
    this.fillCard(card);
    card.scrollTop = 0;
  }

  title(card, text) { return card.createEl('h2', { text, attr: { tabindex: '-1' } }); }

  part(card, icon, title) {
    const box = card.createDiv({ cls: 'lq-part' });
    const head = box.createEl('h3');
    this.drawIcon(head, icon);
    head.appendText(title);
    return box;
  }

  row(parent, id, title, text) {
    const b = parent.createEl('button', { cls: 'lq-row', attr: { 'data-id': id, 'aria-pressed': 'false' } });
    b.createSpan({ cls: 'lq-row-name', text: title });
    if (text) b.createSpan({ cls: 'lq-soft', text });
    b.onclick = () => this.pick(id);
    return b;
  }
}

class View extends ListView {
  constructor(leaf, plugin) { super(leaf, plugin); this.opened = new Set(); this.about = ''; }

  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore quests'); }
  getIcon() { return ICON; }

  fillBar(bar) {
    this.searchField(bar, tr('Find a quest, a person or a place'));
    const b = bar.createEl('button', { cls: 'lq-main', text: tr('Surprise me') });
    b.onclick = () => { if (this.data && this.data.quests.length) this.pick(this.data.quests[Math.floor(Math.random() * this.data.quests.length)].name); };
  }

  async read() {
    const from = this.app.metadataCache.getFirstLinkpathDest('Waven', ''); // the note whose quest menu has badges
    this.badges = from ? badgesIn(await this.app.vault.cachedRead(from)).map(b => ({ ...b, from: from.path })) : [];
    const notes = this.notes(p => p.startsWith('Quests/')).filter(n => asText(n.fm.type) === 'quest');
    const told = await this.told();
    return Promise.all(notes.map(async ({ file, path, name, fm }) => ({ path, name, fm, text: await this.app.vault.cachedRead(file), ...(told.has(path) ? { told: told.get(path) } : {}) })));
  }

  /** The quests that are written in the chosen language: Map of the path and the text. Without them the English stands there. */
  async told() {
    const { website, vault, metadataCache: mc } = this.app;
    if (lang === 'en') return new Map();
    try {
      if (website) return new Map(website.told ? await website.told(lang) : []);
      const files = vault.getMarkdownFiles().filter(f => f.path.startsWith(`Translations/${lang}/`) && / \(quest\) \(\w+\)\.md$/.test(f.path));
      const all = await Promise.all(files.map(async f => {
        const to = mc.getFirstLinkpathDest(linksIn(asText(((mc.getFileCache(f) || {}).frontmatter || {}).of))[0] || '', f.path);
        return to && [to.path, await vault.cachedRead(f)];
      }));
      return new Map(all.filter(Boolean));
    } catch (error) { console.error(error); return new Map(); }
  }

  /** Another language also has other texts. */
  speak() {
    super.speak();
    this.load_();
  }

  prepare(found) {
    const { metadataCache: mc } = this.app;
    const namesOf = name => { const f = mc.getFirstLinkpathDest(name, ''); return f ? namesIn(baseName(f.path), (mc.getFileCache(f) || {}).frontmatter || {}) : ''; };
    const quests = found.map(q => readQuest(q, namesOf));
    const data = { quests, by: new Map(quests.map(q => [q.name, q])), stories: buildStories(quests), call: new Map(quests.filter(q => q.mine.story).map(q => [q.story, storyOf(q.mine.story).story])) };
    const first = data.stories.flatMap(s => s.chapters).flatMap(c => [...c.quests, ...c.loose])[0]; // a story may have no quest with a known order
    if (!data.by.has(this.at)) this.at = first ? first.name : null;
    return data;
  }

  /** The quests that have a link to the person or place another plugin asked for. */
  fits(q) { return !this.about || !!(this.app.metadataCache.resolvedLinks[q.path] || {})[this.about]; }

  goTo(path) {
    const one = this.data.quests.find(q => q.path === path);
    this.query = this.field.value = '';
    this.about = one ? '' : path;
    this.found();
    const first = one || this.data.stories.flatMap(s => s.chapters).flatMap(c => [...c.quests, ...c.loose]).find(q => this.fits(q));
    if (first) this.pick(first.name, false);
    else { this.about = ''; this.found(); }
    if (!one) { this.read_ = false; this.listEl.parentElement.classList.remove('is-reading'); } // a narrow screen shows the list first
  }

  /** The story of the quest that is shown is open in the list. */
  drawPage(inner) {
    const q = this.data.by.get(this.at);
    if (q && (this.read_ || this.contentEl.clientWidth > 720)) this.opened.add(q.story); // a phone starts with the names of the stories
    super.drawPage(inner);
  }

  pick(id, focus, way) {
    const { story } = this.data.by.get(id);
    if (!this.opened.has(story) && (focus !== false || this.contentEl.clientWidth > 720)) { this.opened.add(story); this.found(); }
    super.pick(id, focus, way);
  }

  /** A badge from the quest menu of a game. Without pictures, or when the file is missing, nothing is drawn. */
  drawBadge(el, file, from) {
    const { metadataCache: mc, vault } = this.app;
    const found = vault.getResourcePath && (mc.getFirstLinkpathDest(file, from) || mc.getFirstLinkpathDest(file.split('/').pop(), from));
    if (found) el.createEl('img', { cls: 'lq-badge', attr: { src: this.app.vault.getResourcePath(found), alt: '', loading: 'lazy' } }).onerror = ev => ev.target.remove();
    return !!found;
  }

  /** One button for each person with a badge who has quests here. A second press shows all quests again. */
  drawBadges(list) {
    const { metadataCache: mc } = this.app;
    const people = (this.badges || []).map(b => ({ ...b, path: (mc.getFirstLinkpathDest(b.to, b.from) || {}).path })).filter(b => b.path && this.data.quests.some(q => (mc.resolvedLinks[q.path] || {})[b.path]));
    if (people.length < 2) return;
    const box = list.createDiv({ cls: 'lq-badges', attr: { role: 'group', 'aria-label': tr('Find it by a person') } });
    for (const { file, from, path } of people) {
      const on = this.about === path;
      const b = box.createEl('button', { cls: 'lq-who', attr: { 'aria-pressed': String(on), 'data-who': path } });
      this.drawBadge(b, file, from);
      b.createSpan({ text: this.call(baseName(path)) });
      b.onclick = () => {
        if (on) { this.about = ''; this.found(); } else this.goTo(path);
        const again = [...this.listEl.querySelectorAll('[data-who]')].find(el => el.dataset.who === path);
        if (again) again.focus({ preventScroll: true });
      };
    }
    list.createEl('p', { cls: 'lq-soft lq-legend', text: tr('Picture: {0}, © Ankama', 'Waven') });
  }

  drawList(list) {
    const asked = !!plainKey(this.query);
    const fitting = new Set(siftBy(this.data.quests.filter(q => this.fits(q)), this.query, q => q.find));
    if (this.about) {
      const box = list.createDiv({ cls: 'lq-about' });
      box.createEl('strong', { text: tr('Quests about {0}', this.call(baseName(this.about))) });
      box.createEl('button', { text: tr('Show all quests') }).onclick = () => { this.about = ''; this.found(); this.field.focus(); };
    }
    list.parentElement.toggleClass('is-empty', !this.data.quests.length); // then only the card speaks
    if (!this.data.quests.length) return;
    if (!asked) this.drawBadges(list);
    if (!fitting.size) { list.createEl('p', { cls: 'lq-soft', text: tr('Nothing found.') }); return; }
    list.createEl('p', { cls: 'lq-soft lq-legend', text: tr('A line joins quests that follow each other.') });
    for (const story of this.data.stories) {
      const chapters = story.chapters.map(c => ({ ...c, quests: c.quests.filter(q => fitting.has(q)), loose: c.loose.filter(q => fitting.has(q)) })).filter(c => c.quests.length + c.loose.length);
      if (!chapters.length) continue;
      const box = list.createEl('details', { cls: 'lq-story' });
      box.open = asked || !!this.about || this.opened.has(story.name);
      const head = box.createEl('summary');
      head.createSpan({ text: this.data.call.get(story.name) || story.name || tr('Other quests') });
      head.createSpan({ cls: 'lq-count', text: String(chapters.reduce((n, c) => n + c.quests.length + c.loose.length, 0)) });
      box.addEventListener('toggle', () => { if (!asked && !this.about) this.opened[box.open ? 'add' : 'delete'](story.name); });
      for (const { title, quests, loose } of chapters) {
        if (title) box.createEl('h4', { text: title[0].toUpperCase() + title.slice(1) });
        const path = box.createDiv({ cls: 'lq-path' });
        quests.forEach((q, i) => {
          const last = quests[i - 1];
          const row = this.row(path, q.name, localName(q.fm) || q.title);
          if (last && follows(q, last) && !q.after.some(s => s.to === last.name && s.gap)) { row.addClass('is-next'); row.style.setProperty('--lq-turn', String(Math.min(i, 8))); }
          else if (last) row.addClass('is-start');
        });
        if (loose.length) {
          if (quests.length) box.createEl('p', { cls: 'lq-soft lq-loose', text: tr('Order not known') });
          const free = box.createDiv({ cls: 'lq-path' });
          for (const q of loose) this.row(free, q.name, localName(q.fm) || q.title);
        }
      }
    }
  }

  fillCard(card) {
    const q = this.data.by.get(this.at);
    const game = chosenGame(this.app);
    if (!q && game && !this.data.quests.length) {
      this.title(card, tr('No quests from {0} yet', game));
      card.createEl('p', { text: tr('So far we have read quests of WAKFU, Waven and One More Gate.') });
      card.createDiv({ cls: 'lq-actions' }).createEl('button', { cls: 'lq-main', text: tr('Show all games') }).onclick = () => this.app.workspace.trigger('lore-pick-game', '');
      return;
    }
    if (!q) return this.title(card, tr('Nothing found.'));
    const title = localName(q.fm) || q.title;
    const badge = q.badge && this.drawBadge(card, q.badge, q.path);
    this.title(card, title);
    card.createEl('p', { cls: 'lq-soft', text: [title !== q.title && q.title, q.mine.story || q.story && [q.story, q.chapter].filter(Boolean).join(', '), q.mine.game || q.game].filter(Boolean).join(' · ') });
    this.seeIn(card, q.path, q.path, title);
    const three = card.createDiv({ cls: 'lq-three' });
    for (const [icon, name, text] of [['help-circle', 'The reason', q.mine.reason || q.reason], ['flag', 'What you are asked to do', q.mine.ask || q.ask], ['gift', 'What you get', noAmounts(q.mine.get || q.get)]]) {
      const box = this.part(three, icon, tr(name));
      if (text) this.rich(box.createEl('p'), text);
      else box.createEl('p', { cls: 'lq-soft', text: tr('We do not know yet.') });
    }
    for (const [icon, name, text] of [['user', 'Who has to do with it', q.mine.who || q.who], ['map-pin', 'Places', q.mine.places || q.places], ['book-open', 'Read the scene', q.mine.told || q.told]]) {
      if (text) this.rich(this.part(card, icon, tr(name)).createEl('p'), text);
    }
    const way = this.part(card, 'milestone', tr('In the story'));
    way.addClass('lq-way');
    const steps = (name, list, side) => {
      if (!list.length) return;
      const box = way.createDiv({ cls: 'lq-step' });
      box.createSpan({ cls: 'lq-soft', text: tr(name) });
      for (const s of list) {
        const to = this.data.by.get(s.to);
        const b = box.createEl('button', { cls: 'lq-go', text: to ? localName(to.fm) || to.title : this.call(s.to) });
        b.onclick = () => { if (to) this.pick(to.name, true, side); else { const f = this.app.metadataCache.getFirstLinkpathDest(s.to, ''); if (f) this.openNote(f.path); } };
        if (s.gap) box.createSpan({ cls: 'lq-soft', text: tr('with other quests in between') });
      }
    };
    if (q.after.length || q.next.length || q.during.length) {
      steps('Comes after', q.after, 'is-earlier');
      steps('Takes place during', q.during);
      const here = way.createDiv({ cls: 'lq-step is-here' });
      here.createSpan({ cls: 'lq-soft', text: tr('This quest') });
      here.createEl('strong', { text: title });
      steps('Leads to', q.next, 'is-later');
      [...way.querySelectorAll('.lq-step')].forEach((el, i) => el.style.setProperty('--lq-turn', String(i)));
    } else way.createEl('p', { cls: 'lq-soft', text: tr('No link to another quest is known.') });
    card.createDiv({ cls: 'lq-actions' }).createEl('button', { cls: 'lq-main', text: tr('Open the note') }).onclick = () => this.openNote(q.path);
    if (badge) card.createEl('p', { cls: 'lq-soft lq-foot', text: tr('Picture: {0}, © Ankama', 'Waven') });
    if (lang !== 'en') card.createEl('p', { cls: 'lq-soft lq-foot', text: tr(q.mine.reason ? 'We wrote this translation. It may still change.' : 'Most notes are in English.') });
  }

  draw(keep) {
    super.draw(keep);
    this.aroundBtn.disabled = !this.data || !this.data.quests.length; // a game without quests has nothing to show around
  }

  tourSteps($) {
    const home = [this.at, this.read_, this.query, this.about];
    const set = (at, reading) => () => { this.about = ''; this.at = at; this.read_ = reading; this.query = this.field.value = ''; this.draw(); };
    const full = [...this.data.quests].sort((a, b) => score(b) - score(a))[0].name;
    return {
      steps: [
        [set(full, false), $('.lq-story'), tr('Quests of one story'), tr('Click a story to open or close it. A line between two quests means that the second one follows right after the first.')],
        [null, () => this.field, tr('Find it by a person'), tr('You can type the name of a quest, a person or a place, for example Ogrest.')],
        [set(full, true), $('.lq-three'), tr('What the quest is about'), tr('Why it starts, what you do and what you get for it. Click a name to open its note.')],
        [null, $('.lq-way'), tr('Before and after'), tr('Here you can follow the story from quest to quest.')],
      ],
      back: () => { [this.at, this.read_, this.query, this.about] = home; this.field.value = this.query; },
    };
  }
}

/** How much a quest has to show. The tour takes the fullest one. */
const score = q => [q.reason, q.ask, q.get, q.who, q.places, q.told, q.after.length, q.next.length, q.next.length].filter(Boolean).length;

class LorePlugin extends Plugin {
  async onload() {
    readLang(this.app);
    this.registerView(VIEW, leaf => new View(leaf, this));
    this.registerEvent(this.app.workspace.on('lore-language', code => this.speak(code)));
    this.registerEvent(this.app.workspace.on('lore-game', () => { for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.load_) leaf.view.load_(); }));
    this.addRibbonIcon(ICON, tr(OPEN), () => this.open());
    this.addCommand({ id: 'open', name: tr(OPEN), callback: () => this.open() });
  }

  /** Another language was picked, here or in another lore plugin. */
  speak(code) {
    lang = LANGS[code] ? code : 'en';
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.speak) leaf.view.speak();
  }

  /** Shows the screen: the tab where it is open already, an empty tab, or a new one. */
  async open() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW)[0];
    if (!leaf) {
      leaf = workspace.getLeavesOfType('empty')[0] || workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW, active: true });
    }
    await workspace.revealLeaf(leaf);
    if (workspace.setActiveLeaf) workspace.setActiveLeaf(leaf, { focus: true }); // to show a tab is not yet to work in it
  }
}

module.exports = LorePlugin;
module.exports.logic = logic;

});
