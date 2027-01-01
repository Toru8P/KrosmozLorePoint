loreSite.plugin('lore-map', (require, module) => {
'use strict';
/*
 * Lore Map for the KrosmozLorePoint vault.
 *
 * Shows the maps of the games. Click a place and its lore stands beside the map: what happened there, who has to do
 * with it, its quests. Everything is read live from the notes in Maps and from the notes about the places.
 * This plugin holds no lore, never changes a note and never goes online. The only thing it saves is the language you picked.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, debounce, setIcon } = obsidian;

const VIEW = 'lore-map';
const ICON = 'map';
const OPEN = 'Open lore map';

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
  'Lore map': ['Carte du lore', 'Карта лора'],
  'Open lore map': ['Ouvrir la carte du lore', 'Открыть карту лора'],
  'Find a place or a map': ['Trouver un lieu ou une carte', 'Найти место или карту'],
  'Surprise me': ['Surprise !', 'Удиви меня'],
  'All maps': ['Toutes les cartes', 'Все карты'],
  'Which game': ['Quel jeu', 'Какая игра'],
  'Show all games': ['Afficher tous les jeux', 'Показать все игры'],
  'No maps from {0} yet': ['Pas encore de cartes de {0}', 'Карт из {0} пока нет'],
  'So far we have maps from WAKFU, DOFUS and Waven.': ['Pour l\'instant, nous avons des cartes de WAKFU, de DOFUS et de Waven.', 'Пока у нас есть карты WAKFU, DOFUS и Waven.'],
  'Version of this map': ['Version de cette carte', 'Версия карты'],
  'Today': ['Aujourd\'hui', 'Сейчас'],
  'The way to this map': ['Le chemin vers cette carte', 'Путь к этой карте'],
  'Map: {0}': ['Carte : {0}', 'Карта: {0}'],
  'Closer': ['Zoomer', 'Приблизить'],
  'Farther': ['Dézoomer', 'Отдалить'],
  'Whole map': ['Carte entière', 'Вся карта'],
  'Picture: {0}, © Ankama': ['Image : {0}, © Ankama', 'Изображение: {0}, © Ankama'],
  'The picture did not load.': ['L\'image ne s\'est pas chargée.', 'Картинка не загрузилась.'],
  'Click a place on the map or pick one here.': ['Cliquez sur un lieu de la carte ou choisissez-le ici.', 'Нажмите на место на карте или выберите его здесь.'],
  'Tap a place on the map or pick one here.': ['Touchez un lieu de la carte ou choisissez-le ici.', 'Коснитесь места на карте или выберите его здесь.'],
  'Places on this map': ['Lieux de cette carte', 'Места на этой карте'],
  'Back to the map': ['Retour à la carte', 'Назад к карте'],
  'On the map: {0}': ['Sur la carte : {0}', 'На карте: {0}'],
  'What happened here': ['Ce qui s\'est passé ici', 'Что здесь произошло'],
  'Before Ogrest\'s Chaos, when the world looked different': ['Avant le Chaos d\'Ogrest, quand le monde était différent', 'До Хаоса Огреста, когда мир выглядел иначе'],
  'From Ogrest\'s Chaos on': ['À partir du Chaos d\'Ogrest', 'Со времён Хаоса Огреста'],
  'Year not known': ['Année inconnue', 'Год неизвестен'],
  'Who has to do with it': ['Qui a un lien avec ce lieu', 'Кто связан с этим местом'],
  'Quests': ['Quêtes', 'Квесты'],
  'More maps of this place': ['Autres cartes de ce lieu', 'Другие карты этого места'],
  'Open its map': ['Ouvrir sa carte', 'Открыть его карту'],
  'No note yet': ['Pas encore de note', 'Заметки пока нет'],
  'No note about this place yet': ['Pas encore de note sur ce lieu', 'Заметки об этом месте пока нет'],
  'Large maps': ['Grandes cartes', 'Большие карты'],
  'Islands and lands': ['Îles et terres', 'Острова и земли'],
  'Caves, mines and buildings': ['Grottes, mines et bâtiments', 'Пещеры, шахты и здания'],
  'Lands of DOFUS': ['Terres de DOFUS', 'Земли DOFUS'],
  'Islands of Waven': ['Îles de Waven', 'Острова Waven'],
  'Places on the map': ['Des lieux sur la carte', 'Места на карте'],
  'Each name or dot is a place. Click it to read its lore. A pale one has no note yet.': ['Chaque nom ou point est un lieu. Cliquez dessus pour lire son lore. S\'il est pâle, il n\'a pas encore de note.', 'Каждое название и каждая точка — это место. Нажмите, чтобы узнать его лор. Если название бледное, заметки пока нет.'],
  'Each name or dot is a place. Tap it to read its lore. A pale one has no note yet.': ['Chaque nom ou point est un lieu. Touchez-le pour lire son lore. S\'il est pâle, il n\'a pas encore de note.', 'Каждое название и каждая точка — это место. Коснитесь, чтобы узнать его лор. Если название бледное, заметки пока нет.'],
  'Come closer': ['Approchez-vous', 'Рассмотрите ближе'],
  'Turn the wheel or use these buttons. Then drag the map with the mouse.': ['Utilisez la molette ou ces boutons. Déplacez ensuite la carte avec la souris.', 'Крутите колёсико или нажимайте эти кнопки. Потом двигайте карту мышью.'],
  'Spread two fingers or use these buttons. Then move the map with one finger.': ['Écartez deux doigts ou utilisez ces boutons. Déplacez ensuite la carte avec un doigt.', 'Разведите два пальца или нажимайте эти кнопки. Потом двигайте карту одним пальцем.'],
  'The lore of the place': ['Le lore du lieu', 'Лор этого места'],
  'What happened there, who has to do with it and its quests. “Open its map” takes you into the place.': ['Ce qui s\'y est passé, qui y est lié et ses quêtes. « Ouvrir sa carte » vous emmène dans le lieu.', 'Что там произошло, кто с ним связан и какие там квесты. Кнопка «Открыть его карту» ведёт внутрь.'],
  'The way back out': ['Le chemin du retour', 'Путь обратно'],
  'Click a name in this line to go back to a larger map.': ['Cliquez sur un nom de cette ligne pour revenir à une carte plus grande.', 'Нажмите на название в этой строке, чтобы вернуться к карте крупнее.'],
  'Names in English, French and Russian all work.': ['Les noms anglais, français et russes fonctionnent.', 'Можно искать по-английски, по-французски и по-русски.'],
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

/** One line of `points`: "name | note of the place | its own map | x | y | width | height", in percent of the picture. The French name may follow. */
function readPoint(line) {
  const parts = asText(line).split('|').map(p => p.trim());
  const [x, y, w, h] = parts.slice(3, 7).map(n => n === '' ? NaN : Number(n));
  if (parts.length < 7 || parts.length > 8 || !parts[0] || ![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  return { name: parts[0], place: parts[1], map: parts[2], x, y, w, h, ...(parts[7] ? { fr: parts[7] } : {}) };
}

function readMap({ path, name, fm }) {
  const to = value => linksIn(value)[0] || '';
  return {
    path, name, title: asText(fm.name_en) || name, names: allNames(name, fm), local: { fr: asText(fm.name_fr), ru: asText(fm.name_ru) },
    game: gamesNamed(fm.work)[0] || '', from: `${to(fm.work).replace(' (MMORPG)', '')} ${asText(fm.version)}`.trim(), kind: asText(fm.kind), picture: asText(fm.picture), place: to(fm.place), inside: to(fm.inside), versionOf: to(fm.version_of), version: asText(fm.version),
    summary: asText(fm.summary), points: listOf(fm.points).map(readPoint).filter(Boolean),
  };
}

const holds = (p, x, y) => Math.abs(x - p.x) <= p.w / 2 && Math.abs(y - p.y) <= p.h / 2;
/** The place under a spot. Boxes overlap: the smallest one counts. */
const pointAt = (points, x, y) => points.filter(p => holds(p, x, y)).reduce((a, p) => !a || p.w * p.h < a.w * a.h ? p : a, null);

/** The name or dot at a spot of the screen: { x, y, w, h } around their middle. The one whose middle is nearest wins. */
function markAt(marks, x, y, slop) {
  const on = marks.filter(m => Math.abs(x - m.x) <= m.w / 2 + slop && Math.abs(y - m.y) <= m.h / 2 + slop);
  return on.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || null;
}

/** The place nearest to a finger, if it is within `far` pixels. `w` and `h`: how large the whole picture is shown. */
function nearPoint(points, x, y, w, h, far) {
  const off = p => Math.hypot(Math.max(0, Math.abs(x - p.x) - p.w / 2) * w / 100, Math.max(0, Math.abs(y - p.y) - p.h / 2) * h / 100);
  const near = points.reduce((a, p) => !a || off(p) < off(a) ? p : a, null);
  return near && off(near) <= far ? near : null;
}

/** The maps from the outermost one down to this one. */
function wayUp(maps, name) {
  const way = [];
  for (let m = maps.find(o => o.name === name); m && !way.includes(m); m = maps.find(o => o.name === m.inside)) way.unshift(m);
  return way;
}

/** The newest drawing of the same land in the same game. An older one names it in `version_of`. */
const newestOf = (maps, map) => (map.versionOf && maps.find(m => m.name === map.versionOf)) || map;
const isNewest = (maps, map) => newestOf(maps, map) === map;

/** "1.37 of October 2014" -> 2014, or 0 for the version the game has now. */
const drawnIn = map => Number((map.version.match(/\b(?:19|20)\d\d\b/) || [0])[0]);

/** All drawings of one land, the newest first. */
function versionsOf(maps, map) {
  const top = newestOf(maps, map);
  return [top, ...maps.filter(m => m !== top && m.versionOf === top.name).sort((a, b) => drawnIn(b) - drawnIn(a))];
}

/** What the list of versions says: "2014 (WAKFU 1.37)". */
const callVersion = map => `${drawnIn(map) || tr('Today')} (${[map.game, (map.version.match(/\d+(?:\.\d+)+/) || [''])[0]].filter(Boolean).join(' ')})`;

/** World maps first, then the ones with more places. */
const byReach = (a, b) => (b.kind === 'world map') - (a.kind === 'world map') || b.points.length - a.points.length;

/** Where a place can be seen: as a point on a larger map, else on a map of its own. */
function whereShown(maps, place, game = '') {
  const list = [...maps].sort((a, b) => (b.game === game) - (a.game === game) || isNewest(maps, b) - isNewest(maps, a) || byReach(a, b));
  const own = list.filter(m => m.place === place);
  for (const map of list) {
    if (game && map.game !== game && own.some(m => m.game === game)) break;
    const point = map.points.find(p => p.place === place);
    if (point) return { map, point };
  }
  return own.length ? { map: own[0], point: null } : null;
}

/** The map the reader sees first: the world map with the most places. */
const startOf = maps => maps.filter(m => m.points.length).sort(byReach)[0] || null;

const UNDER = /\b(mines?|sewers|caves?|cavern|tunnels|temple|school|palace|castle|tower|prison|lair|fungopole|vessel|inside)\b/i;
const GROUPS = [['large', 'Large maps'], ['lands', 'Islands and lands'], ['under', 'Caves, mines and buildings'], ['DOFUS', 'Lands of DOFUS'], ['Waven', 'Islands of Waven']];
const groupOf = m => m.kind === 'world map' ? 'large' : m.game !== 'WAKFU' ? m.game : UNDER.test(m.title) ? 'under' : 'lands';
const groupsOf = maps => GROUPS.map(([id, title]) => ({ id, title, maps: maps.filter(m => groupOf(m) === id) })).filter(g => g.maps.length);

const yearOf = fm => asText(fm.sort_year) === '' ? NaN : Number(asText(fm.sort_year));
/** What the notes tell about a place. `find`: a name -> the path of its note or ''. The closest people stand first: those whose notes link to each other most often. */
function loreOf(place, notes, links, find) {
  const own = links[place] || {}, out = { events: [], who: [], quests: [] }, close = new Map();
  for (const n of notes) {
    const times = ((links[n.path] || {})[place] || 0) + (own[n.path] || 0);
    if (n.type === 'event' && linksIn(n.fm.where).some(to => find(to) === place)) out.events.push(n);
    if (n.type === 'character' && times) { out.who.push(n); close.set(n, times); }
    if (n.type === 'quest' && (links[n.path] || {})[place]) out.quests.push(n);
  }
  const year = n => { const y = yearOf(n.fm); return Number.isFinite(y) ? y : Infinity; };
  out.events.sort((a, b) => (year(a) === year(b) ? 0 : year(a) - year(b)) || byName(a.name, b.name));
  out.who.sort((a, b) => close.get(b) - close.get(a) || byName(a.name, b.name));
  out.quests.sort((a, b) => byName(a.name, b.name));
  return out;
}

/** The world of the maps is the one after the Chaos: what is older stands apart. */
const splitEvents = (events, chaos) => ({
  before: events.filter(n => yearOf(n.fm) < chaos), after: events.filter(n => yearOf(n.fm) >= chaos), undated: events.filter(n => !Number.isFinite(yearOf(n.fm))),
});

/** Boxes that cover none before them. Each one tries its places from its `tries`, up and down: { x, y, w, h }, or null when there is no room. */
function freeSpots(boxes, room) {
  const set = [];
  const free = b => b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= room.w && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= room.h
    && !set.some(o => o && Math.abs(o.x - b.x) < (o.w + b.w) / 2 + 3 && Math.abs(o.y - b.y) < (o.h + b.h) / 2 + 2);
  for (const { x, y, w, h, tries } of boxes) set.push(tries ? tries.map(dy => ({ x, y: y + dy, w, h })).find(free) || null : { x, y, w, h });
  return set;
}

const NEAREST = 4;
/** How the picture lies in its box. `z`: 1 shows it whole; `cx`, `cy`: which spot of it is in the middle, from 0 to 1. */
function frame(box, pic, { z, cx, cy }) {
  z = clamp(z, 1, NEAREST);
  const k = Math.min(box.w / pic.w, box.h / pic.h) * z;
  const lay = (room, size, c) => size <= room ? (room - size) / 2 : clamp(room / 2 - c * size, room - size, 0);
  const x = lay(box.w, pic.w * k, cx), y = lay(box.h, pic.h * k, cy);
  return { k, x, y, z, cx: (box.w / 2 - x) / (pic.w * k), cy: (box.h / 2 - y) / (pic.h * k) };
}

/** Closer or farther by a factor. The spot at x, y of the box stays where it is. */
function zoomed(box, pic, at, by, x, y) {
  const z = clamp(at.z * by, 1, NEAREST), k = at.k * z / at.z;
  const px = (x - at.x) / at.k, py = (y - at.y) / at.k;
  return { z, cx: (px + (box.w / 2 - x) / k) / pic.w, cy: (py + (box.h / 2 - y) / k) / pic.h };
}

const logic = { WORDS, tr, speak: code => { lang = code; }, readPoint, readMap, pointAt, markAt, nearPoint, wayUp, newestOf, versionsOf, callVersion, whereShown, startOf, groupOf, groupsOf, loreOf, splitEvents, freeSpots, frame, zoomed };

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
    const inner = this.main.createDiv({ cls: 'lp-inner' });
    inner.createEl('p', { text: tr('The notes could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
    inner.createEl('button', { cls: 'lp-main', text: tr('Try again') }).onclick = () => { this.main.empty(); this.load_(); };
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
    root.addClass('lore-map');
    root.toggleClass('is-ru', lang === 'ru');
    this.bar = root.createDiv({ cls: 'lp-bar' });
    this.fillBar(this.bar.createDiv({ cls: 'lp-bar-left' }));
    this.aroundBtn = helpCorner(this.bar, this.app, 'lp', () => this.startTour());
    this.main = root.createDiv({ cls: 'lp-page' });
    this.tourEl = root.createDiv({ cls: 'lp-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  searchField(parent, text) {
    const field = this.field = parent.createEl('input', { cls: 'lp-search', attr: { type: 'search', placeholder: text, 'aria-label': text } });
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
    if (had) { const b = this.contentEl.querySelector('.lp-langs [aria-pressed="true"]'); if (b) b.focus(); }
  }

  draw(keep = false) {
    const top = this.main.scrollTop;
    this.main.empty();
    this.aroundBtn.disabled = !this.data;
    const inner = this.main.createDiv({ cls: 'lp-inner' });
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
    this.spotEl = el.createDiv({ cls: 'lp-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'lp-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lp-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lp-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lp-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lp-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lp-main', text: last ? tr('Start exploring') : tr('Next') });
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
    setIcon(parent.createSpan({ cls: ('lp-icon ' + cls).trim(), attr: { 'aria-hidden': 'true' } }), name);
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
    parent.createEl('button', { cls: 'lp-name', text, attr: { 'data-lore': file.path } }).onclick = () => this.openNote(file.path);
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
      const old = parent.querySelector(':scope > .lp-more');
      if (old) old.remove();
      const first = at;
      for (const x of all.slice(at, at + size)) one(parent, x);
      at += size;
      if (at < all.length) parent.createEl('button', { cls: 'lp-more', text: `${tr('Show more')} (${all.length - at})` }).onclick = more;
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
    this.listEl = inner.createDiv({ cls: 'lp-list' });
    this.cardEl = inner.createDiv({ cls: 'lp-card' });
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
    if (!this.listEl.children.length) this.listEl.createEl('p', { cls: 'lp-soft', text: tr('Nothing found.') });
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
    const back = card.createEl('button', { cls: 'lp-to-list' });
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
    const box = card.createDiv({ cls: 'lp-part' });
    const head = box.createEl('h3');
    this.drawIcon(head, icon);
    head.appendText(title);
    return box;
  }

  row(parent, id, title, text) {
    const b = parent.createEl('button', { cls: 'lp-row', attr: { 'data-id': id, 'aria-pressed': 'false' } });
    b.createSpan({ cls: 'lp-row-name', text: title });
    if (text) b.createSpan({ cls: 'lp-soft', text });
    b.onclick = () => this.pick(id);
    return b;
  }
}

class View extends ListView {
  constructor(leaf, plugin) {
    super(leaf, plugin);
    this.mapName = ''; // the map that is open; '' shows the gallery
    this.shelf = ''; // 'all' while the gallery with all maps is open
    this.look = { z: 1, cx: .5, cy: .5 };
  }

  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore map'); }
  getIcon() { return ICON; }

  async onOpen() {
    this.registerEvent(this.app.workspace.on('lore-font', () => this.lay())); // the names are wider or narrower now
    return super.onOpen();
  }

  build() {
    super.build();
    this.hitsEl = this.contentEl.createDiv({ cls: 'lp-hits' });
    this.hitsEl.hide();
    this.field.onkeydown = this.hitsEl.onkeydown = ev => {
      const all = [...this.hitsEl.querySelectorAll('button')], at = all.indexOf(ev.target);
      if (ev.key === 'Escape' && this.query) { ev.preventDefault(); this.clearSearch(); this.field.focus(); }
      if (ev.key === 'Enter' && at < 0 && all.length) { ev.preventDefault(); all[0].click(); }
      const step = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
      if (step && all.length) { ev.preventDefault(); (all[at + step] || (step < 0 ? this.field : all[at])).focus(); }
    };
  }

  fillBar(bar) {
    this.searchField(bar, tr('Find a place or a map'));
    bar.createEl('button', { cls: 'lp-main', text: tr('Surprise me') }).onclick = () => this.surprise();
    this.toolsEl = bar.createDiv({ cls: 'lp-pages' });
  }

  async read() {
    const all = this.notes().map(({ path, name, fm }) => ({ path, name, type: asText(fm.type), fm }));
    const { resolvedLinks = {} } = this.app.metadataCache;
    const some = ({ path, name, type, fm }) => ({ path, name, type, fm: { name_fr: fm.name_fr, name_ru: fm.name_ru, where: fm.where, when: fm.when, sort_year: fm.sort_year }, links: resolvedLinks[path] });
    return { maps: all.filter(n => n.type === 'map'), notes: all.filter(n => ['event', 'character', 'quest'].includes(n.type)).map(some) };
  }

  prepare({ maps, notes }) {
    const data = { maps: maps.map(readMap), notes };
    data.by = new Map(data.maps.map(m => [m.name, m]));
    if (!this.shelf && !data.by.has(this.mapName)) this.start(data);
    if (this.at && !this.pointOf(this.at, data)) this.at = null;
    return data;
  }

  start(data = this.data) {
    const map = startOf(data.maps);
    this.mapName = map ? map.name : '';
    this.shelf = map ? '' : 'all';
    this.at = null;
    this.read_ = false;
    this.look = { z: 1, cx: .5, cy: .5 };
  }

  /* ---- Names ---- */

  noteOf(name) {
    const file = name && this.app.metadataCache.getFirstLinkpathDest(name, '');
    return file ? { path: file.path, name: baseName(file.path), fm: (this.app.metadataCache.getFileCache(file) || {}).frontmatter || {} } : null;
  }

  callNote(n) { return localName(n.fm) || n.name.replace(/ \(quest\)$/, ''); }

  /** The name a map has in the game. In Russian the note of the place helps, when both have one name. */
  callMap(m) { return m.local[lang] || (lang !== 'en' && m.title === m.place && this.call(m.place)) || m.title; }

  callPoint(p) { const own = this.data.by.get(p.map); return own ? this.callMap(own) : (lang === 'fr' && p.fr) || (lang !== 'en' && p.name === p.place && this.call(p.place)) || p.name; }

  pointOf(name, data = this.data) { const map = data.by.get(this.mapName); return map && map.points.find(p => p.name === name) || null; }

  isNarrow() { return this.contentEl.clientWidth <= 720; }

  /* ---- Going from map to map ---- */

  openMap(name, point = null, focus = true) {
    this.clearSearch();
    if (!this.data.by.has(name)) return; // a result from before the game was changed
    this.mapName = name;
    this.shelf = '';
    this.look = { z: 1, cx: .5, cy: .5 };
    this.at = null;
    this.read_ = false;
    this.draw();
    this.move(this.listEl, 'is-new');
    if (point) this.pick(point, focus);
    else if (focus) this.cardEl.querySelector('h2').focus({ preventScroll: true });
  }

  openShelf() {
    this.clearSearch();
    this.shelf = 'all';
    this.draw();
  }

  goTo(key) {
    const { maps } = this.data;
    const map = maps.find(m => key === m.path || key.startsWith(m.path + '/'));
    if (map) return this.openMap(map.name, (map.points.find(p => p.name === key.slice(map.path.length + 1)) || {}).name, false);
    const now = this.data.by.get(this.mapName);
    const place = maps.flatMap(m => [m.place, ...m.points.map(p => p.place)]).find(p => p && (this.noteOf(p) || {}).path === key);
    const spot = place && whereShown(maps, place, now && !this.shelf ? now.game : '');
    if (spot) this.openMap(spot.map.name, spot.point && spot.point.name, false);
  }

  surprise() {
    if (!this.data) return;
    const maps = this.newest();
    const all = maps.flatMap(m => m.points.filter(p => p.place && !(m.name === this.mapName && p.name === this.at)).map(p => [m.name, p.name]));
    const small = maps.filter(m => m.place && !m.points.length && m.name !== this.mapName).map(m => [m.name, null]);
    const from = all.length ? all : small;
    if (from.length) this.openMap(...from[Math.floor(Math.random() * from.length)]);
  }

  /* ---- The search ---- */

  clearSearch() { this.query = this.field.value = ''; this.found(); }

  found() {
    if (!this.data || !this.hitsEl) return;
    if (this.shelf) { this.hitsEl.hide(); if (this.galleryEl) this.drawGallery(); return; }
    const asked = !!plainKey(this.query);
    this.hitsEl.empty();
    this.hitsEl.toggle(asked);
    if (!asked) return;
    this.hitsEl.style.top = `${this.bar.offsetHeight}px`;
    const hits = this.findAll().slice(0, 12);
    if (!hits.length) this.hitsEl.createEl('p', { cls: 'lp-soft', text: tr('Nothing found.') });
    for (const m of hits) {
      const b = this.hitsEl.createEl('button', { cls: 'lp-row' });
      if (m.p) { // a place without a map of its own
        b.createSpan({ cls: 'lp-row-name', text: this.callPoint(m.p) });
        b.createSpan({ cls: 'lp-soft', text: `${this.callMap(m.on)} · ${m.on.game}` });
        b.onclick = () => this.openMap(m.on.name, m.p.name);
        continue;
      }
      b.createSpan({ cls: 'lp-row-name', text: this.callMap(m) });
      b.createSpan({ cls: 'lp-soft', text: [m.place && this.call(m.place) !== this.callMap(m) && this.call(m.place), m.game].filter(Boolean).join(' · ') });
      b.onclick = () => this.openFound(m);
    }
  }

  /** One map for each land. The older drawings are in the list of versions on its page. */
  newest() { return this.data.maps.filter(m => isNewest(this.data.maps, m)); }

  /** A map goes by its own names, by those of its older versions and by those of its place. */
  namesOfMap(m) { const place = this.noteOf(m.place); return [...versionsOf(this.data.maps, m).flatMap(v => v.names.filter(n => n !== v.name)), ...(place ? allNames(place.name, place.fm) : [])]; }

  findMaps() {
    return findNamed(this.newest(), this.query, m => this.namesOfMap(m), (a, b) => byReach(a, b) || byName(a.title, b.title)).map(h => h.item);
  }

  /** Maps, and the places that have no map of their own: { p, on }. */
  findAll() {
    const maps = this.newest(), spots = maps.flatMap(on => on.points.filter(p => !this.data.by.has(p.map)).map(p => ({ p, on })));
    const namesOf = ({ p }) => { const place = p.place && this.noteOf(p.place); return [p.name, p.fr, ...(place ? allNames(place.name, place.fm) : [])].filter(Boolean); };
    return findNamed([...maps, ...spots], this.query, x => x.p ? namesOf(x) : this.namesOfMap(x),
      (a, b) => !!a.p - !!b.p || (a.p ? byName(a.p.name, b.p.name) : byReach(a, b) || byName(a.title, b.title))).map(h => h.item);
  }

  /** A place that stands on a larger map is shown there. */
  openFound(m) {
    const up = this.data.by.get(m.inside), point = up && up.points.find(p => p.map === m.name);
    if (point) this.openMap(up.name, point.name);
    else this.openMap(m.name);
  }

  /* ---- The page ---- */

  drawPage(inner) {
    this.drawTools();
    if (this.watch) this.watch.disconnect();
    this.galleryEl = this.stage = null;
    if (!this.data.maps.length) { this.hitsEl.hide(); return this.drawNone(inner); }
    if (this.shelf) {
      this.galleryEl = inner.createDiv({ cls: 'lp-gallery' });
      inner.addClass('is-gallery');
      return this.drawGallery();
    }
    const map = this.data.by.get(this.mapName);
    this.listEl = inner.createDiv({ cls: 'lp-list lp-side' });
    this.cardEl = inner.createDiv({ cls: 'lp-card' });
    this.drawWay(map);
    this.drawStage(map);
    this.drawCard();
    this.press();
    this.found(); // the results of a search are those of the notes and the language of now
  }

  drawNone(inner) {
    const card = inner.createDiv({ cls: 'lp-card' });
    this.title(card, tr('No maps from {0} yet', chosenGame(this.app)));
    card.createEl('p', { text: tr('So far we have maps from WAKFU, DOFUS and Waven.') });
    card.createDiv({ cls: 'lp-actions' }).createEl('button', { cls: 'lp-main', text: tr('Show all games') }).onclick = () => this.app.workspace.trigger('lore-pick-game', '');
  }

  drawTools() {
    this.toolsEl.empty();
    const { maps } = this.data, first = startOf(maps);
    if (!first) return; // no maps at all
    const now = this.shelf || this.data.by.get(this.mapName).game;
    const box = this.toolsEl.createDiv({ cls: 'lore-joined', attr: { role: 'group', 'aria-label': tr('Which game') } });
    const button = (text, on, act) => { box.createEl('button', { text, attr: { 'aria-pressed': String(on) } }).onclick = () => { act(); const b = this.toolsEl.querySelector('[aria-pressed="true"]'); if (b) b.focus(); }; };
    for (const game of GAMES) {
      const large = startOf(maps.filter(m => m.game === game));
      if (large) button(game, now === game, () => this.openMap(large.name, null, false));
    }
    button(tr('All maps'), now === 'all', () => this.openShelf());
  }

  drawGallery() {
    const box = this.galleryEl;
    box.empty();
    const fitting = plainKey(this.query) ? new Set(this.findMaps()) : null;
    const groups = groupsOf(this.newest().filter(m => !fitting || fitting.has(m)));
    if (!groups.length) box.createEl('p', { cls: 'lp-soft', text: tr('Nothing found.') });
    for (const g of groups) {
      box.createEl('h2', { text: tr(g.title) }).createSpan({ cls: 'lp-count', text: String(g.maps.length) });
      const grid = box.createDiv({ cls: 'lp-grid' });
      for (const m of [...g.maps].sort((a, b) => b.points.length - a.points.length || byName(this.callMap(a), this.callMap(b)))) {
        const b = grid.createEl('button', { cls: 'lp-tile' });
        const file = this.pictureOf(m);
        if (file) b.createEl('img', { attr: { src: this.app.vault.getResourcePath(file), alt: '', loading: 'lazy' } }).onerror = ev => ev.target.remove();
        b.createSpan({ text: this.callMap(m) });
        b.onclick = () => this.openMap(m.name);
      }
    }
    if (groups.length) box.createEl('p', { cls: 'lp-soft lp-foot', text: tr('Picture: {0}, © Ankama', [...new Set(groups.flatMap(g => g.maps).map(m => m.from))].join(', ')) });
  }

  pictureOf(m) { return this.app.vault.getResourcePath && m.picture ? this.app.metadataCache.getFirstLinkpathDest(m.picture, m.path) : null; }

  drawWay(map) {
    const nav = this.listEl.createEl('nav', { cls: 'lp-out', attr: { 'aria-label': tr('The way to this map') } });
    const top = newestOf(this.data.maps, map), way = wayUp(this.data.maps, map.inside ? map.name : top.name).map(m => m === top ? map : m); // an older map hangs where the newest one does
    way.forEach((m, i) => {
      if (i) nav.createSpan({ cls: 'lp-soft', text: '›', attr: { 'aria-hidden': 'true' } });
      if (m === map) return nav.createEl('strong', { text: this.callMap(m), attr: { 'aria-current': 'page' } });
      const from = m.points.find(p => p.map === way[i + 1].name || p.map === newestOf(this.data.maps, way[i + 1]).name); // the place the reader comes out of
      nav.createEl('button', { text: this.callMap(m) }).onclick = () => this.openMap(m.name, from && from.name);
    });
    this.drawVersions(map);
  }

  /** The list of versions, when the game drew this land more than once. */
  drawVersions(map) {
    const all = versionsOf(this.data.maps, map);
    if (all.length < 2) return;
    const line = this.listEl.createEl('label', { cls: 'lp-filters lp-versions' });
    line.createSpan({ text: tr('Version of this map') });
    const pick = line.createEl('select');
    for (const m of all) pick.createEl('option', { text: callVersion(m), attr: { value: m.name } });
    pick.value = map.name;
    pick.onchange = () => {
      this.openMap(pick.value, null, false);
      const again = this.listEl.querySelector('.lp-versions select');
      if (again) again.focus({ preventScroll: true });
    };
  }

  /* ---- The map ---- */

  drawStage(map) {
    const stage = this.stage = this.listEl.createDiv({ cls: 'lp-stage', attr: { role: 'group', 'aria-label': tr('Map: {0}', this.callMap(map)) } });
    this.pic = null; // its size is known when it has loaded
    this.spots = [];
    this.marks = []; // the names and dots as they stand now
    const file = this.pictureOf(map);
    const failed = () => { stage.empty(); stage.addClass('is-broken'); stage.createEl('p', { text: tr('The picture did not load.') }); };
    this.listEl.createEl('p', { cls: 'lp-soft lp-credit', text: tr('Picture: {0}, © Ankama', map.from) });
    if (!file) return failed();
    const img = this.img = stage.createEl('img', { attr: { alt: '', draggable: 'false' } });
    img.onerror = failed;
    img.onload = () => {
      if (this.stage !== stage) return;
      this.pic = { w: img.naturalWidth, h: img.naturalHeight };
      stage.style.setProperty('--lp-shape', String(this.pic.w / this.pic.h));
      stage.addClass('is-ready');
      this.lay();
    };
    img.src = this.app.vault.getResourcePath(file);
    for (const p of map.points) {
      const el = stage.createEl('button', { cls: 'lp-spot-on' + (p.place ? '' : ' is-bare'), attr: { 'data-id': p.name, 'aria-pressed': 'false', 'aria-label': this.callPoint(p) + (p.place ? '' : `. ${tr('No note yet')}`) } });
      const label = el.createSpan({ cls: 'lp-label', text: this.callPoint(p) });
      this.spots.push({ p, el, label });
    }
    [...this.spots].sort((a, b) => b.p.w * b.p.h - a.p.w * a.p.h).forEach(({ el }, i) => el.style.setProperty('--lp-level', String(i + 1))); // the smallest lies on top
    const tools = stage.createDiv({ cls: 'lp-zoom is-square lore-joined is-tall' });
    for (const [icon, name, act] of [['plus', 'Closer', () => this.zoom(1.5)], ['minus', 'Farther', () => this.zoom(1 / 1.5)], ['maximize', 'Whole map', () => { this.look = { z: 1, cx: .5, cy: .5 }; this.lay(); }]]) {
      const b = tools.createEl('button', { attr: { 'aria-label': tr(name) } });
      setIcon(b, icon);
      b.onclick = act;
    }
    this.wire(stage, map);
    const { fonts } = stage.ownerDocument;
    if (fonts) fonts.ready.then(() => { if (this.stage === stage) this.nameSpots(); }); // the names have their true width now
    const { ResizeObserver } = stage.ownerDocument.defaultView;
    if (ResizeObserver) { this.watch = new ResizeObserver(() => this.lay()); this.watch.observe(stage); }
  }

  onClose() { if (this.watch) this.watch.disconnect(); return super.onClose(); }

  room() { return { w: this.stage.clientWidth, h: this.stage.clientHeight }; }

  /** Puts the picture, the places and the names where they belong now. */
  lay() {
    const { stage, pic, img } = this;
    if (!stage || !pic || !stage.clientWidth) return;
    const f = this.look = frame(this.room(), pic, this.look);
    Object.assign(img.style, { width: `${pic.w}px`, height: `${pic.h}px`, transform: `translate(${f.x}px, ${f.y}px) scale(${f.k})` });
    stage.toggleClass('is-near', f.z > 1);
    const w = pic.w * f.k / 100, h = pic.h * f.k / 100;
    for (const { p, el } of this.spots) Object.assign(el.style, { left: `${f.x + (p.x - p.w / 2) * w}px`, top: `${f.y + (p.y - p.h / 2) * h}px`, width: `${p.w * w}px`, height: `${p.h * h}px` });
    this.nameSpots();
  }

  /** A name is only shown where it covers no other name: in the middle of a large place, below a small one, so that the drawing stays in view.
      Where there is no room, a dot stands for the place. The picked place and the larger ones come first. */
  nameSpots() {
    if (!this.pic) return;
    const at = this.stage.getBoundingClientRect(), { w, h } = this.room();
    const all = [...this.spots].sort((a, b) => (b.p.name === this.at) - (a.p.name === this.at) || b.p.w * b.p.h - a.p.w * a.p.h)
      .map(s => { const r = s.el.getBoundingClientRect(); return { ...s, x: r.left - at.left + r.width / 2, y: r.top - at.top + r.height / 2, h: r.height, lw: s.label.offsetWidth, lh: s.label.offsetHeight }; });
    const under = s => s.h / 2 + s.lh / 2 + 1, inner = s => Math.max(s.h / 2 - s.lh / 2, 14);
    const tries = s => s.h < s.lh * 3.5 ? [under(s), -under(s), inner(s), 0, -inner(s)] : [0, inner(s), -inner(s)];
    const z = this.stage.querySelector('.lp-zoom').getBoundingClientRect(), tools = { x: z.left - at.left + z.width / 2, y: z.top - at.top + z.height / 2, w: z.width, h: z.height };
    const taken = freeSpots([tools, ...all.map(s => ({ x: s.x, y: s.y, w: s.lw, h: s.lh, tries: tries(s) }))], { w, h }).slice(1);
    const names = [tools, ...taken.filter(Boolean)], bare = all.filter((s, i) => !taken[i]);
    const dots = freeSpots([...names, ...bare.map(s => ({ x: s.x, y: s.y, w: 11, h: 11, tries: [0, 8, -8, 14, -14, 20, -20, 26, -26] }))], { w, h }).slice(names.length);
    this.marks = [];
    all.forEach((s, i) => {
      const mark = taken[i] || dots[bare.indexOf(s)] || null;
      s.el.toggleClass('is-named', !!taken[i]);
      s.el.toggleClass('is-hidden', !mark); // no room even for a dot: it comes out when the reader goes closer
      s.el.style.setProperty('--lp-dy', `${((mark || s).y - s.y).toFixed(1)}px`);
      if (mark) this.marks.push({ ...mark, p: s.p });
    });
  }

  zoom(by, x = this.stage.clientWidth / 2, y = this.stage.clientHeight / 2) {
    if (!this.pic) return;
    this.look = zoomed(this.room(), this.pic, this.look, by, x, y);
    this.lay();
  }

  /** Brings a place into view when the reader is close to the map. */
  center(p) {
    if (!this.pic || this.look.z === 1) return;
    const { w, h } = this.room(), { k, x, y } = this.look, px = x + p.x / 100 * this.pic.w * k, py = y + p.y / 100 * this.pic.h * k;
    if (px > 30 && py > 30 && px < w - 30 && py < h - 30) return;
    this.look = { ...this.look, cx: p.x / 100, cy: p.y / 100 };
    this.lay();
  }

  wire(stage, map) {
    const down = new Map();
    let gone = 0, dragged = false, finger = false;
    const spot = ev => { const r = stage.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
    const inTools = ev => ev.target.closest('.lp-zoom');
    stage.addEventListener('wheel', ev => {
      if (!this.pic || ev.deltaY > 0 && this.look.z === 1) return; // the whole map is there already: the page scrolls
      ev.preventDefault();
      const p = spot(ev);
      this.zoom(Math.exp(-clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -120, 120) * .0022), p.x, p.y);
    }, { passive: false });
    stage.onpointerdown = ev => {
      if (ev.button > 1 || inTools(ev)) return;
      finger = ev.pointerType === 'touch';
      if (!finger) down.clear(); // a mouse button let go outside the map never said so
      if (!down.size) { gone = 0; dragged = false; }
      down.set(ev.pointerId, spot(ev));
    };
    stage.onpointermove = ev => {
      if (ev.pointerType === 'mouse' && !ev.buttons && down.delete(ev.pointerId)) { stage.removeClass('is-moving'); return; } // let go outside the map
      const was = down.get(ev.pointerId);
      if (!was || !this.pic) return;
      const now = spot(ev), other = [...down].find(([id]) => id !== ev.pointerId);
      down.set(ev.pointerId, now);
      gone += Math.hypot(now.x - was.x, now.y - was.y);
      if (gone < 5 && !other) return;
      dragged = true;
      if (this.look.z > 1 || other) { stage.addClass('is-moving'); if (!stage.hasPointerCapture(ev.pointerId)) stage.setPointerCapture(ev.pointerId); }
      if (other) {
        const o = other[1], far = Math.hypot(was.x - o.x, was.y - o.y) || 1;
        this.zoom(Math.hypot(now.x - o.x, now.y - o.y) / far, (now.x + o.x) / 2, (now.y + o.y) / 2);
      } else if (this.look.z > 1) {
        const { cx, cy, k } = this.look;
        this.look = { ...this.look, cx: cx - (now.x - was.x) / (this.pic.w * k), cy: cy - (now.y - was.y) / (this.pic.h * k) };
        this.lay();
      }
    };
    stage.onpointerup = stage.onpointercancel = ev => { down.delete(ev.pointerId); if (!down.size) stage.removeClass('is-moving'); };
    /** What lies under the pointer: a name or a dot first, then the box of a place. A finger may land beside it. */
    const under = ev => {
      if (!this.pic || inTools(ev)) return null;
      const { k, x, y } = this.look, s = spot(ev), w = this.pic.w * k, h = this.pic.h * k, px = (s.x - x) / w * 100, py = (s.y - y) / h * 100;
      const mark = markAt(this.marks, s.x, s.y, finger ? 8 : 2);
      return mark ? mark.p : pointAt(map.points, px, py) || (finger ? nearPoint(map.points, px, py, w, h, 24) : null);
    };
    const light = p => { for (const s of this.spots) s.el.toggleClass('is-over', s.p === p); stage.toggleClass('is-over', !!p); };
    stage.addEventListener('pointermove', ev => { if (ev.pointerType !== 'touch') light(ev.buttons ? null : under(ev)); });
    stage.onpointerleave = () => light(null);
    stage.addEventListener('click', ev => {
      if (inTools(ev) || !this.pic) return;
      const button = ev.target.closest('[data-id]');
      if (!ev.detail) { if (button) this.pick(button.dataset.id); return; } // the keyboard or a screen reader
      if (dragged) { dragged = false; return; }
      const hit = under(ev);
      if (hit) this.pick(hit.name);
    });
    stage.onfocusin = ev => {
      stage.scrollTop = stage.scrollLeft = 0;
      const p = ev.target.dataset.id && ev.target.matches(':focus-visible') && this.pointOf(ev.target.dataset.id);
      if (p) this.center(p);
    };
  }

  /* ---- The card ---- */

  pick(id, focus = true) {
    this.at = id;
    this.read_ = true;
    this.press();
    this.drawCard();
    this.move(this.cardEl, 'is-new');
    const p = this.pointOf(id);
    if (p) this.center(p);
    this.nameSpots();
    if (this.isNarrow()) this.main.scrollTop = 0;
    if (focus) this.cardEl.querySelector('h2').focus({ preventScroll: true });
  }

  /** On a narrow screen a picked place takes the turn of the map. What is about the map itself stands below it. */
  drawCard() {
    const card = this.cardEl, map = this.data.by.get(this.mapName), p = this.at && this.pointOf(this.at);
    card.empty();
    card.parentElement.toggleClass('is-reading', !!p && this.read_);
    card.parentElement.toggleClass('is-both', !p);
    if (p) {
      const back = card.createEl('button', { cls: 'lp-to-list' });
      this.drawIcon(back, 'arrow-left');
      back.appendText(tr('Back to the map'));
      back.onclick = () => {
        this.read_ = false;
        card.parentElement.removeClass('is-reading');
        this.move(this.listEl, 'is-back');
        this.lay();
        const b = this.listEl.querySelector('[data-id][aria-pressed="true"]');
        if (b) b.focus({ preventScroll: true });
      };
      this.placeCard(card, this.noteOf(p.place), p.name, this.data.by.get(p.map), `${map.path}/${p.name}`, map);
    } else if (map.points.length && map.kind === 'world map') this.worldCard(card, map);
    else this.placeCard(card, this.noteOf(map.place), map.title, map, map.path, map);
    card.scrollTop = 0;
  }

  /** The large map itself: what it is, and its places as a list. */
  worldCard(card, map) {
    this.title(card, this.callMap(map));
    const place = this.noteOf(map.place);
    if (place && asText(place.fm.summary)) this.rich(card.createEl('p'), asText(place.fm.summary));
    card.createEl('p', { text: tr(this.byFinger() ? 'Tap a place on the map or pick one here.' : 'Click a place on the map or pick one here.') });
    this.seeIn(card, place ? place.path : map.path, map.path, this.callMap(map));
    this.spotPart(card, map);
    if (place) this.lastButtons(card, null, place.path);
  }

  /** The places on a map as a list. */
  spotPart(card, map) {
    const box = this.part(card, 'map-pin', tr('Places on this map')).createDiv({ cls: 'lp-names' });
    for (const p of [...map.points].sort((a, b) => byName(this.callPoint(a), this.callPoint(b)))) {
      const b = box.createEl('button', { cls: 'lp-go' + (p.place ? '' : ' is-bare'), text: this.callPoint(p) });
      b.onclick = () => this.pick(p.name);
    }
  }

  /** A place: its note, what the notes tell about it, and its maps. `own` is the map of the place, `shown` the one that is open. */
  placeCard(card, place, name, own, key, shown) {
    const called = own ? this.callMap(own) : name;
    const title = place ? this.callNote(place) : called;
    this.title(card, title);
    if (place && called !== title) card.createEl('p', { cls: 'lp-soft', text: tr('On the map: {0}', called) });
    if (!place) {
      if (own === shown && own.summary) card.createEl('p', { text: own.summary });
      card.createEl('p', { cls: 'lp-soft', text: tr(own === shown ? 'No note about this place yet' : 'No note yet') });
      this.seeIn(card, own ? own.path : '', key, title);
      if (own === shown && own.points.length) this.spotPart(card, own);
      return this.lastButtons(card, own === shown ? null : own, own === shown ? own.path : '');
    }
    if (asText(place.fm.summary)) this.rich(card.createEl('p'), asText(place.fm.summary));
    this.seeIn(card, place.path, key, title);
    if (own === shown && own.points.length) this.spotPart(card, own); // a land with its districts
    const links = Object.fromEntries(this.data.notes.map(n => [n.path, n.links]));
    links[place.path] = (this.app.metadataCache.resolvedLinks || {})[place.path];
    const lore = loreOf(place.path, this.data.notes, links, to => (this.noteOf(to) || {}).path || '');
    this.eventPart(card, lore.events);
    for (const [icon, head, list] of [['user', 'Who has to do with it', lore.who], ['scroll-text', 'Quests', lore.quests]]) if (list.length) this.namePart(this.part(card, icon, tr(head)), list);
    const more = this.data.maps.filter(m => m.place === place.name && m !== own && m !== shown && isNewest(this.data.maps, m) && newestOf(this.data.maps, shown) !== m);
    if (more.length) {
      const box = this.part(card, 'map', tr('More maps of this place')).createDiv({ cls: 'lp-names' });
      for (const m of more) box.createEl('button', { cls: 'lp-go', text: m.game === shown.game ? this.callMap(m) : `${this.callMap(m)} (${m.game})` }).onclick = () => this.openMap(m.name);
    }
    this.lastButtons(card, own === shown ? null : own, place.path);
  }

  lastButtons(card, own, path) {
    const box = card.createDiv({ cls: 'lp-actions' });
    if (own) box.createEl('button', { cls: 'lp-main', text: tr('Open its map') }).onclick = () => this.openMap(own.name);
    if (path) box.createEl('button', { cls: own ? '' : 'lp-main', text: tr('Open the note') }).onclick = () => this.openNote(path);
    if (path && lang !== 'en') card.createEl('p', { cls: 'lp-soft lp-foot', text: tr('Most notes are in English.') });
  }

  eventPart(card, events) {
    if (!events.length) return;
    const box = this.part(card, 'calendar-days', tr('What happened here'));
    const chaos = yearOf((this.noteOf('Ogrest\'s Chaos') || { fm: {} }).fm);
    const { before, after, undated } = splitEvents(events, Number.isFinite(chaos) ? chaos : -Infinity);
    for (const [head, list] of [['Before Ogrest\'s Chaos, when the world looked different', before], ['From Ogrest\'s Chaos on', after], ['Year not known', undated]]) {
      if (!list.length) continue;
      if (list.length < events.length || list === before) box.createEl('h4', { text: tr(head) });
      this.namePart(box, list, n => asText(n.fm.when));
    }
  }

  namePart(parent, list, more = () => '') {
    this.parts(parent.createDiv({ cls: 'lp-lines' }), list, 5, (box, n) => {
      const line = box.createDiv();
      this.name(line, this.callNote(n), n.path);
      if (more(n)) line.createSpan({ cls: 'lp-soft', text: ` · ${plainText(more(n))}` });
    });
  }

  byFinger() { return this.contentEl.ownerDocument.defaultView.matchMedia('(pointer: coarse)').matches; }

  tourSteps($) {
    const home = [this.mapName, this.shelf, this.at, this.read_, this.look, this.query];
    const world = startOf(this.data.maps), finger = this.byFinger();
    const set = (map, at) => () => { this.query = this.field.value = ''; this.hitsEl.hide(); this.mapName = map; this.shelf = ''; this.at = at; this.read_ = !!at; this.look = { z: 1, cx: .5, cy: .5 }; this.draw(); };
    const back = () => { [this.mapName, this.shelf, this.at, this.read_, this.look, this.query] = home; this.field.value = this.query; };
    const full = world && [...world.points].sort((a, b) => !!b.place - !!a.place || b.w * b.h - a.w * a.h).find(p => this.data.by.has(p.map));
    if (!full) return { steps: [[null, () => this.field, tr('Find a place or a map'), tr('Names in English, French and Russian all work.')]], back };
    const inside = this.data.by.get(full.map);
    return {
      steps: [
        [set(world.name, null), $('.lp-stage'), tr('Places on the map'), tr(finger ? 'Each name or dot is a place. Tap it to read its lore. A pale one has no note yet.' : 'Each name or dot is a place. Click it to read its lore. A pale one has no note yet.')],
        [set(world.name, null), $('.lp-zoom'), tr('Come closer'), tr(finger ? 'Spread two fingers or use these buttons. Then move the map with one finger.' : 'Turn the wheel or use these buttons. Then drag the map with the mouse.')],
        [set(world.name, full.name), $('.lp-card'), tr('The lore of the place'), tr('What happened there, who has to do with it and its quests. “Open its map” takes you into the place.')],
        [set(inside.name, null), $('.lp-out'), tr('The way back out'), tr('Click a name in this line to go back to a larger map.')],
      ],
      back,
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
