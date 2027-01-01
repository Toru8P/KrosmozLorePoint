loreSite.plugin('lore-mysteries', (require, module) => {
'use strict';
/*
 * Lore Mysteries for the KrosmozLorePoint vault.
 *
 * Shows what is still unsolved in the lore. Everything is read live from the notes. This plugin holds no lore,
 * never changes a note and never goes online. The only thing it saves is the language you picked. Links open in your browser, only when you click them.
 *
 * Part 1: logic, without any screen. Part 2: the screen.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, debounce, setIcon } = obsidian;

/* ------------------------------------------------------------------ Languages */

const LANGS = { en: 'English', fr: 'Français', ru: 'Русский' };
let lang = 'en';

/** Text in the reader's language. The English text is the key; {0}, {1} are filled in. A list holds plural forms, chosen by {0}. */
function tr(key, ...values) {
  const found = WORDS[key];
  let text = lang === 'en' ? PLURALS[key] || key : found ? found[lang === 'fr' ? 0 : 1] : key;
  if (Array.isArray(text)) {
    const form = new Intl.PluralRules(lang).select(Number(values[0]));
    text = form === 'one' ? text[0] : form === 'few' ? text[1] : text[text.length - 1];
  }
  return text.replace(/\{(\d)\}/g, (all, i) => typeof values[i] === 'number' ? values[i].toLocaleString(lang) : values[i] ?? '');
}

/** The language picked in one of the two lore plugins, or else the one of Obsidian. Only this choice is saved, on this device. */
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
      app.workspace.trigger('lore-language', code); // the other lore plugin listens too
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

/** A cell or date that holds only a fixed word, such as "Unknown", in the reader's language. */
const said = text => WORDS[text] ? tr(text) : text;

/** The name of a note in the reader's language, if its properties have one: "Алибер / Альберт" gives the first. */
const localName = fm => lang === 'en' ? '' : asText(fm['name_' + lang]).split(' / ')[0].trim();

/** 2008-10-30 becomes "30 October 2008". Anything else stays as it is. */
function sayDate(text) {
  return asText(text).replace(/\b(\d{4})-(\d{2})(?:-(\d{2}))?\b/g, (all, y, m, d) => {
    if (m < 1 || m > 12 || (d && (d < 1 || d > 31))) return all;
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { year: 'numeric', month: 'long', ...(d && { day: 'numeric' }), timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, d || 1))).replace(/\s?г\.$/, '');
  });
}

// The languages an English text has: [French, Russian]. Unreviewed translations: corrections are welcome.
const WORDS = {
  'OpenDyslexic: a font for readers with dyslexia': ['OpenDyslexic : une police pour les lecteurs dyslexiques', 'OpenDyslexic: шрифт для людей с дислексией'],
  'Switch between light and dark': ['Passer du clair au sombre', 'Светлая или тёмная тема'],
  'Language': ['Langue', 'Язык'],
  'Back': ['Retour', 'Назад'],
  'Next': ['Suivant', 'Далее'],
  'Previous': ['Précédent', 'Предыдущее'],
  'Stop the tour': ['Arrêter la visite', 'Закончить экскурсию'],
  'Open the note': ['Ouvrir la note', 'Открыть заметку'],
  'Show me around': ['Visite guidée', 'Экскурсия'],
  'Reading the notes…': ['Lecture des notes…', 'Читаем заметки…'],
  'Start exploring': ['Commencer à explorer', 'Начать исследовать'],
  '{0} of {1}': ['{0} sur {1}', '{0} из {1}'],
  'Unknown': ['Inconnu', 'Неизвестно'],
  'Who': ['Qui', 'Кто'],
  'Where': ['Où', 'Где'],
  'Why': ['Pourquoi', 'Почему'],
  'When': ['Quand', 'Когда'],
  'Source': ['Source', 'Источник'],
  'Or let luck decide': ['Ou laissez faire le hasard', 'Или доверьтесь случаю'],
  'Most notes are in English.': ['La plupart des notes sont en anglais.', 'Большинство заметок на английском.'],
  'Sources disagree': ['Sources en désaccord', 'Разные версии'],
  'Year unknown': ['Année inconnue', 'Год неизвестен'],
  'Lore mysteries': ['Mystères du lore', 'Загадки лора'],
  'Open lore mysteries': ['Ouvrir les mystères du lore', 'Открыть загадки лора'],
  'Board': ['Tableau', 'Доска'],
  'Search a name': ['Chercher un nom', 'Найти имя'],
  '{0} open': ['{0} à résoudre', 'открыто: {0}'],
  '{0} to discover': ['{0} à découvrir', 'не проверено: {0}'],
  'nothing open': ['rien à résoudre', 'ничего открытого'],
  'No name like this': ['Aucun nom de ce genre', 'Такого имени нет'],
  'Random from this list': ['Au hasard dans cette liste', 'Случайное из списка'],
  'Surprise me': ['Surprise !', 'Удиви меня'],
  'What is still unsolved?': ['Qu\'est-ce qui n\'est pas encore résolu ?', 'Что ещё не разгадано?'],
  'Pick a shelf, search a name or press Surprise me. You see the evidence and decide for yourself what to believe.': ['Choisissez une étagère, cherchez un nom ou cliquez sur Surprise ! Vous voyez les indices et décidez vous-même quoi croire.', 'Выберите полку, найдите имя или нажмите «Удиви меня». Сравните версии и решите сами.'],
  'Nothing open here.': ['Rien à résoudre ici.', 'Здесь ничего открытого.'],
  'Just to discover': ['À découvrir', 'Просто из интереса'],
  'On GitHub': ['Sur GitHub', 'На GitHub'],
  'See what people are working on, or tell us about a problem. These links open in your browser.': ['Voyez sur quoi on travaille, ou signalez-nous un problème. Ces liens s\'ouvrent dans votre navigateur.', 'Посмотрите, над чем идёт работа, или сообщите о проблеме. Эти ссылки откроются в браузере.'],
  'All open issues': ['Tous les signalements ouverts', 'Все открытые обращения'],
  'Open questions': ['Questions ouvertes', 'Открытые вопросы'],
  'Needs a source': ['Source à trouver', 'Нужен источник'],
  'Report a problem': ['Signaler un problème', 'Сообщить о проблеме'],
  'Opens the forms of the project on GitHub in your browser. Nothing is sent until you send it there.': ['Ouvre les formulaires du projet sur GitHub dans votre navigateur. Rien n\'est envoyé tant que vous ne l\'envoyez pas là-bas.', 'Откроет формы проекта на GitHub в браузере. Ничего не отправится, пока вы сами не отправите.'],
  'Opens a form of the project on GitHub in your browser. Nothing is sent until you send it there.': ['Ouvre un formulaire du projet sur GitHub dans votre navigateur. Rien n\'est envoyé tant que vous ne l\'envoyez pas là-bas.', 'Откроет форму проекта на GitHub в браузере. Ничего не отправится, пока вы сами не отправите.'],
  '{0} in total': ['{0} en tout', 'Всего: {0}'],
  'Nothing matches. Try fewer words.': ['Aucun résultat. Essayez avec moins de mots.', 'Ничего не нашлось. Попробуйте меньше слов.'],
  'Show {0} more': ['En afficher {0} de plus', 'Показать ещё {0}'],
  'Narrow this list': ['Filtrer cette liste', 'Сузить список'],
  'All folders': ['Tous les dossiers', 'Все папки'],
  'All kinds': ['Tous les types', 'Все виды'],
  'Major and minor': ['Majeurs et mineurs', 'Важные и мелкие'],
  'Major': ['Majeur', 'Важное'],
  'Minor': ['Mineur', 'Мелкое'],
  'through {0}': ['via {0}', 'связь: {0}'],
  'The vault has nothing open about this name.': ['La base n\'a rien à résoudre sur ce nom.', 'Об этом имени в базе нет ничего открытого.'],
  'This one is no longer open': ['Ce mystère n\'est plus ouvert', 'Эта загадка больше не открыта'],
  'The notes have changed, and "{0}" is not on a shelf any more.': ['Les notes ont changé, et « {0} » n\'est plus sur une étagère.', 'Заметки изменились, и «{0}» больше нет на полке.'],
  'Go to the board': ['Aller au tableau', 'Ко всем загадкам'],
  'I know something about this': ['J\'en sais plus', 'Я знаю больше'],
  'Where this could lead': ['Où cela peut mener', 'Куда это может привести'],
  'Version A': ['Version A', 'Версия A'],
  'Version B': ['Version B', 'Версия B'],
  'Source: {0}': ['Source : {0}', 'Источник: {0}'],
  'Official answer': ['Réponse officielle', 'Официальный ответ'],
  'Possible explanations': ['Explications possibles', 'Возможные объяснения'],
  'What could settle it': ['Ce qui pourrait trancher', 'Что могло бы решить вопрос'],
  'What we do know: {0} facts': [['Ce qu\'on sait : {0} fait', 'Ce qu\'on sait : {0} faits'], ['Что известно: {0} факт', 'Что известно: {0} факта', 'Что известно: {0} фактов']],
  '{0} notes mention this name:': [['{0} note mentionne ce nom :', '{0} notes mentionnent ce nom :'], ['{0} заметка упоминает это имя:', '{0} заметки упоминают это имя:', '{0} заметок упоминают это имя:']],
  'Mentioned in {0} notes': [['Mentionné dans {0} note', 'Mentionné dans {0} notes'], ['Упоминается в {0} заметке', 'Упоминается в {0} заметках', 'Упоминается в {0} заметках']],
  'What sources say about when': ['Ce que les sources disent de la date', 'Что источники говорят о дате'],
  'Why the vault puts it where it is': ['Pourquoi la base le place ici', 'Почему событие стоит именно здесь'],
  'The vault marks this as reported: mostly a wiki or the press tells it, and we have not checked the original.': ['La base marque ceci comme rapporté (reported) : le plus souvent, un wiki ou la presse le dit, et nous n\'avons pas vérifié l\'original.', 'В базе это отмечено как «с чужих слов» (reported): обычно так пишет вики или пресса, а оригинал мы не проверяли.'],
  'We know these words only through somebody else. We have not read or heard the original.': ['Nous ne connaissons ces propos que par quelqu\'un d\'autre. Nous n\'avons ni lu ni entendu l\'original.', 'Эту цитату мы знаем только с чужих слов. Оригинал мы не читали и не слышали.'],
  'Who said it': ['Qui l\'a dit', 'Кто это сказал'],
  'What was said': ['Ce qui a été dit', 'Что было сказано'],
  'How sure we are': ['À quel point on en est sûr', 'Насколько мы уверены'],
  'Where we read it': ['Où nous l\'avons lu', 'Где мы это прочитали'],
  'About': ['À propos de :', 'Заметка:'],
  'Four shelves of problems': ['Quatre étagères de mystères', 'Четыре полки загадок'],
  'Everything here is still unsolved. The number says how many cases a shelf holds.': ['Rien n\'est encore résolu ici. Le nombre indique combien de cas contient une étagère.', 'Здесь всё ещё не разгадано. Число показывает, сколько загадок на полке.'],
  'Nothing is wrong with these. Others tell them, and we have not checked the original yet.': ['Ces faits ne sont pas faux pour autant. D\'autres les racontent, et nous n\'avons pas encore vérifié l\'original.', 'Это не значит, что они неверны. Так говорят другие, а оригинал мы ещё не проверили.'],
  'Inside a shelf': ['Dans une étagère', 'Что на полке'],
  'Type a word or choose a kind to make the list shorter. Click a row to open its case.': ['Tapez un mot ou choisissez un type pour raccourcir la liste. Cliquez sur une ligne pour ouvrir le cas.', 'Введите слово или выберите вид, чтобы сократить список. Нажмите на строку, чтобы открыть загадку.'],
  'Weigh the evidence': ['Pesez les indices', 'Сравните версии'],
  'Each side is shown with its source. Nobody tells you who is right: you decide.': ['Chaque version est donnée avec sa source. Personne ne vous dit qui a raison : à vous de voir.', 'У каждой версии указан источник. Никто не скажет, кто прав: решать вам.'],
  'Read more, or tell us': ['Lisez la suite, ou écrivez-nous', 'Читайте дальше или напишите нам'],
  'Open the note shows all we have. If you know more, the link opens our form on GitHub, and nothing is sent until you send it there.': ['Ouvrir la note montre tout ce que nous avons. Si vous en savez plus, le lien ouvre notre formulaire sur GitHub, et rien n\'est envoyé tant que vous ne l\'envoyez pas là-bas.', '«Открыть заметку» покажет всё, что у нас есть. Если вы знаете больше, ссылка откроет нашу форму на GitHub. Ничего не отправится, пока вы сами не отправите.'],
  'Other cases about the same names. Follow them as far as you like: Back brings you home.': ['D\'autres cas sur les mêmes noms. Suivez-les aussi loin que vous voulez : Retour vous ramène.', 'Другие загадки о тех же именах. Идите по ним сколько угодно: «Назад» вернёт вас обратно.'],
  'Looking for someone?': ['Vous cherchez quelqu\'un ?', 'Ищете кого-то?'],
  'Type a character, place or event to see all that is open about it. Names in other languages work too.': ['Tapez un personnage, un lieu ou un événement pour voir tout ce qui reste à résoudre. Les noms français marchent aussi.', 'Введите имя персонажа, место или событие, чтобы увидеть все загадки о нём. Русские имена тоже подходят.'],
  'Surprise me picks a case you have not seen yet. That is all: enjoy the mysteries!': ['Surprise ! choisit un cas que vous n\'avez pas encore vu. C\'est tout : bonne exploration !', '«Удиви меня» выберет загадку, которой вы ещё не видели. Вот и всё: приятных загадок!'],
  'Two versions of the same story. Weigh them yourself.': ['Deux versions de la même histoire. À vous de les peser.', 'Две версии одной истории. Сравните их сами.'],
  'Nobody knows yet': ['Personne ne sait', 'Никто пока не знает'],
  'Questions that no source we read has answered.': ['Des questions auxquelles aucune source lue n\'a répondu.', 'Вопросы, на которые не ответил ни один прочитанный источник.'],
  'No note yet': ['Pas encore de note', 'Заметки ещё нет'],
  'Names that turn up in the notes, but have no note of their own.': ['Des noms qui apparaissent dans les notes, mais n\'ont pas la leur.', 'Имена, которые встречаются в заметках, но своей заметки не имеют.'],
  'We know that it happened, but no source says when.': ['On sait que c\'est arrivé, mais aucune source ne dit quand.', 'Мы знаем, что это было, но ни один источник не говорит когда.'],
  'Seen by others, not checked by us yet': ['Vu par d\'autres, pas encore vérifié par nous', 'Известно от других, нами ещё не проверено'],
  'Nothing is wrong with these. A wiki, the press or a fan tells it, and you can look at the original yourself.': ['Ces faits ne sont pas faux pour autant. Un wiki, la presse ou un fan le dit, et vous pouvez voir l\'original vous-même.', 'Это не значит, что они неверны. Так пишет вики, пресса или фанат, и вы можете сами заглянуть в оригинал.'],
  'Told by others': ['Dit par d\'autres', 'С чужих слов'],
  'Date': ['Date', 'Дата'],
  'Name': ['Nom', 'Имя'],
  'Story': ['Histoire', 'Сюжет'],
  'Translation': ['Traduction', 'Перевод'],
  'Game version': ['Version du jeu', 'Версия игры'],
  'Characters': ['Personnages', 'Персонажи'],
  'Peoples': ['Peuples', 'Народы'],
  'Groups': ['Groupes', 'Группы'],
  'Places': ['Lieux', 'Места'],
  'Events': ['Événements', 'События'],
  'Objects': ['Objets', 'Предметы'],
  'Phenomena': ['Phénomènes', 'Явления'],
  'Statements': ['Déclarations', 'Высказывания'],
  'official': ['officiel', 'официально'],
  'staff': ['équipe d\'Ankama', 'сотрудник Ankama'],
  'reported': ['rapporté', 'с чужих слов'],
  'Which is right? {0}': ['Quelle version est la bonne ? {0}', 'Какая версия верна? {0}'],
  'Version A: {0} ({1})': ['Version A : {0} ({1})', 'Версия A: {0} ({1})'],
  'Version B: {0} ({1})': ['Version B : {0} ({1})', 'Версия B: {0} ({1})'],
  'Who or what is {0}?': ['Qui est ou qu\'est-ce que {0} ?', 'Кто это или что это: {0}?'],
  'In which year did this happen: {0}?': ['En quelle année est-ce arrivé : {0} ?', 'В каком году это случилось: {0}?'],
  'Known so far: {0}': ['Ce qu\'on sait : {0}', 'Что известно: {0}'],
  'Can this quote be confirmed? {0}': ['Peut-on confirmer cette citation ? {0}', 'Можно ли подтвердить эти слова? {0}'],
  'Does the original show this? {0}': ['L\'original montre-t-il cela ? {0}', 'Есть ли это в оригинале? {0}'],
  'Source so far: {0}': ['Source actuelle : {0}', 'Источник сейчас: {0}'],
  'Note: {0}': ['Note : {0}', 'Заметка: {0}'],
  'No date given': ['Pas de date', 'Дата не указана'],
};
const PLURALS = {
  'What we do know: {0} facts': ['What we do know: {0} fact', 'What we do know: {0} facts'],
  '{0} notes mention this name:': ['{0} note mentions this name:', '{0} notes mention this name:'],
  'Mentioned in {0} notes': ['Mentioned in {0} note', 'Mentioned in {0} notes'],
};

/* ------------------------------------------------------------------ 1. Logic */

const PROJECT = 'https://github.com/Toru8P/KrosmozLorePoint';
const MAX_URL = 5900;
const LORE = ['Characters', 'Peoples', 'Groups', 'Places', 'Events', 'Objects', 'Phenomena'];
// A name without a note counts when one of these mentions it.
const MENTIONS = [...LORE, 'Conflicts', 'Statements', 'Version changes', 'Sources'];
// Real people and companies. Nothing here may invite anyone to dig into a private life (Rules, section 10).
const PEOPLE = ['Creators', 'Companies'];
const PROBLEMS = ['conflict', 'unknown', 'missing', 'year'];
const LINK = /\[\[([^\]|\\#]+)(?:#[^\]|\\]*)?(?:\\?\|([^\]]*))?\]\]/g;
const FILLER = /^(none\b|nothing (else|more|further)\b|no open question\b|no source read says more\b|what happens in detail, where no cell\b|what no text above answers\b)/i;

function asText(v) {
  if (v === null || v === undefined) return '';
  // [[Name]] without quotes is a list in a list for YAML
  if (Array.isArray(v)) return v.map(x => Array.isArray(x) ? `[[${x.join(', ')}]]` : asText(x)).join(', ');
  return String(v).trim();
}

const parseLinks = text => [...asText(text).matchAll(LINK)].map(m => m[1].trim().split('/').pop());
const baseName = path => path.split('/').pop().replace(/\.md$/, '');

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

/** The text of one "## Title" part of a note. */
function section(body, title) {
  const part = body.replace(/\r/g, '').match(new RegExp(`^## ${title}[ ]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm'));
  return part ? part[1].trim() : '';
}

function openQuestions(body) {
  return section(body, 'Not known').split('\n').map(l => l.replace(/^\s*[-*]\s+/, '').trim()).filter(l => l && !FILLER.test(l));
}

/** The rows of a note's Facts table. */
function facts(body) {
  const lines = section(body, 'Facts').split('\n').filter(l => /^\s*\|/.test(l));
  const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim());
  if (lines.length < 3) return [];
  const head = cells(lines[0]).map(c => c.toLowerCase());
  return lines.slice(2).map(cells).map(row => {
    const of = name => row[head.indexOf(name)] || '';
    return { what: of('what'), who: of('who'), why: of('why'), when: of('when'), status: of('status').replace(/`/g, '').toLowerCase(), source: of('source') };
  }).filter(f => f.what);
}

/** First pass: which names exist. */
function readNames(notes) {
  const names = new Map();   // folded name -> { name, folder }
  const aliases = new Map();
  for (const { path, fm } of notes) {
    const folder = path.includes('/') ? path.split('/')[0] : '';
    if (folder === 'Templates') continue;
    const name = baseName(path);
    names.set(name.toLowerCase(), { name, folder });
    const list = Array.isArray(fm.aliases) ? fm.aliases : fm.aliases ? [fm.aliases] : [];
    for (const a of list) if (!aliases.has(String(a).toLowerCase())) aliases.set(String(a).toLowerCase(), { name, folder });
  }
  return link => names.get(link.toLowerCase()) || aliases.get(link.toLowerCase()) || null;
}

/** Second pass: what one note leaves open, and which names in it have no note. */
function readNote({ path, fm, text }, find) {
  const folder = path.includes('/') ? path.split('/')[0] : '';
  const note = baseName(path);
  const out = { cases: [], missing: [], hidden: [], facts: [] };
  const links = (...parts) => {
    const all = [];
    for (const link of parts.flatMap(parseLinks)) {
      const to = find(link);
      if (to && PEOPLE.includes(to.folder)) continue;
      const name = to ? to.name : link;
      if (!all.includes(name)) all.push(name);
    }
    return all;
  };
  const add = (shelf, key, title, names, more) =>
    out.cases.push({ id: `${shelf}|${path}|${key}`, shelf, title, sub: '', note, path, folder, names, ...more });
  const p = {};
  for (const k in fm) p[k] = asText(fm[k]);

  if (LORE.includes(folder)) {
    const own = [note, ...(folder === 'Events' ? links(fm.who, fm.where) : [])].filter((n, i, a) => a.indexOf(n) === i);
    const all = (...parts) => [...new Set([...own, ...links(...parts)])];
    if (folder === 'Events' && p.precision === 'placed')
      add('year', '', note, own, { sub: plainText(p.when), year: Number(fm.sort_year) || 0,
        data: { when: p.when, who: p.who, where: p.where, summary: p.summary, source: p.source, why: section(text, 'Why it is at this place in the timeline') } });
    for (const q of openQuestions(text)) add('unknown', q, plainText(q), all(q), { sub: note, data: { question: q, summary: p.summary } });
    out.facts = facts(text);
    for (const f of out.facts) if (f.status === 'reported') add('discover', f.what, plainText(f.what), all(f.what, f.who), { sub: note, data: f });
  } else if (folder === 'Conflicts' && p.type === 'conflict' && p.ruling === 'open') {
    add('conflict', '', note, links(fm.about), { sub: plainText(p.summary), kind: p.kind, severity: p.severity, data: {
      summary: p.summary, version_a: p.version_a, source_a: p.source_a, version_b: p.version_b, source_b: p.source_b,
      official: /^(none( found)?\.?)?$/i.test(p.official_answer || '') ? '' : p.official_answer, suggestion: p.suggestion,
      explanations: section(text, 'Possible explanations') } });
  } else if (folder === 'Statements' && p.checked === 'false') {
    add('discover', '', note, links(fm.about), { sub: plainText(p.summary), data: {
      person: p.person || '', date: p.date, where: p.where_said, url: p.url, summary: p.summary,
      said: section(text, 'What was said'), sure: section(text, 'How sure we are') } });
  }

  // Makers of a work are real people: a missing note about them is not a mystery of the lore.
  if (PEOPLE.includes(folder)) out.hidden = parseLinks(text);
  else out.hidden = [fm.makers, fm.person, fm.author].flatMap(parseLinks);
  if (MENTIONS.includes(folder)) {
    const got = new Map();
    for (const line of text.split(/\r?\n/)) {
      for (const link of parseLinks(line)) {
        if (got.has(link.toLowerCase()) || link.endsWith('.base') || find(link)) continue;
        got.set(link.toLowerCase(), link);
        out.missing.push({ name: link, mention: { note, path, text: mentionText(line) } });
      }
    }
  }
  return out;
}

/** A line of a note, without what only belongs to its table, list or property. */
function mentionText(line) {
  line = line.trim();
  if (line.startsWith('|')) line = line.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim()).filter(c => c && !/^(\d+|unknown)$/i.test(c)).join(' · ');
  return line.replace(/^([-*>]|#+)\s+/, '').replace(/^(\w+):\s+/, (all, k) => k.replace(/_/g, ' ') + ': ');
}

/** Puts the parts of all notes together. */
function finish(parts, notes, find) {
  const shelves = { conflict: [], unknown: [], missing: [], year: [], discover: [] };
  const missing = new Map();
  const hidden = new Set(parts.flatMap(p => p.hidden).map(n => n.toLowerCase()));
  const info = new Map();
  const ids = new Set();
  parts.forEach((part, i) => {
    const { path, fm } = notes[i];
    const folder = path.split('/')[0];
    if (MENTIONS.includes(folder)) {
      const names = Object.keys(fm).filter(k => /^name_[a-z]{2}$/.test(k)).map(k => asText(fm[k]));
      info.set(baseName(path), { path, folder, local: { name_fr: asText(fm.name_fr), name_ru: asText(fm.name_ru) }, summary: asText(fm.summary), facts: part.facts,
        other: [...(Array.isArray(fm.aliases) ? fm.aliases.map(asText) : [asText(fm.aliases)]), ...names].filter(Boolean) });
    }
    for (const c of part.cases) {
      if (ids.has(c.id)) continue; // the same line twice in one note
      ids.add(c.id);
      shelves[c.shelf].push(c);
    }
    for (const m of part.missing) {
      const key = m.name.toLowerCase();
      if (hidden.has(key)) continue;
      if (!missing.has(key)) missing.set(key, { name: m.name, mentions: [] });
      missing.get(key).mentions.push(m.mention);
    }
  });
  for (const { name, mentions } of missing.values()) {
    mentions.sort((a, b) => a.note.localeCompare(b.note));
    shelves.missing.push({ id: `missing|${name.toLowerCase()}`, shelf: 'missing', title: name, note: '', path: '', folder: '', names: [name],
      sub: mentions.length === 1 ? 'Mentioned in 1 note' : `Mentioned in ${mentions.length} notes`, data: { mentions } });
  }
  const byNote = (a, b) => a.note.localeCompare(b.note);
  shelves.conflict.sort((a, b) => (b.severity === 'major') - (a.severity === 'major') || byNote(a, b));
  shelves.unknown.sort(byNote);
  shelves.missing.sort((a, b) => b.data.mentions.length - a.data.mentions.length || a.title.localeCompare(b.title));
  shelves.year.sort((a, b) => a.year - b.year);
  shelves.discover.sort((a, b) => (a.data.person !== undefined) - (b.data.person !== undefined) || byNote(a, b));

  const cases = [...PROBLEMS, 'discover'].flatMap(k => shelves[k]);
  const byName = new Map();
  for (const c of cases) for (const n of c.names) byName.has(n) ? byName.get(n).push(c) : byName.set(n, [c]);
  const names = [...new Set([...[...info].filter(([, n]) => LORE.includes(n.folder)).map(([name]) => name), ...byName.keys()])].map(name => ({
    name, keys: [name, ...((info.get(name) || {}).other || [])],
    open: (byName.get(name) || []).filter(c => c.shelf !== 'discover').length, told: (byName.get(name) || []).filter(c => c.shelf === 'discover').length }));
  return { cases, shelves, byName, names, notes: info, find };
}

function buildIndex(notes) {
  const find = readNames(notes);
  return finish(notes.map(n => readNote(n, find)), notes, find);
}

/** Other cases that share a name: rare names first, every kind before more of the same, discovery last. */
function related(index, item, max = 6) {
  const found = new Map();
  const names = item.names.map(name => ({ name, cases: index.byName.get(name) || [] })).sort((a, b) => a.cases.length - b.cases.length);
  for (const { name, cases } of names) for (const c of cases) if (c.id !== item.id && !found.has(c.id)) found.set(c.id, { item: c, name });
  const used = { [item.shelf]: 1 };
  const out = [];
  const problems = [...found.values()].filter(r => r.item.shelf !== 'discover');
  while (out.length < max && problems.length) {
    let best = 0;
    problems.forEach((r, i) => { if ((used[r.item.shelf] || 0) < (used[problems[best].item.shelf] || 0)) best = i; });
    const [next] = problems.splice(best, 1);
    used[next.item.shelf] = (used[next.item.shelf] || 0) + 1;
    out.push(next);
  }
  for (const r of found.values()) if (r.item.shelf === 'discover' && out.length < max) out.push(r);
  return out;
}

/** A random case that was not shown yet. When all were, it starts over. Changes `seen` only then. */
function pick(list, seen, current, rand = Math.random) {
  if (!list.length) return null;
  const others = list.filter(c => !current || c.id !== current.id);
  if (!others.length) return list[0];
  let pool = others.filter(c => !seen.has(c.id));
  if (!pool.length) {
    for (const c of list) seen.delete(c.id);
    pool = others;
  }
  return pool[Math.floor(rand() * pool.length)];
}

/** Chooses the kind first, so that many open questions do not hide the few events without a year. */
function randomProblem(index, seen, current, rand = Math.random) {
  const full = PROBLEMS.filter(k => k !== 'missing' && index.shelves[k].length); // a name without a note is a job for helpers, not a mystery
  return full.length ? pick(index.shelves[full[Math.floor(rand() * full.length)]], seen, current, rand) : null;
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

function search(index, query, max = 12) {
  return findNamed(index.names, query, n => n.keys, (a, b) => b.open - a.open || b.told - a.told || a.name.localeCompare(b.name)).slice(0, max).map(x => x.item);
}

/** `call` gives the name the reader sees, so that a French or Russian name on the screen can be typed too. */
function narrow(list, { text = '', folder = '', kind = '', severity = '' } = {}, call = name => name) {
  return siftBy(list.filter(c => (!folder || c.folder === folder) && (!kind || c.kind === kind) && (!severity || c.severity === severity)), text, c => `${c.title} ${c.sub} ${c.note} ${call(c.title)} ${call(c.note)}`);
}

/** The project's own form for research questions, filled in. Nothing is sent until the reader does it there. */
function issueUrl(c) {
  const d = c.data;
  const lines = {
    conflict: () => [tr('Which is right? {0}', d.summary), [tr('Version A: {0} ({1})', d.version_a, d.source_a), tr('Version B: {0} ({1})', d.version_b, d.source_b)]],
    unknown: () => [d.question, []],
    missing: () => [tr('Who or what is {0}?', c.title), d.mentions.slice(0, 5).map(m => `${m.note}: ${m.text}`)],
    year: () => [tr('In which year did this happen: {0}?', c.title), [tr('Known so far: {0}', d.when), d.why]],
    discover: () => d.person !== undefined
      ? [tr('Can this quote be confirmed? {0}', d.summary), [`${d.person}, ${d.date}, ${d.where}`, d.url]]
      : [tr('Does the original show this? {0}', d.what), [tr('Source so far: {0}', d.source)]],
  }[c.shelf]();
  const withWeb = s => tokens(s).map(t => t.t === 'web' ? `${t.text} ${t.to}` : t.text).join('');
  const field = (s, room) => { // cuts whole characters, by their length in the address
    let out = '';
    for (const ch of s.toWellFormed ? s.toWellFormed() : s) {
      const e = encodeURIComponent(ch);
      if (e.length > room) return out;
      room -= e.length;
      out += e;
    }
    return out;
  };
  const about = c.note && c.note !== c.title ? `${c.note}: ${c.title}` : c.title;
  const known = [c.note && tr('Note: {0}', c.note), ...lines[1].filter(Boolean).map(withWeb)].filter(Boolean).join('\n');
  if (lang !== 'en') { // the one form in the reader's language
    const own = `${PROJECT}/issues/new?template=${lang === 'fr' ? '4-francais' : '5-russian'}.yml&title=${field(`[${lang.toUpperCase()}] ${about}`, 600)}&about=${field(about, 600)}&details=`;
    return own + field(withWeb(lines[0]) + '\n\n' + known, MAX_URL - own.length);
  }
  const url = `${PROJECT}/issues/new?template=3-research.yml&title=${field('Research: ' + about, 600)}&question=${field(withWeb(lines[0]), 1500)}&known=`;
  return url + field(known, MAX_URL - url.length);
}

// The labels of the project on GitHub that lead to something to do. The names must match the ones there.
const LABELS = [
  ['research', 'Open questions'],
  ['sources disagree', 'Sources disagree'],
  ['needs source', 'Needs a source'],
];

/** The page with the open issues on GitHub: all of them, or those with one label. */
const issuesUrl = (label = '') => `${PROJECT}/issues?q=${encodeURIComponent('is:issue is:open' + (label && ` label:"${label}"`))}`;

const logic = { WORDS, PLURALS, tr, sayDate, localName, speak: code => { lang = code; }, LABELS, issuesUrl, asText, parseLinks, tokens, plainText, section, openQuestions, facts, buildIndex, related, pick, randomProblem, search, narrow, issueUrl };

/* ------------------------------------------------------------------ 2. The screen */

const VIEW = 'lore-mysteries';
const SVG = 'http://www.w3.org/2000/svg';
const PAGE = 50;
const SHELF = {
  conflict: { name: 'Sources disagree', say: 'Two versions of the same story. Weigh them yourself.', one: 'Sources disagree',
    shape: 'M10 3A9 9 0 0 0 10 21ZM14 3A9 9 0 0 1 14 21Z' },
  unknown: { name: 'Nobody knows yet', say: 'Questions that no source we read has answered.', one: 'Nobody knows yet',
    shape: 'M12 3C16.4 3 19.4 9.5 19.4 14.1C19.4 18.2 16.2 21 12 21C7.8 21 4.6 18.2 4.6 14.1C4.6 9.5 7.6 3 12 3ZM9.5 11.5A2.5 2.5 0 1 1 12 14V15.2M12 17.6V17.8' },
  missing: { name: 'No note yet', say: 'Names that turn up in the notes, but have no note of their own.', one: 'No note yet',
    shape: 'M5 3H15L19 7V21H5ZM15 3V7H19M9 14H15M12 11V17' },
  year: { name: 'Year unknown', say: 'We know that it happened, but no source says when.', one: 'Year unknown',
    shape: 'M6 3H18M6 21H18M7.5 3C7.5 9 16.5 15 16.5 21M16.5 3C16.5 9 7.5 15 7.5 21' },
  discover: { name: 'Seen by others, not checked by us yet', say: 'Nothing is wrong with these. A wiki, the press or a fan tells it, and you can look at the original yourself.', one: 'Told by others',
    shape: 'M2 12C5 6.5 8.5 5 12 5S19 6.5 22 12C19 17.5 15.5 19 12 19S5 17.5 2 12ZM12 9A3 3 0 1 0 12 15A3 3 0 1 0 12 9' },
};
const KIND = { date: 'Date', name: 'Name', story: 'Story', translation: 'Translation', version: 'Game version' };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pause = () => new Promise(done => setTimeout(done, 0));

function shape(parent, d) {
  const el = parent.ownerDocument.createElementNS(SVG, 'svg');
  const path = parent.ownerDocument.createElementNS(SVG, 'path');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('class', 'lm-shape');
  el.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', d);
  el.appendChild(path);
  parent.appendChild(el);
}

class MysteriesView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.index = null;
    this.screen = { type: 'board' };
    this.past = [];          // screens to go back to
    this.tour = null;        // { steps, at, home } while the reader is shown around
    this.seen = new Set();   // ids of the cases shown since the view was opened
  }

  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore mysteries'); }
  getIcon() { return 'telescope'; }

  async onOpen() {
    this.build();
    this.draw();
    const reload = debounce(() => this.load_(), 800, true);
    const mc = this.app.metadataCache;
    this.registerEvent(mc.on('changed', reload));
    this.registerEvent(mc.on('deleted', reload));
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
    await waitForNotes(this, .6);
    if (run !== this.run) return; // a newer reading has started
    const notes = [];
    let step = 0;
    for (const f of vault.getMarkdownFiles()) {
      if (f.path.startsWith('Translations/')) continue; // the same facts in another language
      const fm = (mc.getFileCache(f) || {}).frontmatter || {};
      const wanted = MENTIONS.includes(f.path.split('/')[0]) || PEOPLE.includes(f.path.split('/')[0]);
      notes.push({ path: f.path, fm, text: wanted ? await vault.cachedRead(f) : '' });
      if (run !== this.run) return;
    }
    const find = readNames(notes);
    const parts = [];
    for (const n of notes) {
      parts.push(readNote(n, find));
      if (++step % 100 === 0) { if (!this.index) fillLine(this, .6 + .4 * step / notes.length); await pause(); if (run !== this.run) return; }
    }
    // All notes are read, or names would look as if they had no note. Only the problems of the picked game are shown.
    const ours = new Set(ofGame(this.app, vault.getMarkdownFiles()).map(f => f.path));
    parts.forEach((part, i) => { if (!ours.has(notes[i].path)) part.cases = part.missing = []; });
    const next = finish(parts, notes, find);
    endLine(this);
    const mark = JSON.stringify([next.cases, [...next.notes]]);
    this.reading = false;
    const same = mark === this.mark; // nothing that is shown here has changed
    this.mark = mark;
    this.index = next;
    if (!same) this.redraw();
    const spot = this.wantedSpot; // another plugin sent the reader here before the notes were read
    if (spot) { this.wantedSpot = ''; this.show(spot); }
  }

  /* ---- moving around ---- */

  go(screen) {
    this.past.push({ ...this.screen, scroll: this.main.scrollTop });
    if (this.past.length > 200) this.past.shift();
    this.screen = screen;
    this.draw(true);
  }

  back() {
    const last = this.past.pop();
    if (!last) return;
    this.screen = last;
    this.draw(true);
    this.main.scrollTop = last.scroll || 0;
  }

  home() {
    this.past = [];
    this.screen = { type: 'board' };
    this.draw(true);
  }

  openCase(item, list = null) { this.go({ type: 'case', id: item.id, title: item.title, list }); }
  openName(name) { this.go({ type: 'name', name }); }

  /** The list that Previous, Next and Random move in: a shelf with its filters. */
  listOf(screen) {
    const at = screen.type === 'list' ? screen : screen.list;
    return at && this.index ? narrow(this.index.shelves[at.shelf], at.filters, name => this.call(name)) : null;
  }

  random() {
    if (!this.index) return;
    const list = this.listOf(this.screen);
    const now = this.screen.type === 'case' ? { id: this.screen.id } : null;
    const item = list ? pick(list, this.seen, now) : randomProblem(this.index, this.seen, now);
    if (!item || (now && item.id === now.id)) return; // the only one there is
    this.dropIn = true;
    this.openCase(item, list ? (this.screen.type === 'list' ? this.screen : this.screen.list) : null);
  }

  openNote(path) { this.app.workspace.openLinkText(path, '', 'tab'); }

  /** The row under a card: the same thing in the other lore plugins, the way back, and the bookmark. Lore Home draws it. */
  seeIn(el, path, key = path, label = '', only = null) { this.app.workspace.trigger('lore-places', { el, path, key, label, only, view: VIEW }); }

  /** Another lore plugin sends the reader to one question, or to everything open about a name. */
  show(key) {
    if (!this.index || this.reading) { this.wantedSpot = key; return; }
    const id = key.startsWith('case:') ? key.slice(5) : `conflict|${key}|`;
    const item = this.index.cases.find(c => c.id === id);
    if (item) this.openCase(item);
    else if (!key.startsWith('case:')) this.openName(baseName(key));
  }


  /* ---- drawing ---- */

  build() {
    const root = this.contentEl;
    root.empty();
    root.addClass('lore-mysteries');
    this.bar = root.createDiv({ cls: 'lm-bar' });
    const bar = this.bar.createDiv({ cls: 'lm-bar-left' });
    const pair = bar.createDiv({ cls: 'lore-joined' });
    this.backBtn = pair.createEl('button', { text: tr('Back') });
    this.backBtn.onclick = () => this.back();
    this.homeBtn = pair.createEl('button', { text: tr('Board') });
    this.homeBtn.onclick = () => this.home();
    root.toggleClass('is-ru', lang === 'ru');
    this.buildSearch(bar.createDiv({ cls: 'lm-search' }));
    this.randomBtn = bar.createEl('button', { cls: 'lm-main' });
    this.randomBtn.onclick = () => this.random();
    this.aroundBtn = helpCorner(this.bar, this.app, 'lm', () => this.startTour());
    this.main = root.createDiv({ cls: 'lm-page' });
    this.tourEl = root.createDiv({ cls: 'lm-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  /** Draws everything again in the language that was picked. */
  speak() {
    const had = this.bar.contains(this.bar.ownerDocument.activeElement);
    if (this.tour) { this.screen = this.tour.home; this.tour = null; this.app.workspace.trigger('lore-tour'); }
    const top = this.main.scrollTop;
    this.build();
    this.draw();
    this.main.scrollTop = top;
    if (this.leaf.updateHeader) this.leaf.updateHeader(); // the title of the tab
    if (this.titleEl) this.titleEl.setText(this.getDisplayText());
    if (had) { const b = this.contentEl.querySelector('[aria-pressed="true"]'); if (b) b.focus(); }
  }

  /** What a note is called in the reader's language. */
  call(name) {
    const note = this.index && this.index.notes.get(name);
    return note && localName(note.local) || name;
  }

  buildSearch(box) {
    const input = box.createEl('input', { type: 'search', placeholder: tr('Search a name'), attr: {
      'aria-label': tr('Search a name'), role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': 'lm-results' } });
    const list = box.createDiv({ cls: 'lm-results', attr: { role: 'listbox', id: 'lm-results' } });
    const say = box.createDiv({ cls: 'lm-hear', attr: { role: 'status' } }); // for screen readers
    list.hide();
    let found = [];
    let on = 0;
    const close = () => { found = []; say.empty(); list.hide(); input.setAttr('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const choose = n => { input.value = ''; close(); this.openName(n.name); };
    const paint = () => {
      list.empty();
      found.forEach((n, i) => {
        const row = list.createDiv({ cls: 'lm-result' + (i === on ? ' is-on' : ''), attr: { role: 'option', id: 'lm-result-' + i, 'aria-selected': String(i === on) } });
        row.createSpan({ text: this.call(n.name) + (this.call(n.name) === n.name ? '' : ` (${n.name})`) });
        row.createEl('small', { text: ' ' + ([n.open && tr('{0} open', n.open), n.told && tr('{0} to discover', n.told)].filter(Boolean).join(', ') || tr('nothing open')) });
        row.onmousedown = ev => { ev.preventDefault(); choose(n); };
      });
      if (!found.length) list.createDiv({ cls: 'lm-none', text: tr('No name like this') });
      else input.setAttr('aria-activedescendant', 'lm-result-' + on);
      say.setText(found.length ? '' : tr('No name like this'));
      list.show();
      if (found.length) list.children[on].scrollIntoView({ block: 'nearest' });
      input.setAttr('aria-expanded', 'true');
    };
    input.oninput = () => {
      on = 0;
      if (!this.index || !input.value.trim()) return close();
      found = search(this.index, input.value);
      paint();
    };
    input.onkeydown = ev => {
      if (ev.key === 'Escape') close();
      else if (ev.key === 'Enter' && found[on] && list.isShown()) choose(found[on]);
      else if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && found.length) {
        on = (on + (ev.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
        paint();
      } else return;
      ev.preventDefault();
    };
    input.onblur = close;
  }

  /** Draws again after a change in the notes, and leaves the reader where they were. */
  redraw() {
    const top = this.main.scrollTop;
    const active = this.main.ownerDocument.activeElement;
    const all = () => [...this.main.querySelectorAll('button, a, input, select, summary')];
    const at = this.main.contains(active) ? all().indexOf(active) : -1;
    const caret = at >= 0 && active.tagName === 'INPUT' ? active.selectionStart : null;
    const open = [...this.main.querySelectorAll('details')].map(d => d.open);
    this.draw();
    this.main.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
    this.main.scrollTop = top;
    const el = at >= 0 && all()[at];
    if (this.tour) this.placeTour();
    if (el) { el.focus({ preventScroll: true }); if (caret !== null && el.tagName === 'INPUT') el.setSelectionRange(caret, caret); }
  }

  draw(moved = false) {
    const s = this.screen;
    this.main.empty();
    this.main.scrollTop = 0;
    this.backBtn.disabled = !this.past.length;
    this.homeBtn.disabled = s.type === 'board';
    this.randomBtn.disabled = this.aroundBtn.disabled = !this.index;
    this.randomBtn.setText(s.type === 'list' || s.list ? tr('Random from this list') : tr('Surprise me'));
    if (!this.index) return; // until then the loading line stands here
    const inner = this.main.createDiv({ cls: 'lm-inner' });
    if (s.type === 'board') this.drawBoard(inner);
    else if (s.type === 'list') this.drawList(inner, s);
    else if (s.type === 'name') this.drawName(inner, s);
    else this.drawCase(inner, s);
    this.dropIn = false;
    const title = moved && this.main.querySelector('h2');
    if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); } // a screen reader says where we are now
  }

  drawBoard(root) {
    root.createEl('h2', { text: tr('What is still unsolved?') });
    root.createEl('p', { cls: 'lm-soft', text: tr('Pick a shelf, search a name or press Surprise me. You see the evidence and decide for yourself what to believe.') });
    if (lang !== 'en') root.createEl('p', { cls: 'lm-soft', text: tr('Most notes are in English.') });
    const shelf = (parent, key) => {
      const count = this.index ? this.index.shelves[key].length : null;
      const b = parent.createEl('button', { cls: `lm-shelf is-${key}` });
      shape(b, SHELF[key].shape);
      b.createSpan({ cls: 'lm-count', text: count === null ? '…' : count.toLocaleString(lang) });
      b.createSpan({ cls: 'lm-shelf-name', text: tr(SHELF[key].name) });
      b.createSpan({ cls: 'lm-soft', text: count === 0 ? tr('Nothing open here.') : tr(SHELF[key].say) });
      b.disabled = !count;
      b.onclick = () => this.go({ type: 'list', shelf: key, filters: {}, shown: PAGE });
    };
    const problems = root.createDiv({ cls: 'lm-shelves' });
    for (const key of PROBLEMS) shelf(problems, key);
    root.createEl('h3', { cls: 'lm-apart', text: tr('Just to discover') });
    shelf(root.createDiv(), 'discover');
    root.createEl('h3', { cls: 'lm-apart', text: tr('On GitHub') });
    root.createEl('p', { cls: 'lm-soft', text: tr('See what people are working on, or tell us about a problem. These links open in your browser.') });
    const issues = root.createDiv({ cls: 'lm-actions lm-issues' });
    this.web(issues, tr('All open issues'), issuesUrl());
    for (const [label, text] of LABELS) this.web(issues, tr(text), issuesUrl(label));
    const report = root.createDiv({ cls: 'lm-actions' }).createEl('button', { text: tr('Report a problem') });
    report.title = tr('Opens the forms of the project on GitHub in your browser. Nothing is sent until you send it there.');
    report.onclick = () => window.open(`${PROJECT}/issues/new/choose`);
  }

  drawList(root, s) {
    const all = this.index.shelves[s.shelf];
    root.createEl('h2', { text: tr(SHELF[s.shelf].name) });
    root.createEl('p', { cls: 'lm-soft', text: tr(SHELF[s.shelf].say) });
    const tools = root.createDiv({ cls: 'lm-filters' });
    const count = root.createDiv({ cls: 'lm-soft', attr: { 'aria-live': 'polite' } });
    const rows = root.createDiv({ cls: 'lm-rows' });
    const fill = () => {
      const list = narrow(all, s.filters, name => this.call(name));
      rows.empty();
      count.setText(list.length === all.length ? tr('{0} in total', all.length) : tr('{0} of {1}', list.length, all.length));
      for (const c of list.slice(0, s.shown)) this.row(rows, c, () => this.openCase(c, s));
      if (!list.length) rows.createEl('p', { text: all.length ? tr('Nothing matches. Try fewer words.') : tr('Nothing open here.') });
      if (list.length > s.shown) {
        const more = rows.createEl('button', { cls: 'lm-more', text: tr('Show {0} more', Math.min(PAGE, list.length - s.shown)) });
        more.onclick = () => {
          const first = s.shown;
          s.shown += PAGE;
          fill();
          rows.children[first].focus();
        };
      }
    };
    const change = (key, value) => { s.filters = { ...s.filters, [key]: value }; s.shown = PAGE; fill(); };
    const input = tools.createEl('input', { type: 'search', placeholder: tr('Narrow this list'), value: s.filters.text || '', attr: { 'aria-label': tr('Narrow this list') } });
    input.oninput = () => change('text', input.value);
    const choice = (key, label, name = v => v) => {
      const values = [...new Set(all.map(c => c[key]).filter(Boolean))].sort();
      if (s.filters[key] && !values.includes(s.filters[key])) s.filters = { ...s.filters, [key]: '' }; // left over from another game: no box would be there to clear it
      if (values.length < 2) return;
      const el = tools.createEl('select', { cls: 'dropdown', attr: { 'aria-label': label } });
      el.createEl('option', { text: label, value: '' });
      for (const v of values) el.createEl('option', { text: name(v), value: v });
      el.value = s.filters[key] || '';
      el.onchange = () => change(key, el.value);
    };
    choice('folder', tr('All folders'), v => tr(v));
    choice('kind', tr('All kinds'), v => tr(KIND[v] || v));
    choice('severity', tr('Major and minor'), v => v === 'major' ? tr('Major') : tr('Minor'));
    fill();
  }

  row(parent, c, onclick, why = '') {
    const b = parent.createEl('button', { cls: `lm-row is-${c.shelf}` });
    b.createSpan({ cls: 'lm-row-title', text: c.shelf === 'year' ? this.call(c.title) : c.title });
    const sub = c.shelf === 'missing' ? tr('Mentioned in {0} notes', c.data.mentions.length) : c.sub === c.note ? this.call(c.note) : said(c.sub);
    if (sub) b.createSpan({ cls: 'lm-soft', text: sub });
    const small = [why && tr(SHELF[c.shelf].one), c.severity === 'major' && tr('Major'), why && tr('through {0}', this.call(why))].filter(Boolean).join(' · ');
    if (small) b.createSpan({ cls: 'lm-tag', text: small });
    b.onclick = onclick;
  }

  drawName(root, s) {
    const { name } = s;
    s.shown = s.shown || {}; // how much of each shelf is open, for coming back
    root.createEl('h2', { text: this.call(name) });
    if (this.call(name) !== name) root.createEl('p', { cls: 'lm-soft', text: name });
    const note = this.index.notes.get(name);
    if (note && note.summary) this.rich(root.createEl('p'), note.summary);
    if (note) this.noteButton(root.createDiv({ cls: 'lm-actions' }), note.path);
    this.seeIn(root, note ? note.path : '', note ? note.path : 'name:' + name, this.call(name));
    const cases = this.index.byName.get(name) || [];
    if (!cases.length) root.createEl('p', { text: tr('The vault has nothing open about this name.') });
    for (const key of [...PROBLEMS, 'discover']) {
      const list = cases.filter(c => c.shelf === key);
      if (!list.length) continue;
      root.createEl('h3', { text: `${tr(SHELF[key].name)} (${list.length})` });
      const rows = root.createDiv({ cls: 'lm-rows' });
      const fill = () => {
        const shown = s.shown[key] || PAGE;
        rows.empty();
        for (const c of list.slice(0, shown)) this.row(rows, c, () => this.openCase(c));
        if (list.length <= shown) return;
        const more = rows.createEl('button', { cls: 'lm-more', text: tr('Show {0} more', Math.min(PAGE, list.length - shown)) });
        more.onclick = () => { s.shown[key] = shown + PAGE; fill(); rows.children[shown].focus(); };
      };
      fill();
    }
  }

  drawCase(root, s) {
    const c = this.index.cases.find(x => x.id === s.id);
    if (!c) {
      root.createEl('h2', { text: tr('This one is no longer open') });
      root.createEl('p', { text: tr('The notes have changed, and "{0}" is not on a shelf any more.', s.title) });
      const b = root.createEl('button', { cls: 'lm-main', text: tr('Go to the board') });
      b.onclick = () => this.home();
      return;
    }
    this.seen.add(c.id);
    const card = root.createDiv({ cls: `lm-case is-${c.shelf}` + (this.dropIn ? ' is-new' : '') });
    const kind = card.createDiv({ cls: 'lm-kind' });
    shape(kind, SHELF[c.shelf].shape);
    kind.createSpan({ text: [tr(SHELF[c.shelf].one), c.shelf === 'unknown' && this.call(c.note), KIND[c.kind] && tr(KIND[c.kind]), c.severity === 'major' && tr('Major')].filter(Boolean).join(' · ') });
    const d = c.data;
    if (d.what) this.rich(card.createEl('h2'), d.what); // facts and questions can hold links to names
    else if (d.question) this.rich(card.createEl('h2'), d.question);
    else card.createEl('h2', { text: c.shelf === 'year' ? this.call(c.title) : c.title });
    this.seeIn(card, c.path || '', 'case:' + c.id, c.title);
    this[{ conflict: 'caseConflict', unknown: 'caseUnknown', missing: 'caseMissing', year: 'caseYear', discover: d.person !== undefined ? 'caseQuote' : 'caseFact' }[c.shelf]](card, c, d);

    const actions = card.createDiv({ cls: 'lm-actions' });
    if (c.path) this.noteButton(actions, c.path);
    this.web(actions, tr('I know something about this'), issueUrl(c)).title = tr('Opens a form of the project on GitHub in your browser. Nothing is sent until you send it there.');
    this.steps(root, c, s);

    const near = related(this.index, c);
    if (near.length) {
      root.createEl('h3', { text: tr('Where this could lead') });
      const rows = root.createDiv({ cls: 'lm-rows lm-near' });
      for (const r of near) this.row(rows, r.item, () => this.openCase(r.item), r.name);
    }
  }

  steps(root, c, s) {
    const list = this.listOf(s);
    const at = list ? list.findIndex(x => x.id === c.id) : -1;
    if (at < 0 || list.length < 2) return;
    const nav = root.createDiv({ cls: 'lm-steps' });
    const step = (text, to) => {
      const b = nav.createEl('button', { text });
      b.disabled = !to;
      b.onclick = () => this.openCase(to, s.list);
    };
    step(tr('Previous'), list[at - 1]);
    nav.createSpan({ cls: 'lm-soft', text: tr('{0} of {1}', at + 1, list.length) });
    step(tr('Next'), list[at + 1]);
  }

  caseConflict(card, c, d) {
    this.rich(card.createEl('p'), d.summary);
    const both = card.createDiv({ cls: 'lm-versions' });
    for (const [name, text, source] of [[tr('Version A'), d.version_a, d.source_a], [tr('Version B'), d.version_b, d.source_b]]) {
      const v = both.createDiv({ cls: 'lm-version' });
      v.createEl('h3', { text: name });
      this.rich(v.createEl('p'), text);
      if (source) this.rich(v.createDiv({ cls: 'lm-source' }), tr('Source: {0}', source));
    }
    this.part(card, tr('Official answer'), d.official);
    this.part(card, tr('Possible explanations'), d.explanations);
    this.part(card, tr('What could settle it'), d.suggestion);
  }

  caseUnknown(card, c, d) {
    this.aboutNote(card, c, d.summary);
    const known = ((this.index.notes.get(c.note) || {}).facts || []);
    if (!known.length) return;
    const box = card.createEl('details');
    box.createEl('summary', { text: tr('What we do know: {0} facts', known.length) });
    const list = box.createEl('ul');
    for (const f of known) {
      const li = list.createEl('li');
      this.rich(li, f.what);
      li.createSpan({ cls: 'lm-soft', text: ` (${WORDS[f.status] ? tr(f.status) : f.status}) ` });
      if (f.source) this.rich(li.createDiv({ cls: 'lm-source' }), f.source);
    }
  }

  caseMissing(card, c, d) {
    card.createEl('p', { text: tr('{0} notes mention this name:', d.mentions.length) });
    const list = card.createEl('ul');
    const add = m => {
      const li = list.createEl('li');
      const b = li.createEl('button', { cls: 'lm-name', text: this.call(m.note), attr: { 'data-lore': m.path } });
      b.onclick = () => this.openNote(m.path);
      this.rich(li.createDiv(), m.text);
    };
    d.mentions.forEach(add);
  }

  caseYear(card, c, d) {
    this.rich(card.createEl('p'), d.summary);
    this.table(card, [[tr('What sources say about when'), d.when], [tr('Who'), d.who], [tr('Where'), d.where], [tr('Source'), d.source]]);
    this.part(card, tr('Why the vault puts it where it is'), d.why);
  }

  caseFact(card, c, d) {
    card.createEl('p', { cls: 'lm-calm', text: tr('The vault marks this as reported: mostly a wiki or the press tells it, and we have not checked the original.') });
    this.aboutNote(card, c, (this.index.notes.get(c.note) || {}).summary);
    this.table(card, [[tr('Who'), d.who], [tr('Why'), d.why], [tr('When'), d.when], [tr('Source'), d.source]]);
  }

  caseQuote(card, c, d) {
    card.createEl('p', { cls: 'lm-calm', text: tr('We know these words only through somebody else. We have not read or heard the original.') });
    this.table(card, [[tr('Who said it'), d.person], [tr('When'), sayDate(d.date)], [tr('Where'), d.where]]);
    this.part(card, tr('What was said'), d.said);
    this.part(card, tr('How sure we are'), d.sure);
    if (/^https?:\/\//i.test(d.url)) this.web(card.createDiv({ cls: 'lm-source' }), tr('Where we read it'), d.url);
  }

  /* ---- Show me around: a few short steps ---- */

  startTour() {
    const { conflict } = this.index.shelves;
    // A case that leads somewhere shows every part.
    const star = conflict.find(c => related(this.index, c).length > 3) || conflict[0];
    const $ = sel => () => this.contentEl.querySelector(sel);
    const show = screen => () => { this.screen = screen; this.draw(); };
    const board = show({ type: 'board' });
    const list = { type: 'list', shelf: 'conflict', filters: {}, shown: PAGE };
    const open = star && show({ type: 'case', id: star.id, title: star.title, list });
    const steps = [
      [board, $('.lm-shelves'), tr('Four shelves of problems'), tr('Everything here is still unsolved. The number says how many cases a shelf holds.')],
      [board, $('.lm-shelf.is-discover'), tr('Just to discover'), tr('Nothing is wrong with these. Others tell them, and we have not checked the original yet.')],
      star && [show(list), $('.lm-filters'), tr('Inside a shelf'), tr('Type a word or choose a kind to make the list shorter. Click a row to open its case.')],
      star && [open, $('.lm-versions'), tr('Weigh the evidence'), tr('Each side is shown with its source. Nobody tells you who is right: you decide.')],
      star && [open, $('.lm-actions'), tr('Read more, or tell us'), tr('Open the note shows all we have. If you know more, the link opens our form on GitHub, and nothing is sent until you send it there.')],
      star && [open, $('.lm-near'), tr('Where this could lead'), tr('Other cases about the same names. Follow them as far as you like: Back brings you home.')],
      [board, $('.lm-search'), tr('Looking for someone?'), tr('Type a character, place or event to see all that is open about it. Names in other languages work too.')],
      [board, () => this.randomBtn, tr('Or let luck decide'), tr('Surprise me picks a case you have not seen yet. That is all: enjoy the mysteries!')],
    ].filter(Boolean);
    this.tour = { steps, at: 0, home: this.screen };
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
    this.spotEl = el.createDiv({ cls: 'lm-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'lm-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lm-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lm-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lm-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lm-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lm-main', text: last ? tr('Start exploring') : tr('Next') });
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
    this.screen = this.tour.home;
    this.tour = null;
    this.app.workspace.trigger('lore-tour');
    this.tourEl.empty();
    this.tourEl.hide();
    this.bar.inert = this.main.inert = false;
    this.draw(true);
  }

  /* ---- small parts ---- */

  aboutNote(card, c, summary) {
    const p = card.createEl('p');
    p.appendText(tr('About') + ' ');
    this.name(p, this.call(c.note), c.note);
    if (summary && plainText(summary) !== c.title) this.rich(p.createSpan(), ': ' + summary);
  }

  noteButton(parent, path) {
    const b = parent.createEl('button', { cls: 'lm-main', text: tr('Open the note') });
    b.onclick = () => this.openNote(path);
  }

  part(card, title, text) {
    if (!text) return;
    card.createEl('h3', { text: title });
    let list = null;
    for (const line of text.split('\n')) {
      const l = line.trim();
      if (!l) { list = null; continue; }
      if (/^[-*]\s+/.test(l)) {
        list = list || card.createEl('ul');
        this.rich(list.createEl('li'), l.replace(/^[-*]\s+/, ''));
      } else {
        list = null;
        this.rich(l.startsWith('>') ? card.createEl('blockquote') : card.createEl('p'), l.replace(/^(>|#+)\s*/, ''));
      }
    }
  }

  table(card, rows) {
    const list = card.createEl('dl');
    for (const [name, text] of rows) {
      if (!text) continue;
      list.createEl('dt', { text: name });
      this.rich(list.createEl('dd'), text);
    }
  }

  rich(parent, text) {
    const all = tokens(said(asText(text)));
    // A bare list of names is shown in the reader's language; inside an English sentence they stay as written.
    const bare = all.every(t => t.t === 'note' || t.t === 'text' && /^[\s,;.·]*$/.test(t.text));
    for (const t of all) {
      if (t.t === 'text') parent.appendText(t.text);
      else if (t.t === 'web') this.web(parent, t.text, t.to);
      else this.name(parent, bare && t.text === t.to ? this.call(t.to) : t.text, t.to);
    }
    return parent;
  }

  web(parent, text, href) {
    return parent.createEl('a', { cls: 'external-link', text, href, attr: { target: '_blank', rel: 'noopener' } });
  }

  /** A name leads to all that is open about it. Other notes simply open. */
  name(parent, text, link) {
    const to = this.index.find(link);
    const name = to ? to.name : link;
    const known = this.index.byName.has(name) || LORE.includes((this.index.notes.get(name) || {}).folder);
    const file = !known && this.app.metadataCache.getFirstLinkpathDest(link, '');
    if (!known && !file) return parent.appendText(text);
    const b = parent.createEl('button', { cls: 'lm-name', text, attr: { 'data-lore': file ? file.path : name } });
    b.onclick = () => known ? this.openName(name) : this.openNote(file.path);
  }
}

class LoreMysteries extends Plugin {
  async onload() {
    readLang(this.app);
    this.registerView(VIEW, leaf => new MysteriesView(leaf, this));
    this.registerEvent(this.app.workspace.on('lore-language', code => this.speak(code)));
    this.registerEvent(this.app.workspace.on('lore-game', () => { for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.load_) leaf.view.load_(); }));
    this.addRibbonIcon('telescope', tr('Open lore mysteries'), () => this.open());
    this.addCommand({ id: 'open', name: tr('Open lore mysteries'), callback: () => this.open() });
  }

  /** Another language was picked, here or in the other lore plugin. */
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

module.exports = LoreMysteries;
module.exports.logic = logic;

});
