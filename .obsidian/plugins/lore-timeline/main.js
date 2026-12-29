'use strict';
/*
 * Lore Timeline for the KrosmozLorePoint vault.
 *
 * Everything shown is read live from the notes. This plugin holds no lore, never changes a note and never
 * goes online. It saves only which view you used last (data.json, next to this file) and the language you picked.
 *
 * Part 1: logic, without any screen. Part 2: the screen.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, setIcon, debounce } = obsidian;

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
  const box = parent.createDiv({ cls, attr: { role: 'group', 'aria-label': tr('Language') } });
  for (const code in LANGS) {
    const b = box.createEl('button', { text: code.toUpperCase(), attr: { 'aria-label': LANGS[code], 'aria-pressed': String(code === lang), lang: code } });
    b.onclick = () => {
      if (app.saveLocalStorage) app.saveLocalStorage('lore-language', code);
      app.workspace.trigger('lore-language', code); // the other lore plugin listens too
    };
  }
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
  'Language': ['Langue', 'Язык'],
  'Back': ['Retour', 'Назад'],
  'Next': ['Suivant', 'Далее'],
  'Previous': ['Précédent', 'Предыдущее'],
  'Skip': ['Passer', 'Пропустить'],
  'Close': ['Fermer', 'Закрыть'],
  'Clear': ['Effacer', 'Сбросить'],
  'Open note': ['Ouvrir la note', 'Открыть заметку'],
  'Show me around': ['Visite guidée', 'Экскурсия'],
  'Start exploring': ['Commencer à explorer', 'Начать исследовать'],
  '{0} of {1}': ['{0} sur {1}', '{0} из {1}'],
  'Unknown': ['Inconnu', 'Неизвестно'],
  'Who': ['Qui', 'Кто'],
  'Where': ['Où', 'Где'],
  'Why': ['Pourquoi', 'Почему'],
  'When': ['Quand', 'Когда'],
  'Source': ['Source', 'Источник'],
  'Or let luck decide': ['Ou laissez faire le hasard', 'Или доверьтесь случаю'],
  'The notes themselves are in English.': ['Les notes elles-mêmes sont en anglais.', 'Сами заметки на английском.'],
  'Sources disagree': ['Sources en désaccord', 'Источники спорят'],
  'Year unknown': ['Année inconnue', 'Год неизвестен'],
  'official': ['officiel', 'официально'],
  'staff': ['équipe d\'Ankama', 'сотрудник Ankama'],
  'reported': ['rapporté', 'с чужих слов'],
  'Lore timeline': ['Chronologie du lore', 'Хронология лора'],
  'Open lore timeline': ['Ouvrir la chronologie du lore', 'Открыть хронологию лора'],
  'View': ['Vue', 'Вид'],
  'Lore map': ['Carte du lore', 'Карта лора'],
  'Walk the story': ['Suivre l\'histoire', 'Прогулка по истории'],
  'Games, series and books': ['Jeux, séries et livres', 'Игры, сериалы и книги'],
  'Surprise me': ['Surprise !', 'Удиви меня'],
  'Fun fact': ['Anecdote', 'Интересный факт'],
  'Got it': ['Compris', 'Понятно'],
  'Find a character, place, event, game or creator': ['Personnage, lieu, événement, jeu ou auteur', 'Персонаж, место, событие, игра или автор'],
  'Search events, people, places, works and makers': ['Chercher des événements, personnages, lieux, œuvres et auteurs', 'Поиск событий, персонажей, мест, произведений и авторов'],
  'Nothing found': ['Rien trouvé', 'Ничего не найдено'],
  'No event notes were found in the Events folder of this vault.': ['Aucune note d\'événement dans le dossier Events de cette base.', 'В папке Events этой базы нет заметок о событиях.'],
  'No date given': ['Pas de date', 'Дата не указана'],
  'Era': ['Ère', 'Эпоха'],
  '(explained)': ['(expliqué)', '(объяснено)'],
  'Still unknown': ['Encore inconnu', 'Пока неизвестно'],
  'Lore map. Left and right arrows go from event to event, Enter opens the note.': ['Carte du lore. Les flèches gauche et droite passent d\'un événement à l\'autre, Entrée ouvre la note.', 'Карта лора. Стрелки влево и вправо ведут от события к событию, Enter открывает заметку.'],
  'Zoom in': ['Zoomer', 'Приблизить'],
  'Zoom out': ['Dézoomer', 'Отдалить'],
  'Show all': ['Tout afficher', 'Показать всё'],
  'What the marks mean': ['Légende', 'Что значат знаки'],
  'A source gives the year': ['Une source donne l\'année', 'Год назван в источнике'],
  'Rough date from a source': ['Date approximative selon une source', 'Примерная дата из источника'],
  'No source gives a year; its place is our best guess': ['Aucune source ne donne l\'année ; sa place est notre estimation', 'Год не назван ни в одном источнике, место на линии наша оценка'],
  'Sources disagree on something': ['Les sources se contredisent sur un point', 'Источники в чём-то расходятся'],
  'A dot with a number holds several events: click it to zoom in. Its title is the event with the most connections. Distances are not to scale. The dial only shows how far along the map you are. The era names are this vault\'s own labels, and the small shapes beside them are only decoration.': ['Un point avec un nombre regroupe plusieurs événements : cliquez pour zoomer. Son titre est l\'événement qui a le plus de liens. Les distances ne sont pas à l\'échelle. Le cadran montre seulement où vous êtes sur la carte. Les noms des ères sont propres à cette base, et les petites formes à côté sont juste décoratives.', 'В точке с числом несколько событий: нажмите, чтобы приблизить. Её подпись — событие, у которого больше всего связей. Расстояния не в масштабе. Циферблат показывает только ваше место на карте. Названия эпох придуманы для этой базы, а фигурки рядом с ними просто украшение.'],
  'Around year {0}': ['Vers l\'an {0}', 'Около {0} года'],
  '{0} events': [['{0} événement', '{0} événements'], ['{0} событие', '{0} события', '{0} событий']],
  'and {0} more': ['et {0} de plus', 'и ещё {0}'],
  'about {0} years': [['environ {0} an', 'environ {0} ans'], ['около {0} года', 'около {0} лет', 'около {0} лет']],
  'unknown length': ['durée inconnue', 'сколько прошло, неизвестно'],
  'Follow through {0} events': [['Suivre dans {0} événement', 'Suivre dans {0} événements'], ['Проследить через {0} событие', 'Проследить через {0} события', 'Проследить через {0} событий']],
  'Made {0} works': [['A fait {0} œuvre', 'A fait {0} œuvres'], ['Участие в {0} произведении', 'Участие в {0} произведениях', 'Участие в {0} произведениях']],
  'worked on {0} works': [[': {0} œuvre', ': {0} œuvres'], [': {0} произведение', ': {0} произведения', ': {0} произведений']],
  'in {0} events': [[': {0} événement', ': {0} événements'], [': {0} событие', ': {0} события', ': {0} событий']],
  '{0} events have no usable sort_year and cannot be shown.': [['{0} événement n\'a pas de sort_year valable et ne peut pas être affiché.', '{0} événements n\'ont pas de sort_year valable et ne peuvent pas être affichés.'], ['У {0} события нет верного sort_year, показать его нельзя.', 'У {0} событий нет верного sort_year, показать их нельзя.', 'У {0} событий нет верного sort_year, показать их нельзя.']],
  'Follow {0}': ['Suivre : {0}', 'Проследить: {0}'],
  'Open {0}': ['Ouvrir : {0}', 'Открыть: {0}'],
  'Your walk:': ['Votre parcours :', 'Ваш путь:'],
  'Before': ['Avant', 'До'],
  'After': ['Après', 'После'],
  'Other paths': ['Autres chemins', 'Другие пути'],
  'Leads here': ['Mène ici', 'Ведёт сюда'],
  'Previous in time': ['Juste avant', 'Раньше по времени'],
  'What follows': ['Ce qui suit', 'Что было дальше'],
  'Next in time': ['Juste après', 'Позже по времени'],
  'Also with {0}': ['Aussi avec : {0}', 'Тоже здесь: {0}'],
  'Also in {0}': ['Même lieu : {0}', 'То же место: {0}'],
  'No notes about games, series or books were found in the Sources folder of this vault.': ['Aucune note sur des jeux, séries ou livres dans le dossier Sources de cette base.', 'В папке Sources этой базы нет заметок об играх, сериалах и книгах.'],
  'A bar runs from the first to the last known release. A dashed bar means that only the year is known.': ['Une barre va de la première à la dernière sortie connue. Une barre en pointillé signifie que seule l\'année est connue.', 'Полоса тянется от первого до последнего известного выпуска. Пунктир значит, что известен только год.'],
  'No release date in the vault': ['Pas de date de sortie dans la base', 'Даты выхода в базе нет'],
  'Release: {0}': ['Sortie : {0}', 'Выход: {0}'],
  'Kind': ['Type', 'Вид'],
  'Made by': ['Fait par', 'Создатели'],
  'Set in': ['Époque', 'Время действия'],
  'Canon': ['Canon', 'Канон'],
  'Site': ['Site', 'Сайт'],
  'Official page': ['Page officielle', 'Официальная страница'],
  'Who did what': ['Qui a fait quoi', 'Кто что делал'],
  'Story in short': ['L\'histoire en bref', 'Сюжет коротко'],
  'No new fact was found this time. Try once more.': ['Pas de nouvelle anecdote cette fois. Réessayez.', 'Нового факта в этот раз не нашлось. Попробуйте ещё раз.'],
  'Did you know? About': ['Le saviez-vous ? À propos de', 'А вы знали? Тема:'],
  'Sources disagree on something in this note, so open it for the whole story.': ['Les sources se contredisent sur un point de cette note : ouvrez-la pour tout savoir.', 'В этой заметке источники в чём-то расходятся. Откройте её, чтобы узнать всё.'],
  'Another one': ['Une autre', 'Ещё один'],
  'Show on the map': ['Voir sur la carte', 'Показать на карте'],
  'Follow through history': ['Suivre dans l\'histoire', 'Проследить в истории'],
  'The whole story at once': ['Toute l\'histoire d\'un coup', 'Вся история сразу'],
  'This line is the history of the Krosmoz, from its creation on the left to the latest events on the right.': ['Cette ligne est l\'histoire du Krosmoz, de sa création à gauche aux derniers événements à droite.', 'Эта линия — история Кросмоза: от сотворения слева до последних событий справа.'],
  'Every dot is an event': ['Chaque point est un événement', 'Каждая точка — событие'],
  'This one is "{0}". A dot with a number holds several events: click it to look closer.': ['Celui-ci est « {0} ». Un point avec un nombre regroupe plusieurs événements : cliquez pour voir de plus près.', 'Эта точка — «{0}». В точке с числом несколько событий: нажмите, чтобы рассмотреть ближе.'],
  'Read what happened': ['Lisez ce qui s\'est passé', 'Читайте, что случилось'],
  'Click a dot and its card opens: who, where, why, and which source says so.': ['Cliquez sur un point et sa fiche s\'ouvre : qui, où, pourquoi, et quelle source le dit.', 'Нажмите на точку, и откроется карточка: кто, где, почему и какой источник так говорит.'],
  'How sure is the date?': ['La date est-elle sûre ?', 'Насколько точна дата?'],
  'A full dot has a year from a source. A dashed one is our best guess. An exclamation mark means that sources disagree.': ['Un point plein a une année donnée par une source. En pointillé, c\'est notre estimation. Un point d\'exclamation signifie que les sources se contredisent.', 'У сплошной точки год взят из источника. Пунктирная — наша оценка. Восклицательный знак значит, что источники расходятся.'],
  'Follow a name': ['Suivez un nom', 'Проследите за именем'],
  'Click any name on a card and everything with it lights up. Here it is {0}. Previous and Next go through those events.': ['Cliquez sur un nom d\'une fiche et tout ce qui le concerne s\'éclaire. Ici : {0}. Précédent et Suivant parcourent ces événements.', 'Нажмите на имя в карточке, и подсветится всё, что с ним связано. Здесь это {0}. «Предыдущее» и «Далее» ведут по этим событиям.'],
  'Move around': ['Déplacez-vous', 'Двигайтесь по карте'],
  'Drag to move, and scroll or pinch to zoom. The last button brings the whole story back.': ['Faites glisser pour vous déplacer, et utilisez la molette ou deux doigts pour zoomer. Le dernier bouton réaffiche toute l\'histoire.', 'Тяните, чтобы двигаться, крутите колесо или сводите пальцы, чтобы менять масштаб. Последняя кнопка снова покажет всю историю.'],
  'Prefer one event at a time? Choose this view, then pick a path: before, after, or something with the same people or place.': ['Vous préférez un événement à la fois ? Choisissez cette vue, puis un chemin : avant, après, ou avec les mêmes personnes ou le même lieu.', 'Удобнее по одному событию? Выберите этот вид, а затем путь: до, после или событие с теми же героями или местом.'],
  'This view shows when each work came out in the real world. Click one to see who made it.': ['Cette vue montre quand chaque œuvre est sortie dans le monde réel. Cliquez sur l\'une d\'elles pour voir qui l\'a faite.', 'Этот вид показывает, когда каждое произведение вышло в реальном мире. Нажмите на него, чтобы узнать создателей.'],
  'Looking for something?': ['Vous cherchez quelque chose ?', 'Что-то ищете?'],
  'Type a character, place, game or creator. Names in other languages work too.': ['Tapez un personnage, un lieu, un jeu ou un auteur. Les noms français marchent aussi.', 'Введите персонажа, место, игру или автора. Русские имена тоже подходят.'],
  'Surprise me jumps to something new. Fun fact tells you one thing from the vault, with its source. That is all: enjoy exploring!': ['Surprise ! vous emmène vers du nouveau. Anecdote vous raconte un fait de la base, avec sa source. C\'est tout : bonne exploration !', '«Удиви меня» ведёт к чему-то новому. «Интересный факт» расскажет что-нибудь из базы и назовёт источник. Вот и всё: приятного путешествия!'],
  'A source gives this year': ['Une source donne cette année', 'Этот год назван в источнике'],
  'A source gives a rough date': ['Une source donne une date approximative', 'Источник называет примерную дату'],
  'No source gives a year; its place here is our best guess': ['Aucune source ne donne l\'année ; sa place ici est notre estimation', 'Год не назван ни в одном источнике, место здесь — наша оценка'],
  'Official: from Ankama itself': ['Officiel : vient d\'Ankama', 'Официально: от самой Ankama'],
  'Said by someone at Ankama': ['Dit par quelqu\'un d\'Ankama', 'Сказал кто-то из Ankama'],
  'Told by a wiki or the press': ['Dit par un wiki ou la presse', 'Так пишет вики или пресса'],
  'Main story': ['Histoire principale', 'Основная история'],
  'Side story': ['Histoire annexe', 'Побочная история'],
  'Parody': ['Parodie', 'Пародия'],
  'Unclear': ['Pas clair', 'Неясно'],
  'Online game (MMORPG)': ['Jeu en ligne (MMORPG)', 'Онлайн-игра (MMORPG)'],
  'Every dot is something that happened. Click one to read it, or click a name to follow it through history. No idea where to start? Press Surprise me.': ['Chaque point est un événement. Cliquez dessus pour le lire, ou cliquez sur un nom pour le suivre dans l\'histoire. Vous ne savez pas où commencer ? Cliquez sur Surprise !', 'Каждая точка — событие. Нажмите на неё, чтобы прочитать, или на имя, чтобы проследить его в истории. Не знаете, с чего начать? Нажмите «Удиви меня».'],
  'Pick any path to keep walking. You can always go back through the names at the top.': ['Choisissez un chemin pour continuer. Vous pouvez toujours revenir grâce aux noms en haut.', 'Выберите любой путь и идите дальше. Вернуться всегда можно по именам вверху.'],
  'Every game, series, comic and book by its real release date. Click one to see who made it, then click a maker to light up everything else they worked on.': ['Chaque jeu, série, BD et livre à sa vraie date de sortie. Cliquez dessus pour voir qui l\'a fait, puis cliquez sur un auteur pour éclairer tout ce qu\'il a fait d\'autre.', 'Все игры, сериалы, комиксы и книги по дате выхода. Нажмите, чтобы узнать создателей, а потом на автора, чтобы подсветить все его работы.'],
  'Games': ['Jeux', 'Игры'],
  'Series and films': ['Séries et films', 'Сериалы и фильмы'],
  'Comics and manga': ['BD et mangas', 'Комиксы и манга'],
  'Books': ['Livres', 'Книги'],
  'Magazines, sites, music and more': ['Magazines, sites, musique et autres', 'Журналы, сайты, музыка и другое'],
  'Creation': ['Création', 'Сотворение'],
  'Primitive Age': ['Âge primitif', 'Первобытная эпоха'],
  'Age of the Dofus': ['Âge des Dofus', 'Эпоха Дофусов'],
  'Era of Wakfu': ['Ère du Wakfu', 'Эра Вакфу'],
  'mmorpg': ['MMORPG', 'MMORPG'],
  'video game': ['jeu vidéo', 'видеоигра'],
  'board game': ['jeu de société', 'настольная игра'],
  'series': ['série', 'сериал'],
  'special': ['épisode spécial', 'спецвыпуск'],
  'film': ['film', 'фильм'],
  'short film': ['court métrage', 'короткометражка'],
  'web series': ['websérie', 'веб-сериал'],
  'comic': ['BD', 'комикс'],
  'manga': ['manga', 'манга'],
  'artbook': ['artbook', 'артбук'],
  'novel': ['roman', 'роман'],
  'short story': ['nouvelle', 'рассказ'],
  'website': ['site web', 'сайт'],
  'music': ['musique', 'музыка'],
  'timeline board': ['frise chronologique', 'лента времени'],
};
const PLURALS = {
  '{0} events': ['{0} event', '{0} events'],
  'about {0} years': ['about {0} year', 'about {0} years'],
  'Follow through {0} events': ['Follow through {0} event', 'Follow through {0} events'],
  'Made {0} works': ['Made {0} work', 'Made {0} works'],
  'worked on {0} works': ['worked on {0} work', 'worked on {0} works'],
  'in {0} events': ['in {0} event', 'in {0} events'],
  '{0} events have no usable sort_year and cannot be shown.': ['{0} event has no usable sort_year and cannot be shown.', '{0} events have no usable sort_year and cannot be shown.'],
};

/* ------------------------------------------------------------------ 1. Logic */

const MIN_GAP = 14;      // map units between two neighbouring events
const MAX_GAP = 150;
const MAX_ZOOM = 8;
const LONG_GAP = 200;    // years; from here on the line is drawn as a break
const DOT_SPACE = 24;    // pixels a dot needs
const MAX_STACK = 4;     // more dots than this on one spot become one dot with a number
const BANDS = ['Creation', 'Primitive Age', 'Age of the Dofus', 'Era of Wakfu'];
const LANES = [
  ['Games', ['mmorpg', 'video game', 'board game']],
  ['Series and films', ['series', 'special', 'film', 'short film', 'short', 'web series']],
  ['Comics and manga', ['comic', 'manga']],
  ['Books', ['artbook', 'novel', 'short story']],
  ['Magazines, sites, music and more', []],
];
const LINK = /\[\[([^\]|\\#]+)(?:#[^\]|\\]*)?(?:\\?\|([^\]]*))?\]\]/g;

function asText(v) {
  if (v === null || v === undefined) return '';
  // [[Name]] without quotes is a list in a list for YAML
  if (Array.isArray(v)) return v.map(x => Array.isArray(x) ? `[[${x.join(', ')}]]` : asText(x)).join(', ');
  return String(v).trim();
}

function readYear(v) {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const parseLinks = text => [...asText(text).matchAll(LINK)].map(m => m[1].trim());

/** Splits text into plain text, links to notes and links to web pages. */
function tokens(text) {
  const out = [];
  const plain = s => {
    s = s.replace(/[`*]/g, '');
    if (!s) return;
    const last = out[out.length - 1];
    if (last && last.t === 'text') last.text += s; else out.push({ t: 'text', text: s });
  };
  const any = new RegExp(LINK.source + '|\\[([^\\]]*)\\]\\(((?:[^()\\s]|\\([^()]*\\))+)\\)', 'g');
  let at = 0;
  text = asText(text);
  for (const m of text.matchAll(any)) {
    plain(text.slice(at, m.index));
    if (m[1]) out.push({ t: 'note', text: (m[2] || m[1]).trim(), to: m[1].trim() });
    else if (/^https?:\/\//i.test(m[4])) out.push({ t: 'web', text: m[3], to: m[4] });
    else plain(m[3]);
    at = m.index + m[0].length;
  }
  plain(text.slice(at));
  return out;
}

function rowLinks(body, which) {
  const row = body.match(new RegExp(`^\\|\\s*${which} it\\s*\\|(.*)\\|\\s*$`, 'm'));
  return row ? parseLinks(row[1]) : [];
}

const FILLER = /^(none\b|nothing (else|more)\b|no open question\b|no source read says more\b)/i;

/** The text of one "## Title" part of a note. */
function section(body, title) {
  const part = body.replace(/\r/g, '').match(new RegExp(`^## ${title}[ ]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm'));
  return part ? part[1].trim() : '';
}

/** Rows of a table, without its head. A "\\|" inside a cell does not split it. */
function tableRows(text) {
  return text.split('\n').filter(l => /^\s*\|/.test(l)).slice(2)
    .map(l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim()));
}

function stillUnknown(body) {
  return section(body, 'Not known').split('\n').map(l => l.replace(/^\s*[-*]\s+/, '').trim()).filter(l => l && !FILLER.test(l));
}

/** Makes an event from a note, or null when it has no usable sort_year. `resolve` turns a link into a note name. */
function readEvent({ name, path, fm, body, resolve, conflicts = [] }) {
  const year = readYear(fm.sort_year);
  if (year === null) return null;
  const threads = [];
  for (const kind of ['who', 'where']) {
    for (const link of parseLinks(fm[kind])) {
      const key = resolve(link);
      if (!threads.some(t => t.key === key)) threads.push({ key, kind });
    }
  }
  const field = {};
  for (const k of ['when', 'who', 'where', 'why', 'summary', 'status', 'source', 'era']) field[k] = asText(fm[k]);
  return {
    name, path, year, ...field, threads, conflicts,
    precision: asText(fm.precision) || 'placed',
    before: rowLinks(body, 'Before').map(resolve),
    after: rowLinks(body, 'After').map(resolve),
    unknown: stillUnknown(body),
  };
}

/** The rows of a note's Facts table that say something on their own. Fan theories are left out. */
function readFacts(body) {
  const lines = section(body, 'Facts').split('\n').filter(l => /^\s*\|/.test(l));
  if (!lines.length) return [];
  const head = lines[0].split('|').slice(1).map(c => c.trim().toLowerCase());
  const known = v => /^(unknown|none)?\.?$/i.test(v || '') ? '' : v;
  return tableRows(lines.join('\n')).map(cells => {
    const of = name => cells[head.indexOf(name)] || '';
    return { what: of('what'), why: known(of('why')), when: known(of('when')), status: of('status'), source: known(of('source')) };
  }).filter(f => f.what.length > 24 && f.source && ['official', 'staff', 'reported'].includes(f.status));
}

/** A real-world date (YYYY, YYYY-MM or YYYY-MM-DD) as the span of time it can mean, in years. */
function readDate(v) {
  const m = asText(v).match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!m) return null;
  const y = +m[1], month = m[2] ? +m[2] - 1 : 0, day = m[3] ? +m[3] - 1 : 0;
  const from = y + (month + day / 31) / 12;
  return { from, to: from + (m[3] ? 1 / 365 : m[2] ? 1 / 12 : 1), rough: !m[2] };
}

/** Makes a work (game, series, book...) from a note in Sources. */
function readWork({ name, path, fm, body, resolve, isMaker = () => true }) {
  const medium = asText(fm.medium).toLowerCase();
  const lane = LANES.findIndex(l => l[1].includes(medium));
  const credits = tableRows(section(body, 'Makers')).filter(c => c[0]).map(c => ({ who: c[0], did: c[1] || '' }));
  // Voice credits also link to characters: only people and companies count as makers.
  const makers = [...new Set([fm.makers, ...credits.map(c => c.who)].flatMap(parseLinks).map(resolve))].filter(isMaker);
  const text = k => asText(fm[k]);
  const known = v => /^(unknown|none)\b[^,;]*$/i.test(v) ? '' : v;
  return {
    name, path, medium, lane: lane < 0 ? LANES.length - 1 : lane, makers, credits,
    start: readDate(fm.release), end: readDate(fm.release_end),
    released: text('release') + (text('release_end') ? ` to ${text('release_end')}` : ''),
    madeBy: text('makers'), inWorld: known(text('in_world')), canon: text('canon'), status: text('status'),
    site: text('official_url'), summary: text('summary'), story: section(body, 'Story in short'), unknown: stillUnknown(body),
  };
}

/** Gives each work the first row of its lane where its bar and title fit. */
function packWorks(works, xOf, titleWidth) {
  const lanes = LANES.map(() => []);
  const placed = [];
  for (const w of [...works].filter(q => q.start).sort((a, b) => a.start.from - b.start.from || a.name.localeCompare(b.name))) {
    const x = xOf(w.start.from);
    const width = Math.max(12, xOf(Math.max(w.end ? w.end.to : 0, w.start.to)) - x);
    const rows = lanes[w.lane];
    let row = rows.findIndex(right => right < x);
    if (row < 0) row = rows.length;
    rows[row] = x + width + titleWidth(w.name) + 16;
    placed.push({ work: w, x, width, row });
  }
  return { placed, rows: lanes.map(l => l.length) };
}

function gapSize(years) {
  return Math.min(MAX_GAP, MIN_GAP + 26 * Math.log10(1 + years));
}

/** Puts events on one line, in order. Distance grows slowly with the years between two events. */
function layout(list) {
  const events = [...list].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  const gaps = [];
  let creation = true;
  let x = 0;
  events.forEach((e, i) => {
    e.index = i;
    const prev = events[i - 1];
    if (prev) {
      const years = e.year - prev.year;
      x += gapSize(years);
      if (years >= LONG_GAP) {
        // A placed year is ours, not a source's: never turn it into a number of years.
        const known = prev.precision !== 'placed' && e.precision !== 'placed';
        gaps.push({ from: prev.x, to: x, text: known ? tr('about {0} years', Math.round(years)) : tr('unknown length') });
      }
    }
    e.x = x;
    creation = creation && e.era === 'Creation';
    e.band = creation ? 0 : e.year < -211 ? 1 : e.year < 789 ? 2 : 3;
  });
  const bands = [];
  events.forEach((e, i) => {
    const last = bands[bands.length - 1];
    if (last && last.band === e.band) { last.to = e.x; return; }
    const edge = i ? (events[i - 1].x + e.x) / 2 : -Infinity;
    if (last) last.to = edge;
    bands.push({ band: e.band, name: BANDS[e.band], from: edge, to: e.x });
  });
  if (bands.length) bands[bands.length - 1].to = Infinity;
  return { events, gaps, bands };
}

/** Groups events that would touch each other at this zoom. */
function clusters(events, zoom) {
  const out = [];
  for (const e of events) {
    const px = e.x * zoom;
    const last = out[out.length - 1];
    if (last && px - last.x < DOT_SPACE) last.events.push(e);
    else out.push({ x: px, events: [e] });
  }
  return out;
}

/**
 * Gives each title a row (0 is the nearest to the line), or -1 when there is no room.
 * A title takes the deepest row it can reach without its line crossing another title.
 */
function labelRows(items, rows) {
  const right = new Array(rows).fill(-Infinity);
  return items.map(it => {
    let r = -1;
    while (r + 1 < rows && right[r + 1] < it.x) r++;
    if (r >= 0) right[r] = it.x + it.w;
    return r;
  });
}

/** Uses only as many rows as the titles need, so that they stay close to the line. */
function compactRows(items, most) {
  let best = [];
  for (let n = 1; n <= most; n++) {
    best = labelRows(items, n);
    if (!best.includes(-1)) break;
  }
  return best;
}

/** The event that names a group: the one other events and names connect to most. */
function headline(events, weight) {
  return events.reduce((a, e) => weight(e) > weight(a) ? e : a);
}

function walkPaths(event, events, visited) {
  const byName = new Map(events.map(e => [e.name, e]));
  const side = (names, neighbour) => {
    const found = [...new Set(names)].map(n => byName.get(n)).filter(e => e && e !== event);
    if (found.length) return found.slice(0, 2).map(e => ({ event: e, stated: true }));
    return neighbour ? [{ event: neighbour, stated: false }] : [];
  };
  const before = side(event.before, events[event.index - 1]);
  const after = side(event.after, events[event.index + 1]);

  const used = new Set([event, ...before.map(p => p.event), ...after.map(p => p.event)]);
  const names = event.threads
    .map(t => ({ ...t, events: events.filter(e => e !== event && e.threads.some(q => q.key === t.key)) }))
    .filter(t => t.events.length)
    .sort((a, b) => a.events.length - b.events.length);
  const also = [];
  for (const fresh of [true, false]) {
    // One path per name in each round, so that a common name cannot fill every place.
    for (let found = true; found && also.length < 4;) {
      found = false;
      for (const t of names) {
        if (also.length >= 4) break;
        const next = t.events
          .filter(e => !used.has(e) && visited.has(e.name) !== fresh)
          .sort((a, b) => Math.abs(a.index - event.index) - Math.abs(b.index - event.index))[0];
        if (!next) continue;
        used.add(next);
        also.push({ event: next, key: t.key, kind: t.kind });
        found = true;
      }
    }
  }
  return { before, after, also };
}

/** A random event that was not seen yet. Once all were seen, it starts again. */
function surprise(pool, seen, current) {
  if (!pool.length) return null;
  const others = pool.filter(e => e.name !== current);
  if (!others.length) return pool[0];
  let fresh = others.filter(e => !seen.has(e.name));
  if (!fresh.length) {
    pool.forEach(e => seen.delete(e.name));
    fresh = others;
  }
  const pick = fresh[Math.floor(Math.random() * fresh.length)];
  seen.add(pick.name);
  return pick;
}

const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function search(index, query, max = 12) {
  const q = fold(query);
  if (!q) return [];
  const hits = [];
  for (const item of index) {
    const title = fold(item.title);
    const other = item.names.find(n => fold(n).includes(q));
    const score = title === q ? 0 : title.startsWith(q) ? 1 : title.includes(q) ? 2 : other ? 3 : -1;
    if (score >= 0) hits.push({ ...item, score, other: score === 3 ? other : '' });
  }
  return hits.sort((a, b) => a.score - b.score || a.title.length - b.title.length).slice(0, max);
}

const logic = { WORDS, PLURALS, tr, sayDate, localName, speak: code => { lang = code; }, MIN_GAP, MAX_GAP, MAX_ZOOM, asText, readYear, parseLinks, tokens, rowLinks, stillUnknown, readEvent, layout, clusters, labelRows, compactRows, headline, walkPaths, surprise, search, LANES, section, tableRows, readDate, readWork, packWorks, readFacts };

/* ----------------------------------------------------------------- 2. Screen */

const VIEW = 'lore-timeline';
const SVG = 'http://www.w3.org/2000/svg';
const CERTAINTY = {
  exact: 'A source gives this year',
  approx: 'A source gives a rough date',
  placed: 'No source gives a year; its place here is our best guess',
};
const STATUS = {
  official: 'Official: from Ankama itself',
  staff: 'Said by someone at Ankama',
  reported: 'Told by a wiki or the press',
};
const CANON = { main: 'Main story', side: 'Side story', parody: 'Parody', unclear: 'Unclear' };
const KIND = { mmorpg: 'Online game (MMORPG)' };
const sayMedium = w => WORDS[w.medium] ? tr(w.medium) : w.medium;
const HINTS = {
  map: 'Every dot is something that happened. Click one to read it, or click a name to follow it through history. No idea where to start? Press Surprise me.',
  walk: 'Pick any path to keep walking. You can always go back through the names at the top.',
  works: 'Every game, series, comic and book by its real release date. Click one to see who made it, then click a maker to light up everything else they worked on.',
};
// Small shapes, centred on 0,0. Decoration for names and buttons only: an event is always a plain dot,
// so that nobody thinks a Dofus was part of it.
const EGG = 'M0 -9.5C4.4 -9.5 7.4 -3 7.4 1.6C7.4 5.7 4.2 8.4 0 8.4C-4.2 8.4 -7.4 5.7 -7.4 1.6C-7.4 -3 -4.4 -9.5 0 -9.5Z';
const ERA_SHAPES = [
  'M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z',                                        // first light
  'M0 -8L7 -4V4L0 8L-7 4V-4ZM0 0V8M0 0L7 -4M0 0L-7 -4',                              // Eliacube
  EGG + 'M-3.4 1.2A1.4 1.4 0 1 0 -.6 1.2A1.4 1.4 0 1 0 -3.4 1.2M1.2 -3A1.1 1.1 0 1 0 3.4 -3A1.1 1.1 0 1 0 1.2 -3', // Dofus
  'M0 0C1.5 -2 4 -.5 3.4 2C2.6 5 -2.6 5.4 -4.4 2C-6.4 -2.4 -3 -7 1.6 -7C5.6 -7 8 -4 8 -.5', // a curl of Wakfu
];
/** A release, or the first and last of several. */
const sayRelease = text => text.split(' to ').map(s => s === 'Unknown' ? tr('Unknown') : sayDate(s)).join(lang === 'en' ? ' to ' : ' – ');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function svg(parent, tag, attrs = {}, text) {
  const el = parent.ownerDocument.createElementNS(SVG, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (text !== undefined) el.textContent = text;
  parent.appendChild(el);
  return el;
}

function drawDot(parent, e, x, y) {
  const g = svg(parent, 'g', { class: `lt-dot lt-band-${e.band} is-${e.precision}`, transform: `translate(${x} ${y})` });
  svg(g, 'circle', { r: 12, class: 'lt-hit' });
  const pop = svg(g, 'g', { class: 'lt-pop' }); // moves on its own, so that hops do not disturb the place
  svg(pop, 'circle', { r: 7.5, class: 'lt-shape' });
  if (e.precision === 'approx') svg(pop, 'path', { d: 'M0 -7.5A7.5 7.5 0 0 0 0 7.5Z', class: 'lt-half' });
  if (e.conflicts && e.conflicts.length) svg(pop, 'text', { x: 7, y: -5, class: 'lt-mark' }, '!');
  return g;
}

class TimelineView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.mode = plugin.settings.mode;
    this.events = [];
    this.gaps = [];
    this.bands = [];
    this.selected = null;   // event
    this.thread = null;     // { key, events }
    this.trail = [];        // names of the events in this walk
    this.visited = new Set();
    this.seen = new Set();
    this.works = [];
    this.work = null;       // chosen game, series, book...
    this.maker = null;      // { key, works }
    this.seenWorks = new Set();
    this.called = new Map(); // names in the reader's language
    this.seenFacts = new Set();
    this.tour = null;       // { steps, at } while the reader is shown around
    this.reveal = 'open';   // what the next drawing brings in with an animation
    this.landed = false;    // the next drawing lets the chosen egg hop
    this.zoom = 0;          // 0: not shown yet
    this.tx = 0;
    this.width = 0;
    this.height = 0;
  }

  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore timeline'); }
  getIcon() { return 'milestone'; }

  async onOpen() {
    this.build();
    const reload = debounce(() => this.load_(), 600, true);
    const mc = this.app.metadataCache;
    this.registerEvent(mc.on('changed', reload));
    this.registerEvent(mc.on('deleted', reload));
    this.registerEvent(mc.on('resolved', reload));
    this.registerEvent(this.app.vault.on('rename', reload));
    await this.load_();
  }

  async onClose() {
    if (this.observer) this.observer.disconnect();
    this.stopFlight();
  }

  /* ---- reading the vault ---- */

  async load_() {
    const { metadataCache: mc, vault } = this.app;
    const run = this.run = (this.run || 0) + 1;
    const files = vault.getMarkdownFiles().filter(f => /^(Events|Sources)\//.test(f.path));
    const read = [];
    const works = [];
    let left = 0;
    for (const f of files) {
      const cache = mc.getFileCache(f);
      const fm = cache && cache.frontmatter;
      if (!fm || (fm.type !== 'event' && fm.type !== 'source')) continue;
      const target = link => mc.getFirstLinkpathDest(link, f.path);
      const resolve = link => { const to = target(link); return to ? to.basename : link; };
      if (fm.type === 'source') {
        works.push(readWork({ name: f.basename, path: f.path, fm, body: await vault.cachedRead(f), resolve,
          isMaker: key => { const to = target(key); return !to || /^(Creators|Companies)\//.test(to.path); } }));
        continue;
      }
      const conflicts = new Map();
      for (const l of [...(cache.links || []), ...(cache.frontmatterLinks || [])]) {
        const to = target(l.link.split('#')[0]);
        if (to && to.path.startsWith('Conflicts/')) conflicts.set(to.path, to);
      }
      const e = readEvent({
        name: f.basename, path: f.path, fm, body: await vault.cachedRead(f),
        resolve,
        conflicts: [...conflicts.values()].map(c => {
          const cf = (mc.getFileCache(c) || {}).frontmatter || {};
          return { name: c.basename, path: c.path, summary: asText(cf.summary), explained: asText(cf.ruling) === 'explained' };
        }),
      });
      if (e) read.push(e); else left++;
    }
    if (run !== this.run) return; // a newer reading has started

    // Keep the same event in the middle of the screen when notes change.
    const mid = this.zoom ? (this.width / 2 - this.tx) / this.zoom : 0;
    const anchor = this.events.reduce((a, e) => !a || Math.abs(e.x - mid) < Math.abs(a.x - mid) ? e : a, null);
    this.called = new Map();
    Object.assign(this, layout(read));
    this.left = left;
    const links = new Map();
    for (const e of this.events) for (const n of new Set([...e.before, ...e.after])) links.set(n, (links.get(n) || 0) + 1);
    this.weight = e => 2 * (links.get(e.name) || 0) + e.threads.length + e.conflicts.length;
    const again = name => this.events.find(e => e.name === name) || null;
    if (anchor && this.zoom) {
      const now = again(anchor.name);
      if (now) this.tx += (anchor.x - now.x) * this.zoom;
    }
    this.selected = this.selected && again(this.selected.name);
    this.trail = this.trail.filter(again);
    if (this.thread) this.thread = this.makeThread(this.thread.key);
    this.works = works.sort((a, b) => (a.start ? a.start.from : Infinity) - (b.start ? b.start.from : Infinity) || a.name.localeCompare(b.name));
    this.work = this.work && this.works.find(w => w.name === this.work.name) || null;
    if (this.maker) this.maker = this.makeMaker(this.maker.key);
    this.makeIndex();
    this.render();
  }

  /** What a note is called in the reader's language. */
  call(name) {
    if (lang === 'en') return name;
    if (!this.called.has(name)) this.called.set(name, localName(this.infoOf(name).fm) || name);
    return this.called.get(name);
  }

  /** Draws everything again in the language that was picked. */
  async speak() {
    const had = this.barEl.contains(this.barEl.ownerDocument.activeElement);
    if (this.tour) this.endTour();
    this.observer.disconnect();
    this.stopFlight();
    this.build();
    await this.load_();
    if (this.leaf.updateHeader) this.leaf.updateHeader(); // the title of the tab
    if (this.titleEl) this.titleEl.setText(this.getDisplayText());
    if (had) { const b = this.contentEl.querySelector('[aria-pressed="true"]'); if (b) b.focus(); }
  }

  noteOf(name) { return this.app.metadataCache.getFirstLinkpathDest(name, ''); }

  infoOf(name) {
    const file = this.noteOf(name);
    const fm = file && (this.app.metadataCache.getFileCache(file) || {}).frontmatter;
    return { file, fm: fm || {} };
  }

  makeIndex() {
    const count = new Map();
    for (const e of this.events) for (const t of e.threads) count.set(t.key, (count.get(t.key) || 0) + 1);
    const names = name => {
      const { fm } = this.infoOf(name);
      const out = Array.isArray(fm.aliases) ? fm.aliases.map(asText) : [asText(fm.aliases)];
      for (const k in fm) if (/^name_[a-z]{2}$/.test(k)) out.push(asText(fm[k]));
      return [...new Set(out)].filter(n => n && n !== name);
    };
    this.index = [
      ...[...count].map(([key, n]) => ({ kind: 'thread', title: key, names: names(key), note: tr('Follow through {0} events', n) })),
      ...this.events.map(e => ({ kind: 'event', title: e.name, names: names(e.name), note: said(e.when) })),
      ...this.works.map(w => ({ kind: 'work', title: w.name, names: names(w.name), note: `${sayMedium(w)}, ${sayRelease(w.released)}` })),
      ...[...new Set(this.works.flatMap(w => w.makers))].map(key => {
        const n = this.makeMaker(key).works.length;
        return { kind: 'maker', title: key, names: names(key), note: tr('Made {0} works', n) };
      }),
    ];
  }

  makeThread(key) {
    const events = this.events.filter(e => e.threads.some(t => t.key === key));
    return events.length ? { key, events } : null;
  }

  makeMaker(key) {
    const works = this.works.filter(w => w.makers.includes(key));
    return works.length ? { key, works } : null;
  }

  /* ---- actions ---- */

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.plugin.settings.mode = mode;
    this.plugin.saveData(this.plugin.settings);
    if (mode === 'walk' && this.selected && this.trail[this.trail.length - 1] !== this.selected.name) this.trail = [];
    this.stopFlight();
    this.render();
    if (mode === 'map' && this.selected) this.flyTo(this.selected);
  }

  selectWork(w) {
    this.work = w;
    if (w) this.seenWorks.add(w.name);
    if (this.mode !== 'works') { this.setMode('works'); return; }
    this.renderWorkCard();
    this.drawWorks();
    if (w) this.live.setText(`${this.call(w.name)}. ${sayRelease(w.released)}`);
  }

  startMaker(key) {
    this.maker = this.makeMaker(key);
    if (key && !this.maker) { // for example a character in a voice credit
      const file = this.noteOf(key);
      if (file) this.openNote(file.path);
      return;
    }
    if (this.mode !== 'works') { this.setMode('works'); return; }
    this.renderThread();
    this.drawWorks();
  }

  select(e, fly = true) {
    if (this.mode === 'works') this.setMode('map');
    this.selected = e;
    if (e) this.seen.add(e.name);
    if (this.mode === 'walk') {
      this.renderWalk();
    } else {
      this.renderCard();
      this.measure();
      this.landed = !fly;
      this.drawMap();
      if (e && fly) this.flyTo(e);
    }
    if (e) this.live.setText(`${this.call(e.name)}. ${e.when}`);
  }

  startThread(key) {
    this.thread = this.makeThread(key);
    if (!this.thread) return;
    if (this.mode !== 'map') {
      this.setMode('map');
    } else {
      this.renderThread();
      this.renderCard();
    }
    this.measure();
    const at = this.thread.events;
    this.reveal = 'thread';
    this.showRange(at[0].x, at[at.length - 1].x);
  }

  clearThread() {
    if (this.mode === 'works') { this.startMaker(null); return; }
    this.thread = null;
    this.renderThread();
    this.measure();
    if (this.mode === 'map') this.drawMap();
  }

  step(by) {
    if (this.mode === 'works') {
      const works = this.maker ? this.maker.works : this.works;
      const i = works.indexOf(this.work);
      this.selectWork(works[i < 0 ? (by > 0 ? 0 : works.length - 1) : clamp(i + by, 0, works.length - 1)]);
      return;
    }
    const list = this.thread ? this.thread.events : this.events;
    if (!list.length) return;
    let i = this.selected ? list.indexOf(this.selected) : -1;
    if (i < 0 && this.selected) {
      // The selected event is not in this thread: go to the next one in time.
      const later = list.findIndex(e => e.index > this.selected.index);
      i = by > 0 ? (later < 0 ? list.length - 1 : later) : (later < 0 ? list.length - 1 : later - 1);
    } else {
      i = this.selected ? i + by : (by > 0 ? 0 : list.length - 1);
    }
    this.select(list[clamp(i, 0, list.length - 1)]);
  }

  surpriseMe() {
    if (this.mode === 'works') {
      const w = surprise(this.maker ? this.maker.works : this.works, this.seenWorks, this.work && this.work.name);
      if (w) this.selectWork(w);
      return;
    }
    const e = surprise(this.thread ? this.thread.events : this.events, this.seen, this.selected && this.selected.name);
    if (e) this.select(e);
  }

  openNote(path) { this.app.workspace.openLinkText(path, '', 'tab'); }

  /* ---- fixed parts ---- */

  build() {
    const root = this.contentEl;
    root.empty();
    root.addClass('lore-timeline');

    root.toggleClass('is-ru', lang === 'ru');
    const bar = this.barEl = root.createDiv('lt-bar');
    const label = bar.createEl('label', { text: tr('View') + ' ' });
    this.modeEl = label.createEl('select', { cls: 'dropdown' });
    this.modeEl.createEl('option', { text: tr('Lore map'), value: 'map' });
    this.modeEl.createEl('option', { text: tr('Walk the story'), value: 'walk' });
    this.modeEl.createEl('option', { text: tr('Games, series and books'), value: 'works' });
    this.modeEl.onchange = () => this.setMode(this.modeEl.value);
    this.buildSearch(bar);
    const lucky = bar.createDiv('lt-lucky');
    const dice = lucky.createEl('button', { cls: 'lt-main' });
    const egg = svg(dice, 'svg', { viewBox: '-10 -11 20 21', width: 18, height: 19, class: 'lt-surprise-egg', 'aria-hidden': 'true' });
    svg(egg, 'path', { d: ERA_SHAPES[2] });
    dice.createSpan({ text: tr('Surprise me') });
    dice.onclick = () => {
      if (!this.calm()) egg.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-18deg)' }, { transform: 'translateY(-7px) rotate(14deg)' }, { transform: 'scale(1.15,.8)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
      this.surpriseMe();
    };

    lucky.createEl('button', { text: tr('Fun fact') }).onclick = () => this.funFact();
    bar.createEl('button', { text: tr('Show me around') }).onclick = () => this.startTour();

    langButtons(bar, this.app, 'lt-langs');

    this.threadEl = root.createDiv('lt-thread');
    this.hintEl = root.createDiv('lt-hint');
    this.noticeEl = root.createDiv('lt-notice');
    this.bodyEl = root.createDiv('lt-body');
    this.factEl = root.createDiv({ cls: 'lt-fact', attr: { 'aria-live': 'polite' } });
    this.factEl.hide();
    this.tourEl = root.createDiv('lt-tour');
    this.tourEl.hide();
    root.addEventListener('keydown', ev => {
      if (ev.key !== 'Escape') return;
      if (this.tour) this.endTour();
      else this.factEl.hide();
    });
    this.live = root.createDiv({ cls: 'lt-live', attr: { 'aria-live': 'polite' } });

    this.observer = new ResizeObserver(() => {
      root.toggleClass('is-narrow', root.clientWidth < 700);
      if (this.tour) this.placeTour();
      if (this.mode === 'works') { this.drawWorks(); return; }
      if (this.mode !== 'map' || !this.mapEl) return;
      const w = this.width;
      const all = w && this.zoom <= this.fitZoom() * 1.001;
      this.measure();
      if (all) this.zoom = 0; // everything was in view: keep it so
      else if (w) this.tx += (this.width - w) / 2;
      this.drawMap();
    });
    this.observer.observe(this.bodyEl);
  }

  calm() { return this.contentEl.win.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /** One short explanation for each view, until the reader closes it. */
  renderHint() {
    const el = this.hintEl;
    const { settings } = this.plugin;
    el.empty();
    const show = !this.tour && !settings.known.includes(this.mode);
    el.toggle(show);
    if (!show) return;
    el.createSpan({ text: tr(HINTS[this.mode]) + (lang === 'en' ? '' : ' ' + tr('The notes themselves are in English.')) });
    el.createEl('button', { text: tr('Show me around'), cls: 'lt-main' }).onclick = () => this.startTour();
    el.createEl('button', { text: tr('Got it') }).onclick = () => {
      settings.known = [...settings.known, this.mode];
      this.plugin.saveData(settings);
      this.renderHint();
    };
  }

  buildSearch(bar) {
    const box = bar.createDiv('lt-search');
    const input = box.createEl('input', { type: 'search', placeholder: tr('Find a character, place, event, game or creator'), attr: { 'aria-label': tr('Search events, people, places, works and makers') } });
    const list = box.createDiv('lt-results');
    let hits = [];
    let at = 0;
    const close = () => { list.empty(); list.hide(); };
    const choose = hit => {
      input.value = '';
      close();
      if (hit.kind === 'thread') this.startThread(hit.title);
      else if (hit.kind === 'maker') this.startMaker(hit.title);
      else if (hit.kind === 'work') this.selectWork(this.works.find(w => w.name === hit.title) || null);
      else this.select(this.events.find(e => e.name === hit.title) || null);
    };
    const show = () => {
      list.empty();
      list.toggle(!!input.value.trim());
      if (!hits.length) list.createDiv({ cls: 'lt-none', text: tr('Nothing found') });
      hits.forEach((hit, i) => {
        const row = list.createDiv({ cls: 'lt-result' + (i === at ? ' is-on' : '') });
        row.createDiv({ text: this.call(hit.title) + (this.call(hit.title) !== hit.title ? ` (${hit.title})` : hit.other ? ` (${hit.other})` : '') });
        row.createEl('small', { text: hit.note });
        row.onmousedown = ev => { ev.preventDefault(); choose(hit); };
      });
    };
    input.oninput = () => { hits = search(this.index || [], input.value); at = 0; show(); };
    input.onblur = close;
    input.onkeydown = ev => {
      if (ev.key === 'Escape') { input.value = ''; close(); }
      else if (ev.key === 'Enter' && hits[at] && input.value.trim()) choose(hits[at]);
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (hits.length) at = (at + (ev.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
        show();
      }
    };
    close();
  }

  render() {
    this.modeEl.value = this.mode;
    this.noticeEl.empty();
    this.bodyEl.empty();
    this.mapEl = null;
    this.worksEl = null;
    if (this.left && this.mode !== 'works') this.noticeEl.setText(tr('{0} events have no usable sort_year and cannot be shown.', this.left));
    this.renderThread();
    this.renderHint();
    if (this.tour) this.contentEl.win.setTimeout(() => { if (this.tour) this.placeTour(); }, 0);
    if (this.mode === 'works') {
      this.bodyEl.removeClass('is-walk');
      this.renderWorks();
      return;
    }
    if (!this.events.length) {
      this.bodyEl.createDiv({ cls: 'lt-empty', text: tr('No event notes were found in the Events folder of this vault.') });
      return;
    }
    this.bodyEl.toggleClass('is-walk', this.mode === 'walk');
    if (this.mode === 'walk') this.renderWalk();
    else this.renderMap();
  }

  renderThread() {
    const el = this.threadEl;
    el.empty();
    const works = this.mode === 'works';
    const now = works ? this.maker : this.thread;
    el.toggle(!!now);
    if (!now) return;
    const key = now.key;
    const n = (works ? now.works : now.events).length;
    const { file, fm } = this.infoOf(key);
    const text = el.createDiv('lt-thread-text');
    text.createEl('strong', { text: this.call(key) });
    text.createSpan({ cls: 'lt-soft', text: (lang === 'en' ? ' ' : '') + (works ? tr('worked on {0} works', n) : tr('in {0} events', n)) });
    if (fm.summary) this.rich(text.createDiv('lt-soft'), fm.summary);
    const button = (label, run) => { el.createEl('button', { text: label }).onclick = run; };
    button(tr('Previous'), () => this.step(-1));
    button(tr('Next'), () => this.step(1));
    if (file) button(tr('Open note'), () => this.openNote(file.path));
    button(tr('Clear'), () => this.clearThread());
  }

  /** Writes text with working links. With `follow`, names start a thread (or show a maker's works) instead of opening their note. */
  rich(el, text, follow, from = '') {
    const all = tokens(said(asText(text)));
    // A bare list of names is shown in the reader's language; inside an English sentence they stay as written.
    const bare = all.every(t => t.t === 'note' || t.t === 'text' && /^[\s,;.·]*$/.test(t.text));
    for (const t of all) {
      if (t.t === 'text') el.appendText(t.text);
      else if (t.t === 'web') el.createEl('a', { text: t.text, href: t.to, cls: 'external-link', attr: { target: '_blank', rel: 'noopener' } });
      else {
        const file = this.app.metadataCache.getFirstLinkpathDest(t.to, from);
        const key = file ? file.basename : t.to;
        const words = bare && t.text === t.to ? this.call(key) : t.text;
        if (follow) el.createEl('button', { cls: 'lt-name', text: words, attr: { title: tr('Follow {0}', this.call(key)) } }).onclick = () => follow === 'maker' ? this.startMaker(key) : this.startThread(key);
        else if (file) el.createEl('button', { cls: 'lt-name', text: words, attr: { title: tr('Open {0}', this.call(key)) } }).onclick = () => this.openNote(file.path);
        else el.appendText(t.text);
      }
    }
  }

  fillCard(el, e) {
    el.createEl('h2', { text: this.call(e.name) });
    const meta = el.createDiv('lt-meta');
    meta.createSpan({ cls: 'lt-when', text: said(e.when) || tr('No date given') });
    if (e.status) meta.createSpan({ cls: `lt-status is-${e.status}`, text: STATUS[e.status] ? tr(STATUS[e.status]) : e.status });
    el.createDiv({ cls: 'lt-soft', text: (CERTAINTY[e.precision] ? tr(CERTAINTY[e.precision]) : e.precision) + '.' });
    if (e.summary) this.rich(el.createEl('p', { cls: 'lt-summary' }), e.summary, false, e.path);

    const fact = this.factList(el, e.path);
    fact(tr('Who'), e.who, true);
    fact(tr('Where'), e.where, true);
    fact(tr('Why'), e.why, false);
    fact(tr('Era'), WORDS[e.era] ? tr(e.era) : e.era, false);
    fact(tr('Source'), e.source, false);

    if (e.conflicts.length) {
      const box = el.createDiv('lt-box is-conflict');
      box.createEl('h3', { text: tr('Sources disagree') });
      for (const c of e.conflicts) {
        const row = box.createDiv();
        row.createEl('button', { cls: 'lt-name', text: c.name }).onclick = () => this.openNote(c.path);
        if (c.explained) row.appendText(' ' + tr('(explained)'));
        if (c.summary) this.rich(row.createDiv('lt-soft'), c.summary, false, c.path);
      }
    }
    this.cardEnd(el, e);
  }

  factList(el, from) {
    const facts = el.createEl('dl');
    return (name, text, follow) => {
      if (!text) return;
      facts.createEl('dt', { text: name });
      this.rich(facts.createEl('dd'), text, follow, from);
    };
  }

  cardEnd(el, item) {
    if (item.unknown.length) {
      const box = el.createDiv('lt-box');
      box.createEl('h3', { text: tr('Still unknown') });
      const ul = box.createEl('ul');
      for (const line of item.unknown) this.rich(ul.createEl('li'), line, false, item.path);
    }
    el.createEl('button', { cls: 'lt-main lt-open', text: tr('Open note') }).onclick = () => this.openNote(item.path);
  }

  /* ---- Lore map ---- */

  renderMap() {
    this.mapEl = this.bodyEl.createDiv({ cls: 'lt-map', attr: { tabindex: '0', role: 'group', 'aria-labelledby': 'lt-map-help' } });
    // Not an aria-label: Obsidian would show it as a tooltip all the time.
    this.mapEl.createDiv({ cls: 'lt-live', text: tr('Lore map. Left and right arrows go from event to event, Enter opens the note.'), attr: { id: 'lt-map-help' } });
    this.cardEl = this.bodyEl.createDiv('lt-card lt-side');
    this.svgEl = svg(this.mapEl, 'svg');
    this.tipEl = this.mapEl.createDiv('lt-tip');
    this.tipEl.hide();

    const tools = this.mapEl.createDiv('lt-tools');
    const tool = (icon, label, run) => {
      const b = tools.createEl('button', { attr: { 'aria-label': label } });
      setIcon(b, icon);
      b.onclick = run;
    };
    tool('plus', tr('Zoom in'), () => this.zoomAt(this.width / 2, 1.6));
    tool('minus', tr('Zoom out'), () => this.zoomAt(this.width / 2, 1 / 1.6));
    tool('maximize', tr('Show all'), () => this.showAll());

    this.dialEl = this.mapEl.createDiv('lt-dial');
    const dial = svg(this.dialEl, 'svg', { viewBox: '-20 -20 40 40', width: 38, height: 38, 'aria-hidden': 'true' });
    svg(dial, 'circle', { r: 17, class: 'lt-dial-face' });
    for (let i = 0; i < 12; i++) svg(dial, 'path', { d: `M0 -14V${i % 3 ? -12.5 : -10.5}`, transform: `rotate(${i * 30})`, class: 'lt-dial-tick' });
    this.handEl = svg(dial, 'g');
    svg(this.handEl, 'path', { d: 'M0 4L-2.6 0L0 -12.5L2.6 0Z', class: 'lt-dial-hand' });
    this.dialText = this.dialEl.createDiv();

    const legend = this.mapEl.createEl('details', { cls: 'lt-legend' });
    legend.createEl('summary', { text: tr('What the marks mean') });
    const mark = (e, text) => {
      const row = legend.createDiv();
      drawDot(svg(row, 'svg', { viewBox: '-13 -13 28 26', width: 28, height: 26 }), e, 0, 0);
      row.appendText(text);
    };
    mark({ band: 2, precision: 'exact' }, tr('A source gives the year'));
    mark({ band: 2, precision: 'approx' }, tr('Rough date from a source'));
    mark({ band: 2, precision: 'placed' }, tr('No source gives a year; its place is our best guess'));
    mark({ band: 2, precision: 'exact', conflicts: [1] }, tr('Sources disagree on something'));
    legend.createDiv({ cls: 'lt-soft', text: tr('A dot with a number holds several events: click it to zoom in. Its title is the event with the most connections. Distances are not to scale. The dial only shows how far along the map you are. The era names are this vault\'s own labels, and the small shapes beside them are only decoration.') });

    this.bindMap();
    this.renderCard();
    this.measure();
    this.drawMap();
  }

  renderCard() {
    this.cardEl.empty();
    this.cardEl.scrollTop = 0;
    this.cardEl.toggle(!!this.selected);
    if (!this.selected) return;
    this.closeButton(() => { this.select(null); this.mapEl.focus(); });
    this.fillCard(this.cardEl, this.selected);
  }

  closeButton(run) {
    const close = this.cardEl.createEl('button', { cls: 'lt-close clickable-icon', attr: { 'aria-label': tr('Close') } });
    setIcon(close, 'x');
    close.onclick = run;
  }

  measure() {
    if (!this.mapEl) return;
    this.width = this.mapEl.clientWidth;
    this.height = this.mapEl.clientHeight;
  }

  /** Free space beside a shown range. Titles run to the right, so the right side gets more. */
  get padLeft() { return 45; }
  get padRight() { return Math.min(190, this.width * 0.3); }

  fitZoom() {
    const end = this.events[this.events.length - 1].x || 1;
    return Math.min(MAX_ZOOM, Math.max(0.01, (this.width - this.padLeft - this.padRight) / end));
  }

  keepInside() {
    const end = this.events[this.events.length - 1].x;
    this.zoom = clamp(this.zoom, this.fitZoom(), MAX_ZOOM);
    this.tx = clamp(this.tx, this.width / 2 - end * this.zoom, this.width / 2);
  }

  showAll() { this.showRange(0, this.events[this.events.length - 1].x); }

  showRange(a, b) {
    if (!this.width) return;
    const zoom = clamp((this.width - this.padLeft - this.padRight) / Math.max(1, b - a), this.fitZoom(), Math.min(MAX_ZOOM, 4));
    this.fly(zoom, this.width / 2 + (this.padLeft - this.padRight) / 2 - (a + b) / 2 * zoom);
  }

  flyTo(e) {
    if (!this.width) return;
    this.landed = true;
    const zoom = Math.max(this.zoom, 2.4);
    this.fly(zoom, this.width / 2 - e.x * zoom);
  }

  stopFlight() {
    if (this.flight) this.contentEl.win.cancelAnimationFrame(this.flight);
    this.flight = 0;
  }

  /** Moves the map. The middle of the screen travels evenly, so the eye can follow. */
  fly(zoom, tx) {
    this.stopFlight();
    const win = this.contentEl.win;
    if (!this.zoom || this.calm()) {
      this.zoom = zoom; this.tx = tx;
      this.drawMap();
      return;
    }
    const from = { z: this.zoom, mid: (this.width / 2 - this.tx) / this.zoom };
    const to = { z: zoom, mid: (this.width / 2 - tx) / zoom };
    const start = win.performance.now();
    const frame = now => {
      const t = clamp((now - start) / 480, 0, 1);
      const k = 1 - Math.pow(1 - t, 3);
      this.zoom = from.z * Math.pow(to.z / from.z, k);
      this.tx = this.width / 2 - (from.mid + (to.mid - from.mid) * k) * this.zoom;
      this.flight = t < 1 ? win.requestAnimationFrame(frame) : 0;
      this.drawMap(t < 1);
    };
    this.flight = win.requestAnimationFrame(frame);
  }

  zoomAt(px, factor) {
    this.stopFlight();
    const zoom = clamp(this.zoom * factor, this.fitZoom(), MAX_ZOOM);
    this.tx = px - (px - this.tx) * (zoom / this.zoom);
    this.zoom = zoom;
    this.drawMap();
  }

  textWidth(text) {
    if (!this.pen) {
      this.pen = this.contentEl.doc.createElement('canvas').getContext('2d');
      this.pen.font = `12px ${this.contentEl.win.getComputedStyle(this.contentEl).fontFamily}`;
      this.widths = new Map();
    }
    if (!this.widths.has(text)) this.widths.set(text, this.pen.measureText(text).width);
    return this.widths.get(text);
  }

  /** `flying` is true for the pictures on the way to a new place. */
  drawMap(flying = false) {
    if (!this.mapEl || !this.width || !this.height || !this.events.length) return;
    if (!this.zoom) { this.zoom = this.fitZoom(); this.tx = this.padLeft; }
    this.keepInside();
    const reveal = flying ? '' : this.reveal;
    const landed = !flying && this.landed;
    if (!flying) { this.reveal = ''; this.landed = false; }
    const { width: W, height: H, zoom, thread } = this;
    const axis = Math.round(H * (thread ? 0.5 : 0.3));
    const root = this.svgEl;
    root.replaceChildren();
    root.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.hits = [];

    this.bandEls = this.bands.map(b => ({ b,
      rect: svg(root, 'rect', { y: 0, height: H, class: `lt-area lt-band-${b.band}` }),
      shape: svg(root, 'path', { d: ERA_SHAPES[b.band], class: `lt-era-shape lt-band-${b.band}` }),
      name: svg(root, 'text', { y: 26, class: 'lt-era' }, WORDS[b.name] ? tr(b.name) : b.name),
      size: 0,
    }));
    const g = this.moveEl = svg(root, 'g');

    // The line of time, with a wave where many years pass
    const end = this.events[this.events.length - 1].x * zoom;
    let d = `M0 ${axis}`;
    for (const gap of this.gaps) {
      const a = gap.from * zoom, b = gap.to * zoom;
      const n = Math.floor((b - a - 28) / 12);
      if (n < 2) continue;
      const s = (a + b) / 2 - n * 6;
      d += `H${s}`;
      for (let i = 0; i < n; i++) d += `q3 ${i % 2 ? 9 : -9} 6 0t6 0`;
      if (b - a > this.textWidth(gap.text) + 30) svg(g, 'text', { x: (a + b) / 2, y: axis - 16, class: 'lt-gap' }, gap.text);
    }
    svg(g, 'path', { d: `${d}H${end}`, class: 'lt-axis' });

    // Dots appear along the line: all of them when the map opens, the lit ones when a name is followed.
    const wake = (egg, x, extra) => {
      if (reveal !== 'open' && !(reveal === 'thread' && extra === 'is-lit')) return;
      egg.classList.add('is-new');
      egg.style.animationDelay = `${Math.round(clamp((x + this.tx) / W, 0, 1) * 700)}ms`;
    };
    const dot = (e, x, y, extra) => {
      const el = drawDot(g, e, x, y);
      if (extra) el.classList.add(extra);
      if (e === this.selected) { el.classList.add('is-selected'); svg(el, 'circle', { r: 14, class: 'lt-ring' }); }
      const egg = el.querySelector('.lt-pop');
      wake(egg, x, extra);
      if (landed && e === this.selected) egg.classList.add('is-hop');
      el.dataset.hit = this.hits.push({ events: [e], x, y }) - 1;
    };
    const place = (list, y, cap, extra) => {
      const titled = [];
      for (const c of clusters(list, zoom)) {
        if (c.events.length > cap) {
          const el = svg(g, 'g', { class: `lt-dot lt-many lt-band-${c.events[0].band} ${extra || ''}`, transform: `translate(${c.x} ${y})` });
          const egg = svg(el, 'g', { class: 'lt-pop' });
          svg(egg, 'circle', { r: 11, class: 'lt-shape' });
          svg(egg, 'text', { y: 4 }, c.events.length);
          if (c.events.includes(this.selected)) svg(el, 'circle', { r: 17, class: 'lt-ring' });
          wake(egg, c.x, extra);
          el.dataset.hit = this.hits.push({ events: c.events, x: c.x, y }) - 1;
        } else {
          c.events.forEach((e, i) => dot(e, c.x, y - i * 21, extra));
        }
        const e = c.events.includes(this.selected) ? this.selected : headline(c.events, this.weight);
        titled.push({ e, x: c.x, more: c.events.length - 1 });
      }
      return titled;
    };

    let named;
    let from = axis;
    if (thread) {
      const lit = new Set(thread.events);
      from = axis - 62;
      place(this.events.filter(e => !lit.has(e)), axis, 1, 'is-dim');
      const line = svg(g, 'path', { class: 'lt-line' + (reveal === 'thread' ? ' is-new' : ''), pathLength: 1,
        d: 'M' + clusters(thread.events, zoom).map(c => `${c.x} ${from}`).join('L') });
      if (thread.events.length < 2 || flying && this.reveal) line.remove();
      named = place(thread.events, from, Math.max(1, Math.min(MAX_STACK, Math.floor((from - 40) / 21))), 'is-lit');
    } else {
      named = place(this.events, axis, Math.max(1, Math.min(MAX_STACK, Math.floor((axis - 40) / 21))));
    }

    // Titles under the line, where there is room
    const first = axis + 34;
    const rows = Math.max(0, Math.floor((H - 84 - first) / 20) + 1);
    const items = named.map(n => ({ ...n, text: this.call(n.e.name) + (n.more ? ` +${n.more}` : '') })).map(n => ({ ...n, w: this.textWidth(n.text) + 14 }));
    const under = svg(root, 'g');
    g.insertBefore(under, g.firstChild);
    compactRows(items, rows).forEach((r, i) => {
      if (r < 0) return;
      const { e, x, text: words } = items[i];
      const y = first + r * 20;
      svg(under, 'path', { d: `M${x} ${from + 8}V${y + 4}`, class: 'lt-leader' });
      const text = svg(g, 'text', { x: x + 4, y, class: 'lt-title' + (e === this.selected ? ' is-selected' : '') }, words);
      text.dataset.hit = this.hits.push({ events: [e], x, y: from, title: true }) - 1;
    });
    this.moveMap();
  }

  /** Dragging only shifts the finished drawing. */
  moveMap() {
    this.keepInside();
    const { tx, zoom, width: W } = this;
    this.moveEl.setAttribute('transform', `translate(${tx} 0)`);
    for (const it of this.bandEls) {
      const a = clamp(it.b.from * zoom + tx, 0, W), b = clamp(it.b.to * zoom + tx, 0, W);
      it.rect.setAttribute('x', a);
      it.rect.setAttribute('width', b - a);
      if (!it.size) it.size = it.name.getComputedTextLength() + 46;
      const seen = b - a > it.size ? 'visible' : 'hidden';
      it.shape.setAttribute('transform', `translate(${a + 20} 21)`);
      it.shape.setAttribute('visibility', seen);
      it.name.setAttribute('x', a + 34);
      it.name.setAttribute('visibility', seen);
    }
    this.tipEl.hide();
    this.turnDial();
  }

  /** The Xelor dial: its hand goes once around from the first event to the last. */
  turnDial() {
    this.dialEl.toggle(this.width >= 620);
    const mid = (this.width / 2 - this.tx) / this.zoom;
    const near = this.events.reduce((a, e) => Math.abs(e.x - mid) < Math.abs(a.x - mid) ? e : a);
    const end = this.events[this.events.length - 1].x || 1;
    this.handEl.setAttribute('transform', `rotate(${clamp(mid / end, 0, 1) * 360})`);
    this.dialText.setText(near.precision === 'placed' ? tr('Year unknown') : tr('Around year {0}', String(Math.trunc(near.year))));
  }

  hitOf(ev) {
    const el = ev.target.closest && ev.target.closest('[data-hit]');
    return el ? this.hits[Number(el.dataset.hit)] : null;
  }

  bindMap() {
    const el = this.svgEl;
    const down = new Map();
    let moved = false;
    let hit = null;
    let pinch = 0;
    const at = ev => { const r = el.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };

    el.addEventListener('pointerdown', ev => {
      if (ev.button) return;
      this.stopFlight();
      if (!down.size) { moved = false; hit = this.hitOf(ev); }
      down.set(ev.pointerId, at(ev));
      pinch = 0;
    });
    el.addEventListener('pointermove', ev => {
      const p = at(ev);
      const old = down.get(ev.pointerId);
      if (!old) { this.showTip(this.hitOf(ev)); return; }
      if (down.size > 1) {
        down.set(ev.pointerId, p);
        const [a, b] = [...down.values()];
        const far = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoomAt((a.x + b.x) / 2, far / pinch);
        pinch = far;
        moved = true;
        return;
      }
      if (!moved && Math.hypot(p.x - old.x, p.y - old.y) < 5) return;
      if (!moved) { moved = true; el.setPointerCapture(ev.pointerId); el.classList.add('is-dragged'); }
      this.tx += p.x - old.x;
      down.set(ev.pointerId, p);
      this.moveMap();
    });
    const up = ev => {
      if (!down.delete(ev.pointerId)) return;
      pinch = 0;
      if (down.size) return;
      el.classList.remove('is-dragged');
      if (moved || !hit || ev.type === 'pointercancel') return;
      if (hit.events.length === 1) this.select(hit.events[0], !!hit.title);
      else {
        const a = hit.events[0].x, b = hit.events[hit.events.length - 1].x;
        const zoom = clamp(this.width * 0.7 / Math.max(1, b - a), Math.min(this.zoom * 2, MAX_ZOOM), Math.min(MAX_ZOOM, 5));
        this.fly(zoom, this.width / 2 - (a + b) / 2 * zoom);
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => this.tipEl.hide());
    el.addEventListener('wheel', ev => {
      ev.preventDefault();
      const unit = ev.deltaMode === 1 ? 32 : 1;
      if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
        this.stopFlight();
        this.tx -= (ev.deltaX || ev.deltaY) * unit;
        this.moveMap();
      } else this.zoomAt(at(ev).x, Math.exp(-clamp(ev.deltaY * unit, -240, 240) * (ev.ctrlKey ? 0.01 : 0.0022)));
    }, { passive: false });
    // On phones, a swipe on the map must not open Obsidian's side panels.
    for (const type of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(type, ev => ev.stopPropagation(), { passive: true });

    this.mapEl.addEventListener('keydown', ev => {
      if (ev.target !== this.mapEl) return;
      if (ev.key === 'ArrowRight') this.step(1);
      else if (ev.key === 'ArrowLeft') this.step(-1);
      else if (ev.key === '+' || ev.key === '=') this.zoomAt(this.width / 2, 1.6);
      else if (ev.key === '-') this.zoomAt(this.width / 2, 1 / 1.6);
      else if (ev.key === 'Escape') this.select(null);
      else if (ev.key === 'Enter' && this.selected) this.openNote(this.selected.path);
      else return;
      ev.preventDefault();
    });
  }

  showTip(hit) {
    const tip = this.tipEl;
    if (hit === this.tipHit && tip.isShown()) return;
    this.tipHit = hit;
    tip.toggle(!!hit);
    if (!hit) return;
    tip.empty();
    if (hit.events.length === 1) {
      tip.createEl('strong', { text: this.call(hit.events[0].name) });
      tip.createDiv({ text: said(hit.events[0].when) });
      tip.createDiv({ text: hit.events[0].summary });
    } else {
      tip.createEl('strong', { text: tr('{0} events', hit.events.length) });
      hit.events.slice(0, 4).forEach(e => tip.createDiv({ text: this.call(e.name) }));
      if (hit.events.length > 4) tip.createDiv({ text: tr('and {0} more', hit.events.length - 4) });
    }
    tip.style.left = `${clamp(hit.x + this.tx - tip.offsetWidth / 2, 8, Math.max(8, this.width - tip.offsetWidth - 8))}px`;
    const above = hit.y - tip.offsetHeight - 20;
    tip.style.top = `${above > 4 ? above : hit.y + 20}px`;
  }

  /* ---- Walk the story ---- */

  renderWalk() {
    if (!this.selected) this.selected = surprise(this.thread ? this.thread.events : this.events, this.seen, null);
    const e = this.selected;
    if (!e) return;
    const old = this.trail.indexOf(e.name);
    if (old >= 0) this.trail.length = old + 1; else this.trail.push(e.name);
    this.visited.add(e.name);

    const root = this.bodyEl;
    root.empty();
    root.scrollTop = 0;
    const trail = root.createDiv('lt-trail');
    trail.createSpan({ cls: 'lt-soft', text: tr('Your walk:') });
    this.trail.forEach((name, i) => {
      if (i) trail.createSpan({ cls: 'lt-soft', text: '\u203a' });
      if (name === e.name) trail.createEl('strong', { text: this.call(name) });
      else trail.createEl('button', { cls: 'lt-name', text: this.call(name) }).onclick = () => this.select(this.events.find(q => q.name === name));
    });
    trail.scrollLeft = trail.scrollWidth;

    const paths = walkPaths(e, this.events, this.visited);
    const walk = root.createDiv('lt-walk');
    const column = (cls, title, list, reason) => {
      if (!list.length) return;
      const col = walk.createDiv(`lt-paths ${cls}`);
      col.createEl('h3', { text: title });
      const items = col.createDiv('lt-path-list');
      for (const p of list) {
        const b = items.createEl('button', { cls: `lt-path lt-band-${p.event.band}` });
        b.createEl('small', { text: reason(p) });
        b.createEl('strong', { text: this.call(p.event.name) });
        b.createSpan({ text: p.event.summary });
        b.createEl('small', { text: said(p.event.when) });
        b.onclick = () => { this.cameFrom = cls; this.select(p.event); this.bodyEl.querySelector('.lt-step').focus(); };
      }
    };
    column('is-before', tr('Before'), paths.before, p => p.stated ? tr('Leads here') : tr('Previous in time'));
    const card = walk.createDiv({ cls: `lt-card lt-step ${this.cameFrom ? 'from-' + this.cameFrom : ''}`, attr: { tabindex: '-1' } });
    this.cameFrom = '';
    this.fillCard(card, e);
    column('is-after', tr('After'), paths.after, p => p.stated ? tr('What follows') : tr('Next in time'));
    column('is-also', tr('Other paths'), paths.also, p => p.kind === 'who' ? tr('Also with {0}', this.call(p.key)) : tr('Also in {0}', this.call(p.key)));
  }
}

/* ---- Games, series and books: real dates, never mixed with the years of the lore ---- */

Object.assign(TimelineView.prototype, {
  renderWorks() {
    if (!this.works.length) {
      this.bodyEl.createDiv({ cls: 'lt-empty', text: tr('No notes about games, series or books were found in the Sources folder of this vault.') });
      return;
    }
    this.worksEl = this.bodyEl.createDiv('lt-works');
    this.cardEl = this.bodyEl.createDiv('lt-card lt-side');
    this.renderWorkCard();
    this.drawWorks(true);
  },

  drawWorks(jump) {
    const root = this.worksEl;
    if (!root || !root.clientWidth) return;
    const { scrollTop, scrollLeft } = root;
    const focused = root.contains(root.doc.activeElement) && root.doc.activeElement.dataset.work;
    root.empty();

    const dated = this.works.filter(w => w.start);
    const first = Math.floor(Math.min(...dated.map(w => w.start.from)));
    const last = Math.ceil(Math.max(...dated.map(w => Math.max(w.start.to, w.end ? w.end.to : 0))));
    const width = Math.max(1000, root.clientWidth - 14);
    const xOf = y => 16 + (y - first) * (width - 206) / Math.max(1, last - first);
    const lit = this.maker && new Set(this.maker.works);
    const button = (parent, w, cls) => {
      const b = parent.createEl('button', { cls: `lt-work ${cls} lt-lane-${w.lane}`, attr: { 'data-work': w.name, title: `${this.call(w.name)}: ${sayMedium(w)}, ${sayRelease(w.released)}` } });
      if (lit && !lit.has(w)) b.addClass('is-dim');
      if (w === this.work) b.addClass('is-selected');
      b.onclick = () => this.selectWork(w);
      return b;
    };

    if (dated.length) {
      const plot = root.createDiv('lt-plot' + (jump ? ' is-new' : ''));
      plot.style.width = `${width}px`;
      const years = plot.createDiv('lt-years');
      const each = xOf(first + 1) - xOf(first) < 34 ? 2 : 1;
      for (let y = first; y <= last; y += each) {
        const mark = years.createSpan({ text: String(y) });
        mark.style.left = `${xOf(y)}px`;
        plot.createDiv('lt-year-line').style.left = `${xOf(y)}px`;
      }
      const { placed, rows } = packWorks(dated, xOf, name => this.textWidth(this.call(name)) * 1.1);
      LANES.forEach(([title], i) => {
        if (!rows[i]) return;
        const lane = plot.createDiv(`lt-lane lt-lane-${i}`);
        lane.createEl('h3', { text: tr(title) });
        const area = lane.createDiv('lt-lane-area');
        area.style.height = `${rows[i] * 27}px`;
        for (const p of placed.filter(q => q.work.lane === i)) {
          const b = button(area, p.work, 'is-placed');
          b.style.left = `${p.x}px`;
          b.style.top = `${p.row * 27}px`;
          b.createSpan({ cls: 'lt-span' + (p.work.start.rough ? ' is-rough' : '') }).style.width = `${p.width}px`;
          b.createSpan({ text: this.call(p.work.name) });
        }
      });
      plot.createDiv({ cls: 'lt-soft lt-note', text: tr('A bar runs from the first to the last known release. A dashed bar means that only the year is known.') });
    }

    const undated = this.works.filter(w => !w.start);
    if (undated.length) {
      const box = root.createDiv('lt-undated');
      box.createEl('h3', { text: tr('No release date in the vault') });
      const list = box.createDiv('lt-chips');
      for (const w of undated) button(list, w, 'is-chip').setText(this.call(w.name));
    }

    root.scrollTop = scrollTop;
    root.scrollLeft = scrollLeft;
    const at = name => [...root.querySelectorAll('.lt-work')].find(b => b.dataset.work === name);
    if (focused && at(focused)) at(focused).focus({ preventScroll: true });
    const show = this.work && at(this.work.name) || jump && this.maker && at(this.maker.works[0].name);
    if (show) show.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  },

  renderWorkCard() {
    const el = this.cardEl;
    const w = this.work;
    el.empty();
    el.scrollTop = 0;
    el.toggle(!!w);
    if (!w) return;
    this.closeButton(() => this.selectWork(null));
    el.createEl('h2', { text: this.call(w.name) });
    const meta = el.createDiv('lt-meta');
    meta.createSpan({ cls: 'lt-when', text: w.start ? sayRelease(w.released) : tr('Release: {0}', sayRelease(w.released || tr('Unknown'))) });
    if (w.status) meta.createSpan({ cls: `lt-status is-${w.status}`, text: STATUS[w.status] ? tr(STATUS[w.status]) : w.status });
    if (w.summary) this.rich(el.createEl('p', { cls: 'lt-summary' }), w.summary, false, w.path);
    const fact = this.factList(el, w.path);
    fact(tr('Kind'), KIND[w.medium] ? tr(KIND[w.medium]) : sayMedium(w).charAt(0).toUpperCase() + sayMedium(w).slice(1));
    fact(tr('Made by'), w.madeBy, 'maker');
    fact(tr('Set in'), w.inWorld);
    fact(tr('Canon'), CANON[w.canon] ? tr(CANON[w.canon]) : w.canon);
    if (w.site) fact(tr('Site'), `[${tr('Official page')}](${w.site})`);
    if (w.credits.length) {
      const box = el.createDiv('lt-box');
      box.createEl('h3', { text: tr('Who did what') });
      for (const c of w.credits) {
        const row = box.createDiv('lt-credit');
        this.rich(row.createEl('strong'), c.who, 'maker', w.path);
        if (c.did) this.rich(row.createDiv('lt-soft'), c.did, false, w.path);
      }
    }
    if (w.story && !FILLER.test(w.story)) {
      el.createEl('h3', { cls: 'lt-story', text: tr('Story in short') });
      for (const part of w.story.split(/\n+/)) this.rich(el.createEl('p'), part.replace(/^[-*] /, ''), false, w.path);
    }
    this.cardEnd(el, w);
  },
});

/* ---- Fun fact: one row of a Facts table, with its source ---- */

Object.assign(TimelineView.prototype, {
  async funFact() {
    const { vault, metadataCache: mc } = this.app;
    const files = vault.getMarkdownFiles().filter(f => /^(Characters|Events|Groups|Objects|Peoples|Phenomena|Places)\//.test(f.path));
    let pick = null;
    for (let i = 0; i < 60 && !pick && files.length; i++) {
      const file = files[Math.floor(Math.random() * files.length)];
      const fresh = readFacts(await vault.cachedRead(file)).filter(f => !this.seenFacts.has(file.path + f.what));
      if (fresh.length) pick = { file, fact: fresh[Math.floor(Math.random() * fresh.length)] };
    }
    const el = this.factEl;
    el.empty();
    el.show();
    const close = el.createEl('button', { cls: 'lt-close clickable-icon', attr: { 'aria-label': tr('Close') } });
    setIcon(close, 'x');
    close.onclick = () => el.hide();
    if (!pick) {
      this.seenFacts.clear();
      el.createEl('p', { text: tr('No new fact was found this time. Try once more.') });
      return;
    }
    const { file, fact } = pick;
    this.seenFacts.add(file.path + fact.what);
    const name = file.basename;
    el.createDiv({ cls: 'lt-soft', text: tr('Did you know? About') });
    el.createEl('h2', { text: this.call(name) });
    this.rich(el.createEl('p', { cls: 'lt-summary' }), fact.what, false, file.path);
    const row = this.factList(el, file.path);
    row(tr('Why'), fact.why);
    row(tr('When'), fact.when);
    row(tr('Source'), fact.source);
    el.createDiv({ cls: `lt-status is-${fact.status}`, text: tr(STATUS[fact.status]) });
    const open = ((mc.getFileCache(file) || {}).links || []).some(l => {
      const to = mc.getFirstLinkpathDest(l.link.split('#')[0], file.path);
      return to && to.path.startsWith('Conflicts/') && asText(((mc.getFileCache(to) || {}).frontmatter || {}).ruling) !== 'explained';
    });
    if (open) el.createDiv({ cls: 'lt-soft', text: tr('Sources disagree on something in this note, so open it for the whole story.') });

    const buttons = el.createDiv('lt-buttons');
    const button = (text, run, cls = '') => { buttons.createEl('button', { text, cls }).onclick = run; };
    button(tr('Another one'), () => this.funFact(), 'lt-main');
    button(tr('Open note'), () => this.openNote(file.path));
    const event = this.events.find(e => e.name === name);
    if (event) button(tr('Show on the map'), () => { el.hide(); this.setMode('map'); this.select(event); });
    else if (this.makeThread(name)) button(tr('Follow through history'), () => { el.hide(); this.startThread(name); });
  },

  /* ---- Show me around: ten short steps ---- */

  startTour() {
    if (!this.events.length) return;
    this.factEl.hide();
    // An event with a well-connected person makes every step show something.
    const size = key => this.events.filter(e => e.threads.some(t => t.key === key)).length;
    const best = this.events.reduce((a, e) => this.weight(e) > this.weight(a) && e.threads.some(t => t.kind === 'who') ? e : a);
    const star = [...best.threads].sort((a, b) => (a.kind === 'where') - (b.kind === 'where') || size(b.key) - size(a.key))[0];
    const $ = sel => () => this.contentEl.querySelector(sel);
    const clean = () => { this.thread = null; this.selected = null; this.setMode('map'); this.render(); this.showAll(); };
    const picked = () => { this.thread = null; this.setMode('map'); this.render(); this.select(best); };
    const steps = [
      [clean, $('.lt-map'), tr('The whole story at once'), tr('This line is the history of the Krosmoz, from its creation on the left to the latest events on the right.')],
      [picked, $('.lt-dot.is-selected'), tr('Every dot is an event'), tr('This one is "{0}". A dot with a number holds several events: click it to look closer.', this.call(best.name))],
      [picked, $('.lt-side'), tr('Read what happened'), tr('Click a dot and its card opens: who, where, why, and which source says so.')],
      [() => { picked(); this.contentEl.querySelector('.lt-legend').open = true; }, $('.lt-legend'), tr('How sure is the date?'), tr('A full dot has a year from a source. A dashed one is our best guess. An exclamation mark means that sources disagree.')],
      star && [() => { picked(); this.startThread(star.key); }, $('.lt-thread'), tr('Follow a name'), tr('Click any name on a card and everything with it lights up. Here it is {0}. Previous and Next go through those events.', this.call(star.key))],
      [clean, $('.lt-tools'), tr('Move around'), tr('Drag to move, and scroll or pinch to zoom. The last button brings the whole story back.')],
      [() => { this.thread = null; this.selected = best; this.setMode('walk'); this.render(); }, $('.lt-walk'), tr('Walk the story'), tr('Prefer one event at a time? Choose this view, then pick a path: before, after, or something with the same people or place.')],
      [() => { this.maker = null; this.work = null; this.setMode('works'); this.render(); }, $('.lt-works'), tr('Games, series and books'), tr('This view shows when each work came out in the real world. Click one to see who made it.')],
      [null, $('.lt-search'), tr('Looking for something?'), tr('Type a character, place, game or creator. Names in other languages work too.')],
      [clean, $('.lt-lucky'), tr('Or let luck decide'), tr('Surprise me jumps to something new. Fun fact tells you one thing from the vault, with its source. That is all: enjoy exploring!')],
    ].filter(Boolean);
    this.tour = { steps, at: 0 };
    this.showStep();
  },

  showStep() {
    const { steps, at } = this.tour;
    const [prepare, , title, text] = steps[at];
    if (prepare) prepare();
    const el = this.tourEl;
    el.empty();
    el.show();
    this.spotEl = el.createDiv('lt-spot');
    this.bubbleEl = el.createDiv({ cls: 'lt-bubble', attr: { 'aria-live': 'polite' } });
    this.bubbleEl.createDiv({ cls: 'lt-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text });
    const buttons = this.bubbleEl.createDiv('lt-buttons');
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lt-main', text: last ? tr('Start exploring') : tr('Next') });
    next.onclick = () => last ? this.endTour() : go(1);
    if (at) buttons.createEl('button', { text: tr('Back') }).onclick = () => go(-1);
    if (!last) buttons.createEl('button', { text: tr('Skip') }).onclick = () => this.endTour();
    this.placeTour();
    next.focus({ preventScroll: true });
    // The map may still be flying to the place this step points at.
    this.contentEl.win.setTimeout(() => { if (this.tour) this.placeTour(); }, 560);
  },

  placeTour() {
    const root = this.contentEl.getBoundingClientRect();
    const target = this.tour.steps[this.tour.at][1]();
    const b = target && target.getBoundingClientRect();
    const pad = 6;
    // Keep the light inside the view, also when the target is larger.
    const x1 = b ? clamp(b.left - root.left - pad, 3, root.width - 3) : root.width / 2;
    const y1 = b ? clamp(b.top - root.top - pad, 3, root.height - 3) : root.height / 2;
    const x2 = b ? clamp(b.right - root.left + pad, 3, root.width - 3) : x1;
    const y2 = b ? clamp(b.bottom - root.top + pad, 3, root.height - 3) : y1;
    Object.assign(this.spotEl.style, { left: `${x1}px`, top: `${y1}px`, width: `${x2 - x1}px`, height: `${y2 - y1}px` });
    const w = this.bubbleEl.offsetWidth, h = this.bubbleEl.offsetHeight, gap = 14;
    let left = clamp((x1 + x2 - w) / 2, 8, Math.max(8, root.width - w - 8));
    let top;
    if (root.height - y2 > h + gap) top = y2 + gap;
    else if (y1 > h + gap) top = y1 - h - gap;
    else {
      if (x1 > w + gap) left = x1 - w - gap;
      else if (root.width - x2 > w + gap) left = x2 + gap;
      top = clamp((y1 + y2 - h) / 2, 8, Math.max(8, root.height - h - 40));
      if (left + w > x1 && left < x2) top = Math.max(8, root.height - h - 40); // no free side: stay low, inside
    }
    Object.assign(this.bubbleEl.style, { left: `${left}px`, top: `${top}px` });
  },

  endTour() {
    this.tour = null;
    this.tourEl.empty();
    this.tourEl.hide();
    const { settings } = this.plugin;
    settings.known = Object.keys(HINTS); // the tour has explained all of it
    this.plugin.saveData(settings);
    this.thread = this.maker = this.selected = this.work = null;
    this.trail = [];
    this.setMode('map');
    this.render();
    this.showAll();
    this.mapEl.focus({ preventScroll: true });
  },
});

class LoreTimeline extends Plugin {
  async onload() {
    readLang(this.app);
    this.settings = Object.assign({ mode: 'map', known: [] }, await this.loadData());
    if (!['walk', 'works'].includes(this.settings.mode)) this.settings.mode = 'map';
    this.registerView(VIEW, leaf => new TimelineView(leaf, this));
    this.registerEvent(this.app.workspace.on('lore-language', code => this.speak(code)));
    this.addRibbonIcon('milestone', tr('Open lore timeline'), () => this.open());
    this.addCommand({ id: 'open', name: tr('Open lore timeline'), callback: () => this.open() });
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
    workspace.revealLeaf(leaf);
  }
}

module.exports = LoreTimeline;
module.exports.logic = logic;
