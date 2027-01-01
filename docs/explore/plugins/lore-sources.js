loreSite.plugin('lore-sources', (require, module) => {
'use strict';
/*
 * Lore Sources for the KrosmozLorePoint vault.
 *
 * Shows the works that the lore comes from: every game, series, comic and book of the World of Twelve, and which notes
 * use them. Everything is read live from the notes. This plugin holds no lore, never changes a note and never goes
 * online. The only thing it saves is the language you picked. It does not show what was taken from a website.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, debounce, setIcon } = obsidian;

const VIEW = 'lore-sources';
const ICON = 'library';
const OPEN = 'Open lore sources';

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
  'Lore sources': ['Sources du lore', 'Источники лора'],
  'Open lore sources': ['Ouvrir les sources du lore', 'Открыть источники лора'],
  'Works': ['Œuvres', 'Произведения'],
  'Find a work': ['Trouver une œuvre', 'Найти произведение'],
  'Games': ['Jeux vidéo', 'Видеоигры'],
  'Series and films': ['Séries et films', 'Сериалы и фильмы'],
  'Comics and manga': ['BD et mangas', 'Комиксы и манга'],
  'Books and magazines': ['Livres et magazines', 'Книги и журналы'],
  'Board and card games': ['Jeux de société et de cartes', 'Настольные и карточные игры'],
  'Music, websites and more': ['Musique, sites et autres', 'Музыка, сайты и прочее'],
  'Year unknown': ['Année inconnue', 'Год неизвестен'],
  'Released': ['Sortie', 'Год выхода'],
  'Made by': ['Créé par', 'Создатели'],
  'Set in': ['Se déroule', 'Время действия'],
  'Does it count as canon?': ['Est-ce canonique ?', 'Канон ли это?'],
  'Main story': ['Histoire principale', 'Основная история'],
  'Side story': ['Histoire secondaire', 'Побочная история'],
  'Not clear': ['Pas clair', 'Неясно'],
  'Parody': ['Parodie', 'Пародия'],
  'Not canon': ['Non canonique', 'Не канон'],
  'This is our reading. The note says why.': ['C\'est notre lecture. La note explique pourquoi.', 'Это наша оценка. В заметке объяснено почему.'],
  'Official page': ['Page officielle', 'Официальная страница'],
  'Notes that use it': ['Notes qui s\'en servent', 'Заметки, где это используется'],
  'No other note uses it yet.': ['Aucune autre note ne s\'en sert pour l\'instant.', 'Других заметок с этим источником пока нет.'],
  'Characters': ['Personnages', 'Персонажи'],
  'Peoples and groups': ['Peuples et groupes', 'Народы и группы'],
  'Events': ['Événements', 'События'],
  'Quests': ['Quêtes', 'Квесты'],
  'Maps': ['Cartes', 'Карты'],
  'Class spells': ['Sorts des classes', 'Заклинания классов'],
  'Game items': ['Objets du jeu', 'Предметы из игр'],
  'Objects and phenomena': ['Objets et phénomènes', 'Предметы и явления'],
  'Books and scenes': ['Livres et scènes', 'Книги и сцены'],
  'Places': ['Lieux', 'Места'],
  'Open questions': ['Questions ouvertes', 'Спорные вопросы'],
  'Creators and their words': ['Créateurs et leurs paroles', 'Авторы и их слова'],
  'Changes between versions': ['Changements entre versions', 'Изменения в версиях'],
  'Other notes': ['Autres notes', 'Другие заметки'],
  'All works, oldest first': ['Toutes les œuvres, de la plus ancienne à la plus récente', 'Все произведения, начиная с самых старых'],
  'Games, series, comics and books, each group in the order they came out.': ['Jeux, séries, BD et livres, chaque groupe dans l\'ordre de sortie.', 'Игры, сериалы, комиксы и книги. Каждая группа идёт в порядке выхода.'],
  'One work at a time': ['Une œuvre à la fois', 'Одно произведение'],
  'When it came out, who made it and if it counts for the main story.': ['Sa date de sortie, ses créateurs et sa place dans l\'histoire principale.', 'Когда вышло, кто создал и относится ли к основной истории.'],
  'Who relies on it': ['Qui s\'appuie dessus', 'Где используется'],
  'These notes point to this work. Click a name to open it.': ['Ces notes renvoient à cette œuvre. Cliquez sur un nom pour l\'ouvrir.', 'Эти заметки ссылаются на произведение. Нажмите на название, чтобы открыть.'],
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

const GROUPS = [
  ['Games', /^(mmorpg|video game)$/],
  ['Series and films', /series|film|special/],
  ['Comics and manga', /comic|manga/],
  ['Books and magazines', /artbook|novel|book|magazine|story/],
  ['Board and card games', /board game|card/],
  ['Music, websites and more', /./],
];
const groupOf = medium => (GROUPS.find(([, rule]) => rule.test(fold(medium))) || GROUPS[GROUPS.length - 1])[0];
const CANON = { main: 'Main story', side: 'Side story', unclear: 'Not clear', parody: 'Parody', outside: 'Not canon' };
const TYPES = [
  ['Characters', 'user', ['character']], ['Peoples and groups', 'users', ['people', 'group']], ['Places', 'map-pin', ['place']],
  ['Events', 'flag', ['event']], ['Quests', 'scroll', ['quest']], ['Class spells', 'wand', ['spells']], ['Maps', 'map', ['map']], ['Game items', 'backpack', ['item']], ['Objects and phenomena', 'gem', ['object', 'phenomenon']],
  ['Books and scenes', 'book-open', ['transcription']], ['Open questions', 'help-circle', ['conflict', 'community']], ['Works', 'clapperboard', ['source']],
  ['Creators and their words', 'feather', ['creator', 'company', 'statement']], ['Changes between versions', 'history', ['version-change']], ['Other notes', 'file-text', []],
];
const yearOf = v => (asText(v).match(/\b(19|20)\d\d\b/) || [''])[0];

/** Notes in groups by their type: [name, icon, notes]. */
function byType(notes) {
  const groups = TYPES.map(([name, icon, types]) => [name, icon, notes.filter(n => types.includes(n.type))]);
  const known = new Set(TYPES.flatMap(t => t[2]));
  groups[groups.length - 1][2] = notes.filter(n => !known.has(n.type));
  return groups.filter(g => g[2].length);
}

const logic = { WORDS, tr, speak: code => { lang = code; }, tokens, groupOf, GROUPS, CANON, TYPES, yearOf, byType };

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
    const inner = this.main.createDiv({ cls: 'ls-inner' });
    inner.createEl('p', { text: tr('The notes could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
    inner.createEl('button', { cls: 'ls-main', text: tr('Try again') }).onclick = () => { this.main.empty(); this.load_(); };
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
    root.addClass('lore-sources');
    root.toggleClass('is-ru', lang === 'ru');
    this.bar = root.createDiv({ cls: 'ls-bar' });
    this.fillBar(this.bar.createDiv({ cls: 'ls-bar-left' }));
    this.aroundBtn = helpCorner(this.bar, this.app, 'ls', () => this.startTour());
    this.main = root.createDiv({ cls: 'ls-page' });
    this.tourEl = root.createDiv({ cls: 'ls-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  searchField(parent, text) {
    const field = this.field = parent.createEl('input', { cls: 'ls-search', attr: { type: 'search', placeholder: text, 'aria-label': text } });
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
    if (had) { const b = this.contentEl.querySelector('.ls-langs [aria-pressed="true"]'); if (b) b.focus(); }
  }

  draw(keep = false) {
    const top = this.main.scrollTop;
    this.main.empty();
    this.aroundBtn.disabled = !this.data;
    const inner = this.main.createDiv({ cls: 'ls-inner' });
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
    this.spotEl = el.createDiv({ cls: 'ls-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'ls-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'ls-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'ls-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'ls-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'ls-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'ls-main', text: last ? tr('Start exploring') : tr('Next') });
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
    setIcon(parent.createSpan({ cls: ('ls-icon ' + cls).trim(), attr: { 'aria-hidden': 'true' } }), name);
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
    parent.createEl('button', { cls: 'ls-name', text, attr: { 'data-lore': file.path } }).onclick = () => this.openNote(file.path);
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
      const old = parent.querySelector(':scope > .ls-more');
      if (old) old.remove();
      const first = at;
      for (const x of all.slice(at, at + size)) one(parent, x);
      at += size;
      if (at < all.length) parent.createEl('button', { cls: 'ls-more', text: `${tr('Show more')} (${all.length - at})` }).onclick = more;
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
    this.listEl = inner.createDiv({ cls: 'ls-list' });
    this.cardEl = inner.createDiv({ cls: 'ls-card' });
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
    if (!this.listEl.children.length) this.listEl.createEl('p', { cls: 'ls-soft', text: tr('Nothing found.') });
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
    const back = card.createEl('button', { cls: 'ls-to-list' });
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
    const box = card.createDiv({ cls: 'ls-part' });
    const head = box.createEl('h3');
    this.drawIcon(head, icon);
    head.appendText(title);
    return box;
  }

  row(parent, id, title, text) {
    const b = parent.createEl('button', { cls: 'ls-row', attr: { 'data-id': id, 'aria-pressed': 'false' } });
    b.createSpan({ cls: 'ls-row-name', text: title });
    if (text) b.createSpan({ cls: 'ls-soft', text });
    b.onclick = () => this.pick(id);
    return b;
  }
}

class View extends ListView {
  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore sources'); }
  getIcon() { return ICON; }

  fillBar(bar) { this.searchField(bar, tr('Find a work')); }

  goTo(path) {
    if (!this.data.works.some(w => w.path === path)) return;
    if (this.query) { this.query = this.field.value = ''; this.found(); }
    this.pick(path);
  }

  first(data) {
    const best = [...data.works].sort((a, b) => b.used.length - a.used.length)[0];
    return best ? best.path : null;
  }

  async read() {
    const notes = this.notes();
    const links = this.app.metadataCache.resolvedLinks;
    const works = {};
    for (const n of notes) if (asText(n.fm.type) === 'source') works[n.path] = { path: n.path, name: n.name, fm: n.fm, used: [] };
    for (const { path, name, fm } of notes) {
      const type = asText(fm.type);
      if (!type || type === 'generated' || type === 'doc') continue;
      for (const to in links[path] || {}) if (works[to] && to !== path) works[to].used.push({ path, name, type });
    }
    return Object.values(works);
  }

  prepare(works) {
    const data = { works: works.map(w => ({ ...w, year: yearOf(w.fm.release), group: groupOf(w.fm.medium), find: namesIn(w.name, w.fm) + '\n' + plainText(w.fm.makers) })) };
    if (!data.works.some(w => w.path === this.at)) this.at = this.first(data);
    return data;
  }

  drawList(list) {
    const fitting = new Set(siftBy(this.data.works, this.query, w => w.find));
    for (const [name] of GROUPS) {
      const works = this.data.works.filter(w => w.group === name && fitting.has(w))
        .sort((a, b) => (a.year || '9999').localeCompare(b.year || '9999') || byName(a.name, b.name));
      if (!works.length) continue;
      const head = list.createEl('h3', { cls: 'ls-group', text: tr(name) });
      head.createSpan({ cls: 'ls-count', text: String(works.length) });
      const box = list.createDiv();
      for (const w of works) this.row(box, w.path, localName(w.fm) || w.name, w.year || tr('Year unknown'));
    }
  }

  fillCard(card) {
    const w = this.data.works.find(x => x.path === this.at);
    if (!w) return this.title(card, tr('Nothing found.'));
    const { fm } = w;
    const title = localName(fm) || w.name;
    this.title(card, title);
    if (title !== w.name) card.createEl('p', { cls: 'ls-soft', text: w.name });
    if (fm.summary) this.rich(card.createEl('p'), fm.summary);
    this.seeIn(card, w.path, w.path, title);
    const table = card.createEl('dl', { cls: 'ls-facts' });
    const known = v => /^(unknown|none)?$/i.test(plainText(v).trim()) ? '' : v;
    const fact = (name, value) => { if (!known(value)) return; table.createEl('dt', { text: tr(name) }); return this.rich(table.createEl('dd'), value); };
    fact('Released', [asText(fm.release), known(fm.release_end)].filter(Boolean).join(' – ').replace(/^unknown$/i, ''));
    fact('Made by', fm.makers);
    fact('Set in', fm.in_world);
    const canon = CANON[asText(fm.canon)];
    if (canon) fact('Does it count as canon?', tr(canon)).createSpan({ cls: 'ls-soft', text: ' ' + tr('This is our reading. The note says why.') });
    const go = card.createDiv({ cls: 'ls-actions' });
    go.createEl('button', { cls: 'ls-main', text: tr('Open the note') }).onclick = () => this.openNote(w.path);
    if (/^https?:\/\//.test(asText(fm.official_url))) this.web(go, tr('Official page'), asText(fm.official_url));
    if (fold(fm.medium) === 'website') return; // what was taken from a website is not shown
    const box = card.createDiv({ cls: 'ls-used' });
    const head = box.createEl('h3', { text: tr('Notes that use it') });
    head.createSpan({ cls: 'ls-count', text: String(w.used.length) });
    if (!w.used.length) box.createEl('p', { cls: 'ls-soft', text: tr('No other note uses it yet.') });
    for (const [name, icon, notes] of byType(w.used)) {
      const part = this.part(box, icon, `${tr(name)} (${notes.length})`);
      const all = notes.map(n => ({ path: n.path, text: this.call(n.name) })).sort((a, b) => byName(a.text, b.text));
      this.parts(part.createDiv({ cls: 'ls-names' }), all, 12, (el, n) => { el.createEl('button', { cls: 'ls-name', text: n.text, attr: { 'data-lore': n.path } }).onclick = () => this.openNote(n.path); });
    }
  }

  tourSteps($) {
    const home = [this.at, this.read_];
    const set = (at, reading) => () => { this.at = at; this.read_ = reading; this.query = this.field.value = ''; this.draw(); };
    const best = this.first(this.data);
    return {
      steps: [
        [set(best, false), $('.ls-list > div'), tr('All works, oldest first'), tr('Games, series, comics and books, each group in the order they came out.')],
        [set(best, true), $('.ls-facts'), tr('One work at a time'), tr('When it came out, who made it and if it counts for the main story.')],
        [null, $('.ls-used .ls-part'), tr('Who relies on it'), tr('These notes point to this work. Click a name to open it.')],
      ],
      back: () => { [this.at, this.read_] = home; },
    };
  }
}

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
