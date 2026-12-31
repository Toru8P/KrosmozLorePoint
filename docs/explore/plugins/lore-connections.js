loreSite.plugin('lore-connections', (require, module) => {
'use strict';
/*
 * Lore Connections for the KrosmozLorePoint vault.
 *
 * Type a word and get a circle for every note with that word in its name. Pick one, and only that note and what is
 * connected to it are drawn. That is why it stays fast. Everything is read live from the notes. This plugin holds no lore,
 * and never goes online. The only thing it can write into a note is a mark (not canon, removed from game, alternative story), and only when you
 * choose it in a menu. The language and the settings you picked are saved on this device.
 *
 * Part 1: logic, without any screen. Part 2: the screen.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, Menu, Modal, debounce, setIcon } = obsidian;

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

/** The settings of the reader. Zones start switched off. Animations start on, unless the computer asks for less motion. */
function readSettings(app) {
  const saved = (app.loadLocalStorage && app.loadLocalStorage('lore-connections-settings')) || {};
  const calm = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { zones: saved.zones === true, by: SPLITS[saved.by] ? saved.by : 'type', animate: typeof saved.animate === 'boolean' ? saved.animate : !calm };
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
  'The way between two names': ['Le chemin entre deux noms', 'Путь между двумя именами'],
  'What do these two have to do with each other? Type two names and see the steps between them.': ['Qu\'est-ce qui relie ces deux-là ? Tapez deux noms et voyez les étapes entre eux.', 'Что связывает этих двоих? Введите два имени и посмотрите, через кого они связаны.'],
  'From': ['De', 'От кого'],
  'To': ['À', 'К кому'],
  'Show the way': ['Montrer le chemin', 'Показать путь'],
  'Two by chance': ['Deux au hasard', 'Случайная пара'],
  'Another way': ['Un autre chemin', 'Другой путь'],
  'Find the way to another name': ['Trouver le chemin vers un autre nom', 'Найти путь к другому имени'],
  'Looking for the way…': ['Recherche du chemin…', 'Ищем путь…'],
  'We know no way between these two yet.': ['On ne connaît pas encore de chemin entre ces deux-là.', 'Пути между ними пока не нашлось.'],
  'There is no other way with a reason for each step.': ['Il n\'y a pas d\'autre chemin avec une raison à chaque étape.', 'Другого пути, где понятен каждый шаг, нет.'],
  'Steps: {0}': ['Étapes : {0}', 'Шагов: {0}'],
  'Pick a name from the list.': ['Choisissez un nom dans la liste.', 'Выберите имя из списка.'],
  'See both on the map': ['Voir les deux sur la carte', 'Показать обоих на карте'],
  'OpenDyslexic: a font for readers with dyslexia': ['OpenDyslexic : une police pour les lecteurs dyslexiques', 'OpenDyslexic: шрифт для людей с дислексией'],
  'Switch between light and dark': ['Passer du clair au sombre', 'Светлая или тёмная тема'],
  'Language': ['Langue', 'Язык'],
  'Lore connections': ['Liens du lore', 'Связи лора'],
  'Open lore connections': ['Ouvrir les liens du lore', 'Открыть связи лора'],
  'Type a name, such as Yugo': ['Tapez un nom, par exemple Yugo', 'Введите имя, например Юго'],
  'Search in the names of the notes': ['Chercher dans les noms des notes', 'Поиск по названиям заметок'],
  'Back': ['Retour', 'Назад'],
  'Forward': ['Suivant', 'Вперёд'],
  'Show me around': ['Visite guidée', 'Экскурсия'],
  'Zoom in': ['Agrandir', 'Приблизить'],
  'Zoom out': ['Réduire', 'Отдалить'],
  'Show everything': ['Tout afficher', 'Показать всё'],
  'Who is connected to whom?': ['Qui est lié à qui\u00a0?', 'Кто с кем связан?'],
  'Type at least two letters. Every note with them in its name gets a circle.': ['Tapez au moins deux lettres. Chaque note qui les a dans son nom reçoit un cercle.', 'Введите хотя бы две буквы. Для каждой заметки с ними в названии появится круг.'],
  'Pick a circle, and you see only what is connected to it.': ['Choisissez un cercle\u00a0: vous ne voyez que ce qui lui est lié.', 'Выберите круг, и останется только то, что с ним связано.'],
  'Or start here:': ['Ou commencez ici\u00a0:', 'Или начните отсюда:'],
  'No note has "{0}" in its name.': ['Aucune note n\'a «\u00a0{0}\u00a0» dans son nom.', 'Нет заметок, в названии которых есть «{0}».'],
  'Try a shorter word or another spelling.': ['Essayez un mot plus court ou une autre orthographe.', 'Попробуйте слово покороче или другое написание.'],
  'No name is written like this. The nearest names: {0}': ['Aucun nom ne s\'écrit ainsi. Noms les plus proches\u00a0: {0}', 'Точно такого имени нет. Самые похожие: {0}'],
  'Notes found: {0}. Pick a circle.': ['Notes trouvées\u00a0: {0}. Choisissez un cercle.', 'Найдено заметок: {0}. Выберите круг.'],
  'Notes found: {0}. The first {1} are drawn. A longer word finds fewer.': ['Notes trouvées\u00a0: {0}. Les {1} premières sont affichées. Un mot plus long en trouve moins.', 'Найдено заметок: {0}. Показаны первые {1}. Чем длиннее слово, тем меньше результатов.'],
  'Why they belong together': ['Pourquoi ils sont liés', 'Почему они связаны'],
  'The closest': ['Les plus proches', 'Самые близкие'],
  'All connections': ['Tous les liens', 'Все связи'],
  'Neither note names the other.': ['Aucune des deux notes ne cite l\'autre.', 'Ни одна из этих заметок не упоминает другую.'],
  'Only named in the note: {0}': ['Seulement cité dans la note\u00a0: {0}', 'Только упоминается в заметке: {0}'],
  'From the note: {0}': ['D\'après la note\u00a0: {0}', 'Из заметки: {0}'],
  'Reported': ['Rapporté', 'С чужих слов'],
  'Told by a wiki or the press': ['Dit par un wiki ou la presse', 'Так пишет вики или пресса'],
  'Only the closest names fit here. Point at a circle to see its name and why it is here.': ['Seuls les noms les plus proches tiennent ici. Passez sur un cercle pour voir son nom et pourquoi il est là.', 'Здесь помещаются только самые близкие имена. Наведите на круг, чтобы увидеть имя и причину связи.'],
  'Point at a circle to see its name, or zoom in.': ['Passez sur un cercle pour voir son nom, ou agrandissez.', 'Наведите на круг, чтобы увидеть название, или приблизьте карту.'],
  'Open the note': ['Ouvrir la note', 'Открыть заметку'],
  'Connections: {0}': ['Liens\u00a0: {0}', 'Связей: {0}'],
  'The chosen note is in the middle. Tap another circle to go there. If the circles are small, the first tap comes closer. One finger moves the map, two fingers zoom.': ['La note choisie est au centre. Touchez un autre cercle pour y aller. Si les cercles sont petits, le premier toucher les agrandit. Un doigt déplace la carte, deux doigts zooment.', 'Выбранная заметка — в центре. Нажмите на другой круг, чтобы перейти к нему. Если круги мелкие, первое нажатие приблизит карту. Одним пальцем карту двигают, двумя — меняют масштаб.'],
  'Here you read what the note is about. The button above it opens the whole list of connections, with the reason for each. The same button brings the map back.': ['Vous lisez ici de quoi parle la note. Le bouton au-dessus ouvre la liste de tous ses liens, avec la raison de chacun. Le même bouton ramène la carte.', 'Здесь написано, о чём заметка. Кнопка над ней открывает список всех связей с объяснением каждой. Та же кнопка возвращает карту.'],
  'Back to the map': ['Revenir à la carte', 'Вернуться к карте'],
  'Nothing is connected to this note yet.': ['Rien n\'est encore lié à cette note.', 'С этой заметкой пока ничего не связано.'],
  'Show or hide a kind': ['Afficher ou masquer un type', 'Показать или скрыть вид'],
  'Also called: {0}': ['Autres noms\u00a0: {0}', 'Другие имена: {0}'],
  'Era: {0}': ['Époque\u00a0: {0}', 'Эпоха: {0}'],
  'When: {0}': ['Quand\u00a0: {0}', 'Когда: {0}'],
  'First seen in: {0}': ['Première apparition\u00a0: {0}', 'Первое появление: {0}'],
  'The notes themselves are in English.': ['Les notes elles-mêmes sont en anglais.', 'Сами заметки на английском.'],
  'Reading the notes…': ['Lecture des notes…', 'Читаю заметки…'],
  'Details': ['Détails', 'Подробности'],
  'The map of connections': ['La carte des liens', 'Карта связей'],
  'Characters': ['Personnages', 'Персонажи'],
  'Peoples and groups': ['Peuples et groupes', 'Народы и группы'],
  'Places': ['Lieux', 'Места'],
  'Events': ['Événements', 'События'],
  'Quests': ['Quêtes', 'Квесты'],
  'Maps': ['Cartes', 'Карты'],
  'Class spells': ['Sorts des classes', 'Заклинания классов'],
  'Game items': ['Objets du jeu', 'Предметы из игр'],
  'In WAKFU': ['Dans WAKFU', 'В WAKFU'],
  'In DOFUS': ['Dans DOFUS', 'В DOFUS'],
  'In WAKFU: {0}': ['Dans WAKFU : {0}', 'В WAKFU: {0}'],
  'In DOFUS: {0}': ['Dans DOFUS : {0}', 'В DOFUS: {0}'],
  'Named, meeting not checked': ['Cité, présence non vérifiée', 'Упоминается, встреча не проверена'],
  'Not named in this game': ['Pas cité dans ce jeu', 'В этой игре не упоминается'],
  'Met in the game': ['Présent en jeu', 'Можно встретить'],
  'Only named': ['Seulement cité', 'Только упоминается'],
  'Not checked': ['Non vérifié', 'Не проверено'],
  'Not characters': ['Autres que les personnages', 'Не персонажи'],
  'Not canon': ['Non canonique', 'Не канон'],
  'Removed from the game': ['Retiré du jeu', 'Удалено из игры'],
  'Alternative story': ['Histoire alternative', 'Альтернативная история'],
  'Mark as an alternative story': ['Marquer comme histoire alternative', 'Отметить: альтернативная история'],
  'Take off the mark: alternative story': ['Enlever la marque : histoire alternative', 'Снять отметку: альтернативная история'],
  'Why is it not canon?': ['Pourquoi n\'est-ce pas canonique ?', 'Почему это не канон?'],
  'Say where you read it, or why you think so.': ['Dites où vous l\'avez lu, ou pourquoi vous le pensez.', 'Напишите, где вы это прочитали или почему так считаете.'],
  'An official source says so': ['Une source officielle le dit', 'Так говорит официальный источник'],
  'It is my opinion': ['C\'est mon avis', 'Это моё мнение'],
  'Save': ['Enregistrer', 'Сохранить'],
  'Cancel': ['Annuler', 'Отмена'],
  'Not canon, says an official source': ['Non canonique, selon une source officielle', 'Не канон, так говорит официальный источник'],
  'Not canon, but only an opinion': ['Non canonique, mais ce n\'est qu\'un avis', 'Не канон, но это только мнение'],
  'No reason given': ['Aucune raison donnée', 'Причина не указана'],
  'Mark as not canon': ['Marquer comme non canonique', 'Отметить: не канон'],
  'Mark as removed from the game': ['Marquer comme retiré du jeu', 'Отметить: удалено из игры'],
  'Take off the mark: not canon': ['Enlever la marque : non canonique', 'Снять отметку: не канон'],
  'Take off the mark: removed from the game': ['Enlever la marque : retiré du jeu', 'Снять отметку: удалено из игры'],
  'Objects and phenomena': ['Objets et phénomènes', 'Предметы и явления'],
  'Books and scenes': ['Livres et scènes', 'Книги и сцены'],
  'Open questions': ['Questions ouvertes', 'Спорные вопросы'],
  'Monsters and bosses': ['Monstres et boss', 'Монстры и боссы'],
  'Works': ['Œuvres', 'Произведения'],
  'Creators and their words': ['Créateurs et leurs paroles', 'Авторы и их слова'],
  'Changes between versions': ['Changements entre versions', 'Изменения в версиях'],
  'More: {0}': ['Plus : {0}', 'Ещё: {0}'],
  'Fewer': ['Moins', 'Меньше'],
  'Other notes': ['Autres notes', 'Другие заметки'],
  '{0} of {1}': ['{0} sur {1}', '{0} из {1}'],
  'Next': ['Suivant', 'Далее'],
  'Stop the tour': ['Arrêter la visite', 'Закончить экскурсию'],
  'Start exploring': ['Commencer à explorer', 'Начать исследовать'],
  'Search for a name': ['Cherchez un nom', 'Найдите имя'],
  'Every circle is a note with your word in its name.': ['Chaque cercle est une note dont le nom contient votre mot.', 'Каждый круг — заметка, в названии которой есть ваше слово.'],
  'Only what is connected': ['Seulement ce qui est lié', 'Только то, что связано'],
  'The chosen note is in the middle. Click another circle to go there. Drag a circle to move it, drag the empty space to move the map, and zoom with the wheel. Right-click a circle to open its menu.': ['La note choisie est au centre. Cliquez sur un autre cercle pour y aller. Glissez un cercle pour le déplacer, glissez l\'espace vide pour déplacer la carte, et zoomez avec la molette. Un clic droit sur un cercle ouvre son menu.', 'Выбранная заметка в центре. Нажмите на другой круг, чтобы перейти к нему. Круги можно перетаскивать, карту — двигать за пустое место, а масштаб менять колёсиком. Правый щелчок по кругу открывает меню.'],
  'Too many circles?': ['Trop de cercles\u00a0?', 'Слишком много кругов?'],
  'Click a kind to hide it. Click again to bring it back. The box at the bottom left fades every circle without your word.': ['Cliquez sur un type pour le masquer. Cliquez encore pour le remettre. Le champ en bas à gauche estompe les cercles dont le nom n\'a pas votre mot.', 'Нажмите на вид, чтобы скрыть его. Нажмите ещё раз, чтобы вернуть. Поле внизу слева делает бледнее все круги, в названии которых нет вашего слова.'],
  'Find on this map': ['Chercher sur cette carte', 'Найти на этой карте'],
  'Go to this circle': ['Aller à ce cercle', 'Перейти к этому кругу'],
  'What connects {0} and {1}': ['Ce qui relie {0} et {1}', 'Что связывает: {0} и {1}'],
  '{0} and {1}': ['{0} et {1}', '{0} и {1}'],
  'Shared connections: {0}': ['Liens en commun\u00a0: {0}', 'Общих связей: {0}'],
  'No other note is linked to both.': ['Aucune autre note n\'est liée aux deux.', 'Других общих связей нет.'],
  'Settings': ['Réglages', 'Настройки'],
  'Zones': ['Zones', 'Зоны'],
  'Notes that belong together get their own area.': ['Les notes qui vont ensemble ont leur propre espace.', 'Заметки, у которых есть общее, собраны в одной области.'],
  'Separate by': ['Séparer par', 'По чему разделять'],
  'Type': ['Type', 'Вид'],
  'Era': ['Époque', 'Эпоха'],
  'First seen in': ['Première apparition', 'Первое появление'],
  'Creation': ['Création', 'Сотворение'],
  'Primitive Age': ['Âge primitif', 'Первобытная эпоха'],
  'Age of the Dofus': ['Ère des Dofus', 'Эпоха Дофусов'],
  'Era of Wakfu': ['Ère du Wakfu', 'Эпоха Вакфу'],
  'After the Era of Wakfu': ['Après l\'Ère du Wakfu', 'После Эпохи Вакфу'],
  'Several eras': ['Plusieurs époques', 'Несколько эпох'],
  'No era given': ['Époque non précisée', 'Эпоха не указана'],
  'DOFUS (game)': ['DOFUS (jeu)', 'DOFUS (игра)'],
  'WAKFU (game)': ['WAKFU (jeu)', 'WAKFU (игра)'],
  'Wakfu (series)': ['Wakfu (série)', 'Wakfu (сериал)'],
  'Other works': ['Autres œuvres', 'Другие произведения'],
  'No work given': ['Œuvre non précisée', 'Произведение не указано'],
  'Animations': ['Animations', 'Анимация'],
  'Circles and the map move smoothly.': ['Les cercles et la carte bougent en douceur.', 'Круги и карта двигаются плавно.'],
  'Your own view': ['À votre goût', 'Настройте под себя'],
  'Here you can switch zones and animations on or off.': ['Ici, vous activez ou désactivez les zones et les animations.', 'Здесь включаются и выключаются зоны и анимация.'],
  'Read more here': ['En savoir plus', 'Читайте дальше'],
  'This side tells you what the note is about. Below you see the closest connections and why they are there. The small button beside a name shows every reason.': ['Ce côté résume la note. Plus bas, vous voyez les liens les plus proches et leur raison. Le petit bouton à côté d\'un nom montre toutes les raisons.', 'Здесь коротко сказано, о чём заметка. Ниже идут самые близкие связи и их причины. Маленькая кнопка рядом с именем покажет все причины.'],
};

/* ------------------------------------------------------------------ Logic */

/** The kinds a reader sees: name, icon and the types of notes that belong to it. Their order is the order around the circle. */
const KINDS = {
  character: ['Characters', 'user', ['character']],
  monster: ['Monsters and bosses', 'paw-print', []], // a character whose note says monster: true
  people: ['Peoples and groups', 'users', ['people', 'group']],
  place: ['Places', 'map-pin', ['place']],
  event: ['Events', 'flag', ['event']],
  quest: ['Quests', 'scroll', ['quest']],
  spells: ['Class spells', 'wand', ['spells']],
  map: ['Maps', 'map', ['map']],
  item: ['Game items', 'backpack', ['item']],
  object: ['Objects and phenomena', 'gem', ['object', 'phenomenon']],
  text: ['Books and scenes', 'book-open', ['transcription']],
  question: ['Open questions', 'help-circle', ['conflict', 'community']],
  work: ['Works', 'clapperboard', ['source']],
  maker: ['Creators and their words', 'feather', ['creator', 'company', 'statement']],
  version: ['Changes between versions', 'history', ['version-change']],
  other: ['Other notes', 'file-text', []],
};
const KIND_OF = {};
for (const k in KINDS) for (const type of KINDS[k][2]) KIND_OF[type] = k;
/** The era of a note. Some notes name two eras, or say it in other words. */
function eraOf(note) {
  const era = fold(plain(note.fm.era));
  if (/^after\b/.test(era)) return 'after';
  if (/^all /.test(era)) return 'several';
  const named = ['creation', 'primitive', 'dofus', 'wakfu'].filter(e => era.includes(e));
  return named.length > 1 ? 'several' : named[0] || 'none';
}
/** The work a note comes from: where it was first seen, for a scene the work it is in, for a work the work itself. */
function workOf(note) {
  const { fm } = note;
  const work = fold(plain(fm.first_seen) || plain(fm.work) || (asText(fm.type) === 'source' ? note.name : ''));
  if (!work || work === 'unknown') return 'none';
  return work.startsWith('dofus (mmorpg)') ? 'dofus' : work.startsWith('wakfu (mmorpg)') ? 'wakfu' : work.startsWith('wakfu (tv series)') ? 'series' : 'other';
}
/** Can you meet a character in this game, or do its texts only name them? Each game has its own answer. */
const metIn = game => note => {
  if (!['character', 'monster'].includes(note.kind)) return 'none';
  return { met: 'met', 'only named': 'only', named: 'named', 'not named': 'absent' }[fold(plain(note.fm['in_' + game]))] || 'unknown';
};
const MET = {
  met: ['Met in the game', 'gamepad-2'], only: ['Only named', 'quote'], named: ['Named, meeting not checked', 'message-circle-question'],
  absent: ['Not named in this game', 'minus'], unknown: ['Not checked', 'help-circle'], none: ['Not characters', 'layers'],
};
/** Marks that a reader or an editor can put on any note: the word in the note, its icon, its name and the lines in the menu. */
const MARKS = {
  'not canon': ['ban', 'Not canon', 'Mark as not canon', 'Take off the mark: not canon'],
  'removed from game': ['archive-x', 'Removed from the game', 'Mark as removed from the game', 'Take off the mark: removed from the game'],
  'alternative story': ['git-branch', 'Alternative story', 'Mark as an alternative story', 'Take off the mark: alternative story'],
};
const marksOf = fm => asList(fm && fm.mark).filter(m => MARKS[m]);
/** What the zones can be separated by: its name, how a note finds its zone, and the name and icon of each zone. */
const SPLITS = {
  type: ['Type', note => note.kind, KINDS],
  era: ['Era', eraOf, {
    creation: ['Creation', 'sparkles'], primitive: ['Primitive Age', 'mountain'], dofus: ['Age of the Dofus', 'egg'], wakfu: ['Era of Wakfu', 'wind'],
    after: ['After the Era of Wakfu', 'clock'], several: ['Several eras', 'layers'], none: ['No era given', 'help-circle'],
  }],
  work: ['First seen in', workOf, {
    dofus: ['DOFUS (game)', 'gamepad-2'], wakfu: ['WAKFU (game)', 'gamepad-2'], series: ['Wakfu (series)', 'tv'], other: ['Other works', 'library'], none: ['No work given', 'help-circle'],
  }],
  wakfu: ['In WAKFU', metIn('wakfu'), MET],
  dofus: ['In DOFUS', metIn('dofus'), MET],
};
/** Lists made by our tools and help pages link to nearly everything, so they would hide the real connections. */
const LEFT_OUT = ['generated', 'doc'];
const MOST = 300;
const DENSE = 60;

const asText = v => Array.isArray(v) ? v.flat(9).join(', ') : v === null || v === undefined ? '' : String(v).trim();
const asList = v => (Array.isArray(v) ? v.flat(9) : [v]).map(asText).filter(Boolean);
const clamp = (n, low, high) => Math.min(Math.max(n, low), high);
const baseName = path => path.split('/').pop().replace(/\.md$/, '');
/** "[[A|B]]" becomes "B", "[[A]]" becomes "A". */
const plain = text => asText(text).replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\\/g, '');
/** Letters without accents and in lower case, so "Xelor" also finds "Xélor". The Russian й stays й. */
const fold = text => asText(text).toLowerCase().normalize('NFD').replace(/([a-z])[\u0300-\u036f]+/g, '$1').normalize('NFC').replace(/ё/g, 'е').replace(/[’`]/g, '\'').replace(/œ/g, 'oe').replace(/\s+/g, ' ').trim();

/**
 * Every note by its path, with its names, and who links to whom. A link counts in both directions.
 * notes: [{ path, fm }], links: { from: { to: how often } }, the way Obsidian keeps them.
 */
function readNotes(notes, links) {
  const all = new Map();
  for (const { path, fm } of notes) {
    if (!fm || !fm.type || LEFT_OUT.includes(asText(fm.type)) || path.startsWith('_')) continue;
    const name = baseName(path);
    const names = [...new Set([name, ...asList(fm.name_en), ...asList(fm.name_fr), ...asList(fm.name_ru), ...asList(fm.aliases)].flatMap(n => n.split(' / ')).map(n => n.trim()).filter(Boolean))];
    all.set(path, { path, name, fm, names, kind: asText(fm.type) === 'character' && asText(fm.monster) === 'true' ? 'monster' : KIND_OF[asText(fm.type)] || 'other', near: new Map(), to: new Set() });
  }
  for (const from in links) {
    const a = all.get(from);
    if (!a) continue;
    for (const to in links[from]) {
      const b = all.get(to);
      if (!b || a === b) continue;
      const n = links[from][to];
      a.to.add(to);
      a.near.set(to, (a.near.get(to) || 0) + n);
      b.near.set(from, (b.near.get(from) || 0) + n);
    }
  }
  return all;
}

/** What a note is called in the reader's language. */
const nameOf = note => lang === 'en' ? note.name : asText(note.fm['name_' + lang]).split(' / ')[0].trim() || note.name;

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

/** The notes with this word in one of their names, the best first. Two letters at least, or everything would be found. */
function search(all, word) {
  if (plainKey(word).length < 2) return [];
  return findNamed(all.values(), word, note => note.names, (a, b) => b.near.size - a.near.size || a.name.localeCompare(b.name))
    .map(({ item, rank, as, loose }) => ({ note: item, best: rank, as, loose }));
}

/** How close two notes are, from links alone: how often they name each other, and if both do. */
const NEARNESS = { character: 4, people: 4, place: 3, event: 3, monster: 3, object: 3, quest: 1, item: 1, spells: 1, map: 1, text: -6, question: 0, version: -2, maker: -3, work: -3 };
const strength = c => Math.min(c.times, 14) + (c.both ? 4 : 0) + (NEARNESS[c.note.kind] || 0);

/** The connections of a note: grouped by kind, and in each kind the closest come first. */
function connections(all, path) {
  const note = all.get(path);
  if (!note) return [];
  const order = Object.keys(KINDS);
  return [...note.near].map(([to, times]) => ({ note: all.get(to), times, both: note.to.has(to) && all.get(to).to.has(path) }))
    .map(c => ({ ...c, strong: strength(c) }))
    .sort((a, b) => order.indexOf(a.note.kind) - order.indexOf(b.note.kind) || b.strong - a.strong || a.note.name.localeCompare(b.note.name));
}

/** Places on rings around the middle: [{ x, y, ring, angle }], from the inside out. Circles never touch, at any number. */
function rings(count, slot, first, step) {
  const out = [];
  for (let ring = 0; out.length < count; ring++) {
    const r = first + ring * step;
    const room = r < slot / 2 ? 1 : Math.max(1, Math.floor(Math.PI / Math.asin(Math.min(1, slot / 2 / r))));
    const n = Math.min(room, count - out.length);
    for (let i = 0; i < n; i++) {
      const angle = (i / n + (ring % 2) / (2 * n)) * Math.PI * 2;
      out.push({ x: Math.sin(angle) * r, y: -Math.cos(angle) * r, ring, angle });
    }
  }
  return out;
}

/** Gives every connection a place. Each kind gets its own slice, and what is named most often stands closest. */
function placeAround(list) {
  const [slot, step] = list.length > DENSE ? [92, 88] : [122, 112];
  const spots = rings(list.length, slot, step * 1.45, step).sort((a, b) => a.angle - b.angle || a.ring - b.ring);
  const out = [];
  let at = 0;
  for (const kind of new Set(list.map(c => c.note.kind))) {
    const mine = list.filter(c => c.note.kind === kind);
    const slice = spots.slice(at, at + mine.length).sort((a, b) => a.ring - b.ring || a.angle - b.angle);
    mine.forEach((c, i) => out.push({ ...c, x: slice[i].x, y: slice[i].y }));
    at += mine.length;
  }
  return out;
}

/** Places the found notes, the best one in the middle. */
const placeFound = found => { const spots = rings(found.length, 122, 0, 112); return found.map((f, i) => ({ ...f, x: spots[i].x, y: spots[i].y })); };

/** What two notes have in common: every note that is connected to both. It is as close as its weaker side. */
const shared = (all, a, b) => {
  const other = new Map(connections(all, b).map(c => [c.note, c.strong]));
  return connections(all, a).filter(c => other.has(c.note)).map(c => ({ ...c, strong: Math.min(c.strong, other.get(c.note)) }));
};
/** Kinds a way may lead through. Books, works and lists name everybody, so they say nothing. */
const STEPS = { character: 0, monster: .3, event: .35, object: .5, people: 1.1, place: 1.2 };

/**
 * The best way from one note to another: [path, ...], or null. Few steps come first, then steps over notes that
 * are not linked to everybody: "both live in the World of Twelve" is no answer.
 * `closed`: pairs ("a\nb") and single notes that may not be used.
 */
function wayBetween(all, from, to, closed = new Set()) {
  if (!all.has(from) || !all.has(to) || from === to) return null;
  const cost = new Map([[from, 0]]), before = new Map(), done = new Set();
  for (;;) {
    let at = null;
    for (const [path, c] of cost) if (!done.has(path) && (at === null || c < cost.get(at))) at = path;
    if (at === null) return null;
    if (at === to) break;
    done.add(at);
    for (const [next, times] of all.get(at).near) {
      if (done.has(next) || closed.has(at + '\n' + next) || closed.has(next + '\n' + at)) continue;
      const note = all.get(next);
      if (next !== to && (!(note.kind in STEPS) || asText(note.fm.type) === 'phenomenon' || note.kind === 'place' && note.near.size > 120 || closed.has(next))) continue; // birthdays, energies and whole worlds touch everybody
      const c = cost.get(at) + 2 + (next === to ? 0 : STEPS[note.kind] + note.near.size / 90) + 1 / (times + 1);
      if (!cost.has(next) || c < cost.get(next)) { cost.set(next, c); before.set(next, at); }
    }
  }
  const way = [to];
  while (way[0] !== from) way.unshift(before.get(way[0]));
  return way;
}

/** The closest ones first, whatever their kind. */
const closest = list => [...list].sort((a, b) => b.strong - a.strong || a.note.name.localeCompare(b.note.name));

/**
 * Which names fit on a map that is too small for all of them: Map of place → the side of the circle where its name goes.
 * The closest come first. A name never covers another name. Only one of the very
 * closest may cover the circle of its neighbour, because a missing name would be worse.
 * places: in the order of importance, with x and y. taken: spots that are already used, in pixels: [x1, y1, x2, y2].
 */
function namesThatFit(places, k, taken = [], most = 20) {
  const mine = places.slice(0, most), out = new Map();
  const dot = p => { const r = 21 * k + 1; return [p.x * k - r, p.y * k - r, p.x * k + r, p.y * k + r]; };
  const dots = new Map(mine.map(p => [p, dot(p)]));
  const boxes = [...taken];
  const hits = (box, list) => list.filter(b => box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3]).length;
  for (const p of mine) {
    const w = Math.min(nameOf(p.note).length * 7 + 8, 128), x = p.x * k, y = p.y * k, r = 22 * k + 1;
    const sides = { below: [x - w / 2, y + r, x + w / 2, y + r + 16], right: [x + r, y - 8, x + r + w, y + 8], left: [x - r - w, y - 8, x - r, y + 8], above: [x - w / 2, y - r - 16, x + w / 2, y - r] };
    const others = [...dots].filter(([q]) => q !== p).map(([, b]) => b);
    const open = Object.keys(sides).filter(s => !hits(sides[s], boxes)).map(s => [s, hits(sides[s], others)]).sort((a, b) => a[1] - b[1])[0];
    const side = open && (!open[1] || out.size < CLOSE && mine.indexOf(p) < CLOSE) && open[0];
    if (!side) continue;
    boxes.push(sides[side]);
    out.set(p, side);
  }
  return out;
}

/**
 * Gives each group its own part of the map, like petals around the middle. The groups are the kinds, the eras or the works.
 * The part of a group is as wide as it needs to be, and there is always a gap between two groups.
 */
function placeZones(list, middle, by = 'type') {
  const [, zoneOf, names] = SPLITS[by];
  const [slot, step] = list.length > DENSE ? [92, 92] : [122, 114];
  const zones = Object.keys(names).map(key => ({ key, mine: list.filter(c => zoneOf(c.note) === key) })).filter(z => z.mine.length);
  if (!zones.length) return { places: [], zones: [] };
  if (zones.length === 1 && !middle) { // one group alone needs no petals
    const spots = rings(list.length, slot, 0, step);
    zones[0].dir = { x: 0, y: -1 };
    return { places: list.map((c, i) => ({ ...c, zone: zones[0], ...spots[i] })), zones };
  }
  const room = (width, radius) => Math.max(0, 1 + Math.floor((width * radius - 2 * ZONE_EDGE) / slot + 1e-9));
  let best = null;
  for (let first = middle ? 170 : 60; first < 900 || !best; first += 30) {
    for (let deep = 1; deep < 14; deep++) {
      const out = first + deep * step;
      if (best && out >= best.out) break;
      const widths = zones.map(({ mine }) => {
        for (let w = 2 * ZONE_EDGE / first; w < Math.PI * 2; w += .02) {
          let n = 0;
          for (let i = 0; i < deep; i++) n += room(w, first + i * step);
          if (n >= mine.length) return w;
        }
        return 99;
      });
      const sum = widths.reduce((a, b) => a + b, 0);
      if (sum <= Math.PI * 2) { best = { out, first, widths, spare: (Math.PI * 2 - sum) / zones.length }; break; }
    }
  }
  const places = [];
  let at = -best.widths[0] / 2;
  zones.forEach((zone, k) => {
    const width = best.widths[k], turn = at + width / 2;
    zone.dir = { x: Math.sin(turn), y: -Math.cos(turn) };
    for (let i = 0, ring = 0; i < zone.mine.length; ring++) {
      const radius = best.first + ring * step;
      const n = Math.min(room(width, radius), zone.mine.length - i);
      for (let j = 0; j < n; j++, i++) {
        const angle = turn + (j - (n - 1) / 2) * slot / radius;
        places.push({ ...zone.mine[i], zone, x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius });
      }
    }
    at += width + best.spare;
  });
  return { places, zones };
}

/**
 * The soft outline around the circles of each zone: a list of closed lines for each zone. Every circle and its name lie
 * inside, neighbours melt together, and an outline always keeps away from the circles of other zones and from the heads.
 * It works like height lines on a map: how near is the next circle, measured on a grid.
 */
function outlines(places, zones, heads = []) {
  const near = (p, x, y) => { const a = x - p.x, b = y < p.y - 2 ? y - p.y + 2 : y > p.y + 42 ? y - p.y - 42 : 0; return Math.sqrt(a * a + b * b); }; // a circle with its name under it
  const reach = 150;
  return zones.map(zone => {
    const mine = places.filter(p => p.zone === zone);
    const x0 = Math.min(...mine.map(p => p.x)) - 120, y0 = Math.min(...mine.map(p => p.y)) - 120;
    const w = Math.ceil((Math.max(...mine.map(p => p.x)) + 120 - x0) / CELL) + 1, h = Math.ceil((Math.max(...mine.map(p => p.y)) + 160 - y0) / CELL) + 1;
    const pull = new Float32Array(w * h), other = new Float32Array(w * h).fill(999);
    const around = (p, act) => {
      const i1 = Math.max(0, Math.floor((p.x - reach - x0) / CELL)), i2 = Math.min(w - 1, Math.ceil((p.x + reach - x0) / CELL));
      const j1 = Math.max(0, Math.floor((p.y - reach - y0) / CELL)), j2 = Math.min(h - 1, Math.ceil((p.y + 40 + reach - y0) / CELL));
      for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) act(j * w + i, near(p, x0 + i * CELL, y0 + j * CELL));
    };
    for (const p of mine) around(p, (c, d) => { pull[c] += Math.exp(-d / 16); });
    for (const p of places) if (p.zone !== zone) around(p, (c, d) => { other[c] = Math.min(other[c], d); });
    for (const p of heads) around(p, (c, d) => { other[c] = Math.min(other[c], d - 12); });
    const v = pull.map((sum, c) => { const d = sum ? -16 * Math.log(sum) : 999; return Math.min(56 - d, (other[c] - d) / 2 - 6); });
    for (let i = 0; i < w; i++) v[i] = v[(h - 1) * w + i] = -1; // closed at the edge
    for (let j = 0; j < h; j++) v[j * w] = v[j * w + w - 1] = -1;
    return follow(v, w, h).map(line => calm(line).map(([x, y]) => ({ x: x0 + x * CELL, y: y0 + y * CELL })));
  });
}

/** Takes the small bumps out of a closed line. */
function calm(line) {
  for (let turn = 0; turn < 12; turn++) line = line.map(([x, y], i) => { const a = line[(i || line.length) - 1], b = line[(i + 1) % line.length]; return [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * y + b[1]) / 4]; });
  return line;
}

/** The closed lines where the values of a grid cross zero. */
function follow(v, w, h) {
  const next = new Map(), spots = new Map();
  const cross = (a, b) => { // a point on the edge between two neighbours of the grid
    const key = a < b ? a * 2 + (b - a === 1 ? 0 : 1) : b * 2 + (a - b === 1 ? 0 : 1);
    if (!spots.has(key)) { const t = v[a] / (v[a] - v[b]); spots.set(key, [a % w + (b % w - a % w) * t, Math.floor(a / w) + (Math.floor(b / w) - Math.floor(a / w)) * t]); }
    return key;
  };
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const c = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]; // clockwise
    const on = c.map(k => v[k] > 0);
    const ins = [], outs = [];
    for (let e = 0; e < 4; e++) { const a = e, b = (e + 1) % 4; if (on[a] && !on[b]) outs.push([e, cross(c[a], c[b])]); if (!on[a] && on[b]) ins.push([e, cross(c[a], c[b])]); }
    // A line leaves through the edge that comes right after the one where it came in.
    for (const [e, key] of outs) { const to = ins.find(([k]) => k === (e + 1) % 4) || ins.find(([k]) => k === (e + 2) % 4) || ins[0]; next.set(key, to[1]); }
  }
  const lines = [];
  while (next.size) {
    const line = [];
    let key = next.keys().next().value;
    while (next.has(key)) { line.push(spots.get(key)); const to = next.get(key); next.delete(key); key = to; }
    if (line.length > 7) lines.push(line);
  }
  return lines;
}

/** Closed lines as one smooth path for the screen. */
const smooth = lines => lines.map(line => {
  const half = i => { const a = line[i % line.length], b = line[(i + 1) % line.length]; return `${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`; };
  return `M${half(0)}` + line.map((_, i) => { const p = line[(i + 1) % line.length]; return `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${half(i + 1)}`; }).join('') + 'Z';
}).join('');

/**
 * The zones for two notes: one below the other, so that nothing crosses on the way from the left note or from the right one.
 * All zones have rows of the same length, the one that shows the circles as big as possible.
 */
function placeStack(list, by = 'type') {
  const [, zoneOf, names] = SPLITS[by];
  const slot = list.length > DENSE ? 92 : 112, step = 92, gap = 54;
  const zones = Object.keys(names).map(key => ({ key, mine: list.filter(c => zoneOf(c.note) === key), dir: { x: -1, y: 0 } })).filter(z => z.mine.length);
  const most = Math.max(0, ...zones.map(z => z.mine.length));
  const rowsOf = cols => zones.reduce((sum, z) => sum + Math.ceil(z.mine.length / cols), 0);
  let cols = 1, best = 0;
  for (let n = 1; n <= most; n++) {
    const size = Math.min(1.3 / (n * slot + 2 * PAIR_SIDE), 1 / (rowsOf(n) * step + zones.length * gap));
    if (size > best) { best = size; cols = n; }
  }
  const places = [];
  let y = -(rowsOf(cols) * step + (zones.length - 1) * gap - step) / 2;
  for (const zone of zones) {
    zone.mine.forEach((c, i) => {
      const row = Math.floor(i / cols), n = Math.min(cols, zone.mine.length - row * cols);
      places.push({ ...c, zone, x: (i % cols - (n - 1) / 2) * slot, y: y + row * step });
    });
    y += Math.ceil(zone.mine.length / cols) * step + gap;
  }
  return { places, zones };
}

/** Two notes left and right, and what they share in rows between them. */
function placeBetween(list, zoned) {
  let places = zoned;
  if (!places) {
    const cols = Math.max(1, Math.round(Math.sqrt(list.length / 2.2)));
    const rows = Math.ceil(list.length / cols);
    places = list.map((c, i) => {
      const col = Math.floor(i / rows), n = Math.min(rows, list.length - col * rows);
      return { ...c, x: (col - (Math.ceil(list.length / rows) - 1) / 2) * 134, y: (i % rows - (n - 1) / 2) * 114 };
    });
  }
  const wide = Math.max(0, ...places.map(p => Math.abs(p.x))) + (zoned ? PAIR_SIDE : 250);
  return { places, left: -wide, right: wide };
}

/** The view that shows all places in a window of this size: how big, and where the middle goes. */
function fit(places, width, height) {
  const xs = places.map(p => p.x), ys = places.map(p => p.y);
  const x1 = Math.min(0, ...xs) - 70, x2 = Math.max(0, ...xs) + 70, y1 = Math.min(0, ...ys) - 45, y2 = Math.max(0, ...ys) + 75;
  const k = clamp(Math.min(width / (x2 - x1), height / (y2 - y1)), SMALL, 1.1);
  return { k, x: width / 2 - (x1 + x2) / 2 * k, y: height / 2 - (y1 + y2) / 2 * k };
}
const ZONE_EDGE = 88, CELL = 14, PAIR_SIDE = 520; // beside the zones of two notes there is room for their names
/** How big the name of a zone is on the screen. It shrinks a little on a small map, but it can always be read. The same rule is in styles.css. */
const nameSize = k => Math.max(clamp(1, k, 2 * k), .85);
/** Where the name of a zone stands on a map of size k, in pixels from the middle: [left, top, right, bottom]. */
const nameBox = ({ at, dir, w, h }, k) => {
  const size = nameSize(k), left = at.x * k + w * size * (dir.x - 1) / 2, top = at.y * k + h * size * (dir.y - 1) / 2;
  return [left, top, left + w * size, top + h * size];
};
/** How far each name moves up, down or inside, so that none covers another and all stay inside `edge`, when there is one. */
function spread(boxes, edge = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }) {
  const done = [];
  return boxes.map(([left, top, right, bottom]) => {
    const w = right - left, h = bottom - top;
    const x = clamp(left, edge.left, Math.max(edge.right - w, edge.left)), y = clamp(top, edge.top, Math.max(edge.bottom - h, edge.top));
    const free = at => at >= edge.top && at + h <= edge.bottom && done.every(d => x >= d[2] || d[0] >= x + w || at >= d[3] || d[1] >= at + h);
    let best = y;
    for (let step = 0; step < 900; step += 3) {
      const at = [y - step, y + step].find(free);
      if (at !== undefined) { best = at; break; }
    }
    done.push([x, best, x + w, best + h]);
    return { x: x - left, y: best - top };
  });
}
/**
 * Like fit, with the names of the zones around it. The map may shrink by a quarter to make room for the names.
 * When that is not enough, the names move: `shifts` says how far, in pixels, so that all are on the screen and none covers another.
 */
function fitNamed(circles, names, width, height) {
  let { k, x, y } = fit(circles, width, height(1));
  ({ k, x, y } = fit(circles, width, height(k)));
  if (!names.length) return { k, x, y, shifts: [] };
  const least = Math.max(k * .75, SMALL);
  const boxAt = name => nameBox(name, k);
  const around = boxes => [Math.min(...boxes.map(b => b[0])), Math.min(...boxes.map(b => b[1])), Math.max(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
  for (;; k = Math.max(k * .95, least)) {
    const dots = circles.map(c => [(c.x - 30) * k, (c.y - 30) * k, (c.x + 30) * k, (c.y + 45) * k]);
    const tall = height(k);
    let [x1, y1, x2, y2] = around([...dots, ...names.map(boxAt)]);
    const fits = x2 - x1 <= width && y2 - y1 <= tall;
    if (!fits && k > least) continue;
    if (!fits) [x1, y1, x2, y2] = around(dots);
    x = width / 2 - (x1 + x2) / 2;
    y = tall / 2 - (y1 + y2) / 2;
    return { k, x, y, shifts: spread(names.map(boxAt), { left: -x, top: -y, right: width - x, bottom: tall - y }) };
  }
}
const FEW = 7; // so many kinds have a button at once
const CLOSE = 8; // so many connections stand at the top of the list, with thicker lines on the map
const MANY = 300; // more circles than this also come one by one when the map changes its order
const SMALL = .04, FAR = .15, BIG = 2.5, NAMES_FROM = .55;

/* >>> Why two notes belong together: only words that stand in the notes. The same lines stand in Lore Connections and Lore Home. */

const unlink = text => asText(text).replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\\/g, '');

/** Kinds of notes whose own summary says best what happened between the two. */
const TOLD = ['event', 'quest', 'conflict', 'statement', 'community', 'item', 'version-change', 'transcription'];
const SKIP = /^(Sources|Names and translations|Not known|Canon conflicts|Community)$/;
const LONG = 170;

/** Table cells and sentences without the signs of the notes. */
const bare = text => unlink(asText(text).replace(/!\[[^\]]*\]\((?:<[^>]*>|[^)]*)\)/g, '').replace(/\[([^\[\]]*)\]\((?:[^()\s]|\([^()]*\))+\)/g, '$1')).replace(/[`*]/g, '').replace(/\s*\([^()]*\bwiki\b[^()]*\)/gi, '').replace(/\s+/g, ' ').trim();
const short = text => text.length <= LONG ? text : text.slice(0, text.lastIndexOf(' ', LONG - 1)).replace(/[\s,;:.(]+$/, '') + '…';
const linksOf = text => [...text.matchAll(/\[\[([^\]|\\#]+)/g)].map(m => m[1].trim());
const cellsOf = line => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim());
/** Splits a text into sentences, but not inside a link or after a short form such as "St." */
const sentences = text => text.split(/(?<=[^\s.]{3}[.!?]["”)]?)\s+(?=["“(\[]*\p{Lu})/u);

/**
 * What a note says about another one, the best words first: [{ rank, text, reported }].
 * A sentence of the introduction or a fact says more than a bare name in a list.
 */
function saidAbout(body, isIt) {
  const out = [];
  const has = text => linksOf(text).some(isIt);
  const add = (rank, text, status = '') => {
    const words = bare(text);
    if (words) out.push({ rank: rank + (status === 'reported' ? .5 : 0), text: short(words), reported: status === 'reported' });
  };
  let title = '', head = null;
  for (const raw of asText(body).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (/^#+ /.test(line)) { title = line.replace(/^#+ /, ''); head = null; continue; }
    if (!line.startsWith('|')) head = null;
    else if (!head) { head = cellsOf(line); continue; }
    if (SKIP.test(title) || !has(line)) continue;
    if (line.startsWith('|')) {
      const cells = cellsOf(line);
      const what = head.indexOf('What'), status = cells[head.indexOf('Status')] || '';
      if (what >= 0 && cells[what]) add(has(cells[what]) ? 2 : 3, cells[what], status);
      else if (cells.length === 2) {
        const part = cells[1].split(/;\s*/).find(has);
        if (!part) continue;
        const one = part.split(/,\s*(?=\[\[)/).find(has) || part;
        const more = bare(one.replace(/\[\[[^\]]*\]\]/g, '')).replace(/[\s,.()]/g, '');
        const weak = /^(Appears in|Who|Where|Before it|After it|Who has to do with it|Places|Class|Makers|Told in)$/.test(cells[0]);
        add((more ? 1 : 2.4) + (weak ? 2 : 0), more ? `${cells[0]}: ${one}` : `${cells[0]}: ${one.match(/\[\[[^\]]*\]\]/)[0]}`);
      } else if (head[0] === 'Document') add(has(cells[0]) ? 1.1 : 3, cells[1]);
      else if (head[0] === 'Quest') add(has(cells[0]) ? 1.25 : 3.2, cells[1]);
      else {
        const best = cells.filter((c, i) => !/^(#|Source|Status|Game and version|Name of the map)$/.test(head[i])).sort((a, b) => bare(b).length - bare(a).length)[0];
        if (best) add(4, best);
      }
    } else if (line.startsWith('>')) for (const s of sentences(line.replace(/^[>\s]+/, '')).filter(has)) add(1.4, s);
    else for (const s of sentences(line.replace(/^[-*] /, '')).filter(has)) add(/^[-*] /.test(line) ? 3.6 : 2.6, s);
  }
  return out.sort((a, b) => a.rank - b.rank);
}

/** Why a and b are connected, the best reason first. `find(link, from)` gives the path a link leads to. */
function reasons(a, b, textA, textB, find) {
  const out = [];
  for (const [x, y, text] of [[a, b, textA], [b, a, textB]]) {
    for (const r of saidAbout(text, link => find(link, x.path) === y.path)) out.push({ ...r, from: x });
  }
  for (const [x, y] of [[b, a], [a, b]]) {
    const text = bare(x.fm.summary);
    // A summary that does not name the other one tells what the note is about, but not why the two belong together.
    if (text && TOLD.includes(asText(x.fm.type))) out.push({ rank: y.names.some(n => n.length > 2 && fold(text).includes(fold(n))) ? 1.2 : 2.9, text: short(text), from: x, reported: false });
    if (linksOf(asText(x.fm.first_seen)).some(link => find(link, x.path) === y.path)) out.push({ rank: 2.95, text: `First seen in: ${y.name}`, from: x, reported: false });
  }
  const seen = new Set();
  return out.sort((p, q) => p.rank - q.rank).filter(r => { const key = fold(r.text); return !seen.has(key) && seen.add(key); });
}
/* <<< why */

const logic = { wayBetween, saidAbout, reasons, strength, namesThatFit, fold, plain, readNotes, search, connections, rings, placeAround, placeFound, placeZones, placeStack, placeBetween, shared, outlines, smooth, readSettings, fit, fitNamed, nameSize, nameOf, eraOf, workOf, metIn, marksOf, MARKS, KINDS, SPLITS, WORDS, setLang: code => { lang = code; } };

/* ------------------------------------------------------------------ Screen */

const VIEW = 'lore-connections';
const STARTS = ['Yugo', 'Ogrest', 'Count Harebourg', 'Bonta', 'Rushu', 'Eliacube'];

class ConnectionsView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.way = null; // { from, to, closed } while the way between two names is shown
    this.word = '';
    this.picked = ''; // the path of the chosen note
    this.pair = ''; // the path of a second note, to see what connects the two
    this.wanted = ''; // the word that is searched on the map
    this.past = []; // the maps before this one, each just as the reader left it
    this.future = [];
    this.hidden = new Set();
    this.moved = new Map(); // circles the reader dragged, only for the map on the screen
    this.texts = new Map(); // the notes that were read to find out why things are connected
    this.whys = new Map(); // the reason for each circle on the map
    this.unfolded = new Set(); // the kinds the reader opened in the list
    this.navigation = false;
  }

  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore connections'); }
  getIcon() { return 'waypoints'; }

  async onOpen() {
    this.build();
    this.draw();
    const { metadataCache, workspace } = this.app;
    const later = debounce(() => { this.stale = true; if (this.contentEl.isShown()) this.refresh(); }, 800, true);
    this.registerEvent(metadataCache.on('resolved', later));
    workspace.onLayoutReady(async () => {
      await waitForNotes(this);
      endLine(this);
      this.ready = true;
      this.read();
      this.draw();
    });
    this.registerEvent(workspace.on('active-leaf-change', leaf => { if (leaf === this.leaf && this.stale && this.ready) this.refresh(); }));
  }

  async onClose() { this.contentEl.empty(); }

  read() {
    const { vault, metadataCache } = this.app;
    const notes = ofGame(this.app, vault.getMarkdownFiles()).map(f => ({ path: f.path, fm: (metadataCache.getFileCache(f) || {}).frontmatter }));
    this.all = readNotes(notes, metadataCache.resolvedLinks);
    this.stale = false;
    this.texts.clear();
    this.found = new Map();
    this.sound();
    const there = m => [m.picked, m.pair, m.way && m.way.from, m.way && m.way.to].every(p => !p || this.all.has(p));
    this.past = this.past.filter(there);
    this.future = this.future.filter(there);
  }

  /** Nothing on the screen may point to a note that is gone, or that the picked game leaves out. */
  sound() {
    if (!this.all.has(this.picked)) this.picked = this.pair = '';
    if (!this.all.has(this.pair)) this.pair = '';
    if (this.way) for (const end of ['from', 'to']) if (!this.all.has(this.way[end])) this.way[end] = '';
  }

  focusWay() { const head = this.main.querySelector('.lk-way h2'); if (head) head.focus({ preventScroll: true }); }

  /** After a change in the notes: the same picture again, and the reader stays where they were. */
  refresh() {
    this.read();
    if (this.tour) return;
    const { at } = this;
    const typing = this.input.ownerDocument.activeElement === this.input;
    this.draw();
    if (at) this.move(at);
    if (typing) this.input.focus();
  }

  /* ---- drawing ---- */

  build() {
    const root = this.contentEl;
    root.empty();
    root.addClass('lore-connections');
    root.toggleClass('is-ru', lang === 'ru');
    root.toggleClass('is-animated', this.moves());
    this.bar = root.createDiv({ cls: 'lk-bar' });
    const bar = this.bar.createDiv({ cls: 'lk-bar-left' });
    const pair = bar.createDiv({ cls: 'lore-joined' });
    this.backBtn = pair.createEl('button', { cls: 'lk-back is-square', attr: { 'aria-label': tr('Back') } });
    setIcon(this.backBtn, 'arrow-left');
    this.backBtn.onclick = () => this.step(-1);
    this.nextBtn = pair.createEl('button', { cls: 'lk-back is-square', attr: { 'aria-label': tr('Forward') } });
    setIcon(this.nextBtn, 'arrow-right');
    this.nextBtn.onclick = () => this.step(1);
    root.onkeydown = ev => { // Alt and an arrow, as in a browser
      if (!ev.altKey || ev.ctrlKey || ev.metaKey || this.tour || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
      ev.preventDefault();
      this.step(ev.key === 'ArrowLeft' ? -1 : 1);
    };
    this.input = bar.createEl('input', { type: 'search', cls: 'lk-search', attr: { placeholder: tr('Type a name, such as Yugo'), 'aria-label': tr('Search in the names of the notes'), spellcheck: 'false' } });
    this.input.value = this.word;
    const type = debounce(() => this.find(this.input.value), 180, true);
    this.input.oninput = type;
    this.input.onkeydown = ev => {
      if (ev.key !== 'Enter' || ev.isComposing) return;
      if (this.input.value !== this.word || this.picked || this.way) this.find(this.input.value);
      const first = this.world && this.world.querySelector('.lk-node'); // Enter goes to the best match
      if (first) first.focus({ preventScroll: true });
    };
    this.aroundBtn = helpCorner(this.bar, this.app, 'lk', () => this.startTour());
    this.setBtn = this.aroundBtn.parentElement.createEl('button', { cls: 'lk-set-btn is-square', attr: { 'aria-label': tr('Settings'), 'aria-expanded': 'false' } });
    setIcon(this.setBtn, 'settings');
    this.aroundBtn.before(this.setBtn);
    this.setBtn.onclick = () => this.showSettings(!this.setEl);
    this.setEl = null;
    root.onpointerdown = ev => { if (this.setEl && !this.setEl.contains(ev.target) && !this.setBtn.contains(ev.target)) this.showSettings(false); };
    this.main = root.createDiv({ cls: 'lk-main' });
    this.hearEl = root.createDiv({ cls: 'lk-hear', attr: { role: 'status' } }); // for screen readers
    this.tourEl = root.createDiv({ cls: 'lk-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  /** The small menu under the settings button. */
  showSettings(open) {
    if (this.setEl) this.setEl.remove();
    this.setEl = null;
    this.setBtn.setAttr('aria-expanded', String(open));
    if (!open) return;
    const box = this.setEl = this.contentEl.createDiv({ cls: 'lk-settings', attr: { role: 'group', 'aria-label': tr('Settings') } });
    box.style.top = `${this.bar.offsetHeight + 6}px`;
    const row = (key, name, text) => {
      const b = box.createEl('button', { cls: 'lk-switch', attr: { role: 'switch', 'aria-checked': String(this.plugin.settings[key]) } });
      const words = b.createSpan({ cls: 'lk-switch-text' });
      words.createSpan({ cls: 'lk-switch-name', text: name });
      words.createSpan({ cls: 'lk-soft', text });
      b.createSpan({ cls: 'lk-knob', attr: { 'aria-hidden': 'true' } });
      b.onclick = () => { this.plugin.change(key, !this.plugin.settings[key]); b.setAttr('aria-checked', String(this.plugin.settings[key])); if (key === 'zones') choices.toggleClass('is-off', !this.plugin.settings.zones); };
      return b;
    };
    const first = row('zones', tr('Zones'), tr('Notes that belong together get their own area.'));
    const choices = box.createDiv({ cls: 'lk-by' + (this.plugin.settings.zones ? '' : ' is-off'), attr: { role: 'group', 'aria-label': tr('Separate by') } });
    choices.createEl('span', { cls: 'lk-soft', text: tr('Separate by') });
    for (const by in SPLITS) {
      const b = choices.createEl('button', { text: tr(SPLITS[by][0]), attr: { 'aria-pressed': String(this.plugin.settings.by === by) } });
      b.onclick = () => {
        if (this.plugin.settings.by === by) return;
        this.plugin.change('by', by);
        for (const other of choices.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === b));
      };
    }
    row('animate', tr('Animations'), tr('Circles and the map move smoothly.'));
    box.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.showSettings(false); this.setBtn.focus(); } };
    first.focus();
  }

  /** A setting was changed, here or in another tab. */
  /** Movements are wished for, and the light mode is off. */
  moves() { return this.plugin.settings.animate && !this.contentEl.ownerDocument.body.classList.contains('lore-light'); }

  changed(key) {
    this.contentEl.toggleClass('is-animated', this.moves());
    if (key === 'animate' || !this.stage) return;
    this.moved.clear();
    this.draw('shift');
  }

  /** Draws everything again in the language that was picked. */
  speak() {
    const had = this.bar.contains(this.bar.ownerDocument.activeElement);
    if (this.tour) { this.restore(this.tour.home); this.tour = null; this.app.workspace.trigger('lore-tour'); }
    this.build();
    this.draw();
    if (this.leaf.updateHeader) this.leaf.updateHeader(); // the title of the tab
    if (this.titleEl) this.titleEl.setText(this.getDisplayText());
    if (had) { const b = this.contentEl.querySelector('.lk-langs [aria-pressed="true"]'); if (b) b.focus(); }
  }

  find(word) {
    if (word === this.word && !this.picked && !this.way) return;
    if (this.picked || this.way) this.keep(); // typing on is still the same search
    this.word = word;
    this.go('', '', 'grow');
  }

  /** The map as it is now: what is chosen, hidden, searched and dragged, and where the reader looks. */
  now() {
    const { word, picked, pair, way, hidden, moved, wanted, at, free } = this;
    return { word, picked, pair, way, hidden, moved, wanted, at: free ? at : null };
  }

  keep() {
    this.past.push(this.now());
    this.future = [];
  }

  /** Opens another map. It starts fresh, and the old one keeps its own hidden kinds and dragged circles. */
  go(picked, pair, play) {
    Object.assign(this, { picked, pair, way: null, wanted: '', hidden: new Set(), moved: new Map() });
    this.draw(play);
  }

  pick(path, pair = '') {
    if (path === this.picked && pair === this.pair && !this.way) return;
    this.keep();
    this.growFrom(path);
    this.go(path, pair, pair ? 'shift' : 'grow');
    this.focusHead();
  }

  /** The new map grows out of the circle of this note, when it is on the screen. */
  growFrom(path) {
    const old = path && this.nodes && [...this.nodes].find(([, p]) => p.note.path === path);
    const r = old && old[0].getBoundingClientRect();
    this.startAt = r && { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  focusHead() {
    const mid = this.world && this.world.querySelector('.lk-node.is-picked');
    if (mid) mid.focus({ preventScroll: true });
    else this.input.focus();
  }

  /** One map back or forward. It comes back just as the reader left it. */
  /** The row under a card: the same thing in the other lore plugins, the way back, and the bookmark. Lore Home draws it. */
  seeIn(el, path, key = path, label = '', only = null) { this.app.workspace.trigger('lore-places', { el, path, key, label, only, view: VIEW }); }

  /** Another lore plugin sends the reader to a note. A second path after a line break asks what connects the two. */
  show(key) {
    if (!this.all) this.read();
    const [path, pair = ''] = key.replace(/^way:/, '').split('\n');
    if (key.startsWith('way:')) { this.openWay(this.all.has(path) ? path : '', this.all.has(pair) ? pair : ''); return; }
    if (this.all.has(path)) this.pick(path, this.all.has(pair) ? pair : '');
  }

  step(by) {
    const [from, to] = by < 0 ? [this.past, this.future] : [this.future, this.past];
    if (!from.length) return;
    to.push(this.now());
    const map = from.pop();
    this.growFrom(map.picked);
    const { at, ...rest } = map;
    Object.assign(this, rest);
    this.input.value = this.word;
    this.lookAt = at;
    this.draw('grow');
    this.focusHead();
  }

  /** play: 'grow' for a new map, 'shift' for the same map in another order, nothing for no animation. */
  draw(play = '') {
    if (this.ready && !this.tour && (this.stale || !this.all)) this.read(); // the notes changed while this tab was hidden
    const main = this.main;
    this.play = this.moves() && !this.contentEl.ownerDocument.hidden ? play : ''; // nobody sees a hidden window move
    this.before = this.play === 'shift' && this.places ? { at: this.at, spots: new Map([...this.nodes.values()].map(p => [p.note.path, { x: p.x, y: p.y }])) } : null;
    main.empty();
    this.world = this.stage = this.at = this.places = this.nodes = this.findEl = this.fits = null;
    this.backBtn.disabled = !this.past.length;
    this.nextBtn.disabled = !this.future.length;
    this.aroundBtn.disabled = !this.all;
    main.toggleClass('has-side', !!this.picked && !this.way);
    main.toggleClass('is-list', !!this.picked && !this.way && !!this.asList);
    if (!this.all) return; // until then the loading line stands here
    if (this.way) return this.drawWay();
    if (this.picked) return this.drawPicked();
    if (plainKey(this.word).length < 2) return this.drawHello();
    const found = search(this.all, this.word);
    if (!found.length) {
      const box = main.createDiv({ cls: 'lk-hello' });
      box.createEl('h2', { text: tr('No note has "{0}" in its name.', this.word.trim()) });
      box.createEl('p', { cls: 'lk-soft', text: tr('Try a shorter word or another spelling.') });
      this.hearEl.setText(tr('No note has "{0}" in its name.', this.word.trim()));
      return;
    }
    const text = found.length > MOST ? tr('Notes found: {0}. The first {1} are drawn. A longer word finds fewer.', found.length, MOST) : found[0].loose ? tr('No name is written like this. The nearest names: {0}', found.length) : tr('Notes found: {0}. Pick a circle.', found.length);
    this.drawStage(found.slice(0, MOST), null, text);
    this.hearEl.setText(text);
  }

  drawHello() {
    const box = this.main.createDiv({ cls: 'lk-hello' });
    box.createEl('h2', { text: tr('Who is connected to whom?') });
    box.createEl('p', { text: tr('Type at least two letters. Every note with them in its name gets a circle.') });
    box.createEl('p', { text: tr('Pick a circle, and you see only what is connected to it.') });
    const starts = STARTS.map(n => [...this.all.values()].find(x => x.name === n)).filter(Boolean);
    const go = box.createDiv({ cls: 'lk-row' });
    go.createEl('button', { cls: 'lk-main-btn', text: tr('The way between two names') }).onclick = () => this.openWay();
    if (!starts.length) return;
    box.createEl('p', { cls: 'lk-soft', text: tr('Or start here:') });
    const row = box.createDiv({ cls: 'lk-row' });
    for (const note of starts) row.createEl('button', { text: nameOf(note) }).onclick = () => this.pick(note.path);
  }

  /* ---- The way between two names ---- */

  openWay(from = '', to = '') {
    this.keep();
    Object.assign(this, { picked: '', pair: '', wanted: '', hidden: new Set(), moved: new Map(), way: { from, to, closed: [] } });
    this.draw();
    const el = this.main.querySelector(from && to ? '.lk-way h2' : from ? '[data-end="to"]' : '[data-end="from"]');
    if (el) el.focus({ preventScroll: true });
  }

  drawWay() {
    const { way } = this;
    const box = this.main.createDiv({ cls: 'lk-way' });
    box.createEl('h2', { text: tr('The way between two names'), attr: { tabindex: '-1' } });
    box.createEl('p', { cls: 'lk-soft', text: tr('What do these two have to do with each other? Type two names and see the steps between them.') });
    const form = box.createEl('form', { cls: 'lk-way-form' });
    const say = form.createEl('p', { cls: 'lk-way-say', attr: { role: 'status' } });
    const field = (end, text) => {
      const wrap = form.createEl('label');
      wrap.createSpan({ text });
      const input = wrap.createEl('input', { type: 'search', attr: { 'data-end': end, autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list' } });
      const list = wrap.createDiv({ cls: 'lk-way-hits', attr: { role: 'listbox' } });
      if (way[end]) input.value = nameOf(this.all.get(way[end]));
      let hits = [], at = 0;
      const close = () => { list.empty(); hits = []; input.setAttr('aria-expanded', 'false'); };
      const take = note => { way[end] = note.path; way.closed = []; input.value = nameOf(note); close(); if (way.from && way.to) { this.draw(); this.focusWay(); } else form.querySelector(`[data-end="${end === 'from' ? 'to' : 'from'}"]`).focus(); };
      const show = () => {
        list.empty();
        input.setAttr('aria-expanded', String(!!hits.length));
        hits.forEach(({ note }, i) => {
          const row = list.createDiv({ cls: 'lk-way-hit' + (i === at ? ' is-on' : ''), attr: { role: 'option', 'aria-selected': String(i === at) } });
          row.createSpan({ text: nameOf(note) });
          row.createSpan({ cls: 'lk-soft', text: tr(KINDS[note.kind][0]) });
          row.onmousedown = ev => { ev.preventDefault(); take(note); };
        });
      };
      input.oninput = () => { way[end] = ''; at = 0; hits = search(this.all, input.value).filter(({ note }) => note.kind in STEPS).slice(0, 7); show(); };
      input.onblur = close;
      input.onkeydown = ev => {
        if (ev.isComposing) return;
        if (ev.key === 'Escape') { close(); return; }
        if (ev.key === 'Enter') { ev.preventDefault(); if (hits[at]) take(hits[at].note); else form.requestSubmit(); return; }
        if (!hits.length || !['ArrowDown', 'ArrowUp'].includes(ev.key)) return;
        ev.preventDefault();
        at = (at + (ev.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
        show();
      };
      say.before(wrap);
    };
    field('from', tr('From'));
    field('to', tr('To'));
    const row = form.createDiv({ cls: 'lk-row' });
    say.before(row);
    row.createEl('button', { cls: 'lk-main-btn', text: tr('Show the way'), attr: { type: 'submit' } });
    row.createEl('button', { text: tr('Two by chance'), attr: { type: 'button' } }).onclick = () => {
      const known = [...this.all.values()].filter(n => n.kind === 'character').sort((a, b) => b.near.size - a.near.size).slice(0, 70);
      const one = known[Math.floor(Math.random() * known.length)];
      const far = known.filter(n => n !== one && !n.near.has(one.path)); // two who know each other are no riddle
      if (!far.length) return;
      this.way = { from: one.path, to: far[Math.floor(Math.random() * far.length)].path, closed: [] };
      this.draw();
      this.focusWay();
    };
    form.onsubmit = ev => { ev.preventDefault(); if (way.from && way.to) { this.draw(); this.focusWay(); } else say.setText(tr('Pick a name from the list.')); };
    if (way.from && way.to) this.walkWay(box.createDiv({ cls: 'lk-way-steps', attr: { 'aria-live': 'polite' } }), way);
  }

  /** Finds a way where every step has a reason in the notes, and shows it step by step. */
  async walkWay(box, way) {
    const [a, b] = [this.all.get(way.from), this.all.get(way.to)];
    const wait = box.createEl('p', { cls: 'lk-soft', text: tr('Looking for the way…') });
    const find = (link, from) => { const file = this.app.metadataCache.getFirstLinkpathDest(link, from); return file ? file.path : ''; };
    const closed = new Set(way.closed);
    let path = null, why = [], spare = null;
    for (let i = 0; i < 40; i++) { // a step that is only a name in a list gives way to a better one
      path = wayBetween(this.all, way.from, way.to, closed);
      if (!path || path.length > 7) { path = null; break; }
      await Promise.all(path.map(p => this.textOf(p)));
      if (this.way !== way || !box.isConnected) return;
      why = path.slice(1).map((to, k) => reasons(this.all.get(path[k]), this.all.get(to), this.texts.get(path[k]), this.texts.get(to), find)[0]);
      const weak = why.findIndex(r => !r || r.rank >= 2.7); // from there on the words do not name the other one
      if (weak < 0) break;
      if (!spare && why.every(r => r && r.rank < 4)) spare = [path, why];
      closed.add(path[weak] + '\n' + path[weak + 1]);
      path = null;
    }
    if (!path && spare && !way.closed.length) [path, why] = spare;
    wait.remove();
    if (!path) box.createEl('p', { text: way.closed.length ? tr('There is no other way with a reason for each step.') : tr('We know no way between these two yet.') });
    else {
      const list = box.createEl('ol', { attr: { 'aria-label': tr('Steps: {0}', path.length - 1) } });
      path.forEach((p, k) => {
        const note = this.all.get(p), li = list.createEl('li', { cls: `lk-way-stop is-${note.kind}` });
        li.style.setProperty('--turn', k);
        setIcon(li.createSpan({ cls: 'lk-way-dot', attr: { 'aria-hidden': 'true' } }), KINDS[note.kind][1]);
        const text = li.createDiv();
        text.createEl('button', { cls: 'lk-name', text: nameOf(note), attr: { 'data-lore': p } }).onclick = () => this.pick(p);
        if (plain(note.fm.summary)) text.createEl('p', { cls: 'lk-soft', text: plain(note.fm.summary) });
        const r = why[k];
        if (!r) return;
        const because = text.createEl('p', { cls: 'lk-way-why', text: r.text });
        if (r.reported) because.createSpan({ cls: 'lk-told', text: tr('Reported'), attr: { title: tr('Told by a wiki or the press') } });
        because.createSpan({ cls: 'lk-from lk-soft', text: tr('From the note: {0}', nameOf(r.from)) });
      });
      this.hearEl.setText(path.map(p => nameOf(this.all.get(p))).join(', '));
    }
    const row = box.createDiv({ cls: 'lk-row' });
    // Another way leaves out what stood in the middle, or the direct link of the two.
    if (path) row.createEl('button', { text: tr('Another way') }).onclick = () => { this.keep(); this.way = { ...way, closed: [...way.closed, ...(path.length > 2 ? path.slice(1, -1) : [path.join('\n')])] }; this.draw(); this.focusWay(); };
    if (path) row.createEl('button', { text: tr('See both on the map') }).onclick = () => this.pick(a.path, b.path);
    this.seeIn(box, '', `way:${a.path}\n${b.path}`, tr('{0} and {1}', nameOf(a), nameOf(b)));
    if (lang !== 'en') box.createEl('p', { cls: 'lk-soft', text: tr('The notes themselves are in English.') });
  }

  drawPicked() {
    const note = this.all.get(this.picked), second = this.all.get(this.pair);
    const list = second ? shared(this.all, this.picked, this.pair) : connections(this.all, this.picked);
    const shown = list.filter(c => !this.hidden.has(c.note.kind));
    this.drawStage(shown, note, '', list, second);
    if (second) this.drawPairSide(note, second, list);
    else this.drawSide(note, list);
    this.explain(note, second, list);
    this.hearEl.setText(second ? `${tr('{0} and {1}', nameOf(note), nameOf(second))}. ${tr('Shared connections: {0}', list.length)}` : `${nameOf(note)}. ${tr('Connections: {0}', list.length)}`);
  }

  /** Where everything goes. The heads are the chosen note, or the two notes that are compared. */
  arrange(shown, mid, second) {
    const { zones: zoned, by } = this.plugin.settings;
    const { places, zones } = zoned ? (second ? placeStack(shown, by) : placeZones(shown, !!mid, by)) : { places: null, zones: [] };
    if (!second) return { places: places || (mid ? placeAround(shown) : placeFound(shown)), zones, heads: mid ? [{ note: mid, x: 0, y: 0 }] : [] };
    const between = placeBetween(shown, places);
    return { places: between.places, zones, heads: [{ note: mid, x: between.left, y: 0 }, { note: second, x: between.right, y: 0 }] };
  }

  /** The circles, the zones around them, and the lines when a note is chosen. */
  drawStage(shown, mid, text, list, second) {
    const { places, zones, heads } = this.arrange(shown, mid, second);
    for (const p of [...heads, ...places]) Object.assign(p, this.moved.get(p.note.path)); // dragged circles stay where they were put
    const box = this.main.createDiv({ cls: 'lk-map' });
    const stage = this.stage = box.createDiv({ cls: 'lk-stage', attr: { role: 'group', 'aria-label': tr('The map of connections') } });
    const world = this.world = stage.createDiv({ cls: 'lk-world' + (mid && places.length > DENSE ? ' is-dense' : '') });
    Object.assign(this, { places, zones, heads });
    this.nodes = new Map(); // which circle belongs to which note
    this.inZone = null;
    // On a low screen the names of the zones between two notes do not fit below each other, so they stand on both sides in turn.
    if (second && zones.length * 30 > stage.clientHeight - 160) zones.forEach((z, i) => { z.dir = { x: i % 2 ? 1 : -1, y: 0 }; });
    if (zones.length) this.drawZones(world);
    const svg = heads.length && world.createSvg('svg', { cls: second ? ['lk-lines', 'is-pair'] : 'lk-lines', attr: { 'aria-hidden': 'true' } });
    for (const z of zones) { // the circles and lines of a zone stand together, so that they can step back as one
      if (svg) z.lines = svg.createSvg('g', { cls: 'lk-group' });
      z.circles = world.createDiv({ cls: 'lk-group' });
    }
    // Every circle here belongs to both notes, so a line for each one would say nothing. One ribbon leads to each zone, and is thicker when more is shared.
    this.frame = second && places.length && !zones.length ? svg.createSvg('rect', { cls: 'lk-frame', attr: { rx: 40 } }) : null;
    this.ribbons = !second || !places.length ? [] : (zones.length ? zones : [null]).flatMap(zone => heads.map(head => ({
      zone, head, el: (zone ? zone.lines : svg).createSvg('path', { cls: ['lk-ribbon', zone && this.plugin.settings.by === 'type' ? 'is-' + zone.key : 'is-group'], attr: { 'stroke-width': clamp(1.5 + 1.6 * Math.sqrt(zone ? zone.mine.length : places.length), 3, 12) } }),
    })));
    this.shapeRibbons();
    const tie = (p, head) => ({ head, el: (p.zone ? p.zone.lines : svg).createSvg('line', { cls: 'is-' + p.note.kind, attr: { x1: head.x, y1: head.y, x2: p.x, y2: p.y } }) });
    this.ranked = mid ? closest(places) : places;
    this.namedAt = 0;
    if (second) heads[1].lines = [tie(heads[1], heads[0])];
    for (const p of heads) this.drawNode(world, p, true);
    const near = new Set(mid ? this.ranked.slice(0, CLOSE) : []);
    const add = p => {
      p.lines = heads.map(head => tie(p, head));
      if (near.has(p)) for (const l of p.lines) l.el.classList.add('is-close');
      return this.drawNode(p.zone ? p.zone.circles : world, p, false);
    };
    // The best circles come first, and the page can be used while the others arrive.
    const later = this.play && places.length > 1 && (this.play === 'grow' || places.length > MANY) ? this.ranked.slice(1) : null;
    for (const p of later ? this.ranked.slice(0, 1) : places) add(p);
    if (text) box.createEl('p', { cls: 'lk-count', text });
    this.kindsEl = null;
    if (list && list.length) this.drawKinds(box, list);
    const low = box.createDiv({ cls: 'lk-low' });
    this.farEl = low.createEl('p', { cls: 'lk-far', text: mid ? tr('Only the closest names fit here. Point at a circle to see its name and why it is here.') : tr('Point at a circle to see its name, or zoom in.') });
    if (places.length > 1) this.drawFind(low);
    const zoom = box.createDiv({ cls: 'lk-zoom lore-joined is-tall is-square' });
    const button = (icon, label, act) => { const b = zoom.createEl('button', { attr: { 'aria-label': label } }); setIcon(b, icon); b.onclick = act; };
    const middle = by => () => this.zoom(by, stage.clientWidth / 2, stage.clientHeight / 2, true);
    button('plus', tr('Zoom in'), middle(1.35));
    button('minus', tr('Zoom out'), middle(1 / 1.35));
    button('maximize', tr('Show everything'), () => this.fitAll(true));
    this.listen(stage);
    this.fade();
    this.fitAll();
    if (this.lookAt) { this.move(this.lookAt); this.free = true; }
    this.lookAt = null;
    if (this.play) this.animate(world, stage, !!later);
    if (later) this.bringIn(world, later, add);
  }

  /** The reader points at a zone, or at a circle or the name in it: the other zones step back. Without a zone all are as before. */
  lookInto(zone) {
    if (this.inZone === zone) return;
    this.inZone = zone;
    for (const z of this.zones) for (const el of [z.path, z.name, z.lines, z.circles]) if (el) el.classList.toggle('is-away', !!zone && z !== zone);
  }

  /** The circles come one by one, the closest first. Many circles come faster, so that nobody has to wait for the last one. */
  bringIn(world, queue, add) {
    const win = world.ownerDocument.defaultView || window;
    const all = Math.min(queue.length * 40, this.play === 'grow' ? 1400 : 800);
    const mid = this.heads[0];
    const start = win.performance.now();
    let at = 0;
    for (const z of this.zones) { // a zone grows out of the middle, from its first circle to its last one
      const when = queue.flatMap((p, i) => p.zone === z ? [i / queue.length * all] : []);
      const from = when[0] || 0, mine = this.places.filter(p => p.zone === z);
      const root = this.heads.length === 1 ? mid : { x: mine.reduce((sum, p) => sum + p.x, 0) / mine.length, y: mine.reduce((sum, p) => sum + p.y, 0) / mine.length };
      z.path.style.transformOrigin = `${root.x}px ${root.y}px`;
      for (const el of [z.path, z.name]) {
        el.style.setProperty('--lk-late', `${Math.round(from)}ms`);
        el.style.setProperty('--lk-long', `${Math.round(clamp((when[when.length - 1] || 0) - from + 200, 400, 900))}ms`);
      }
    }
    world.addClass('is-arriving');
    const some = () => {
      if (this.world !== world) return; // the reader has gone on
      const now = win.performance.now(), due = Math.ceil(queue.length * Math.min(1, (now - start) / all));
      while (at < due && (win.performance.now() - now < 10 || world.ownerDocument.hidden)) {
        const p = queue[at++], el = add(p);
        if (!mid) continue;
        for (const part of [el, ...p.lines.map(l => l.el)]) { part.style.setProperty('--lk-dx', `${(mid.x - p.x) * .35}px`); part.style.setProperty('--lk-dy', `${(mid.y - p.y) * .35}px`); }
        for (const l of p.lines) l.el.style.transformOrigin = `${l.head.x}px ${l.head.y}px`;
      }
      if (at < queue.length) return void win.requestAnimationFrame(some);
      if (this.wanted) this.fade(); // a word that was typed meanwhile
      win.setTimeout(() => world.classList.remove('is-arriving'), 500);
    };
    win.requestAnimationFrame(some);
  }

  drawZones(world) {
    const { by } = this.plugin.settings;
    const svg = world.createSvg('svg', { cls: 'lk-zones', attr: { 'aria-hidden': 'true' } });
    for (const z of this.zones) {
      const cls = by === 'type' ? 'is-' + z.key : 'is-group';
      const [title, icon] = SPLITS[by][2][z.key];
      z.path = svg.createSvg('path', { cls: ['lk-zone', cls] }); // Obsidian takes no spaces here
      z.name = world.createDiv({ cls: 'lk-zone-name ' + cls, attr: { 'aria-hidden': 'true' } });
      setIcon(z.name.createSpan({ cls: 'lk-icon' }), icon);
      z.name.appendText(`${tr(title)} ${z.mine.length}`);
    }
    this.shapeZones();
  }

  /** Lays the outlines around the circles where they are now. The name sits at the outer end of its zone. */
  shapeZones() {
    outlines(this.places, this.zones, this.heads).forEach((lines, i) => {
      const z = this.zones[i];
      z.path.setAttribute('d', smooth(lines));
      const { x: dx, y: dy } = z.dir;
      const end = lines.flat().reduce((a, b) => (b.x * dx + b.y * dy > a.x * dx + a.y * dy ? b : a), lines[0] ? lines[0][0] : { x: 0, y: 0 });
      z.at = end;
      z.name.style.left = `${end.x}px`;
      z.name.style.top = `${end.y}px`;
      z.name.style.setProperty('--lk-sx', `${(dx * 50 - 50).toFixed(1)}%`);
      z.name.style.setProperty('--lk-sy', `${(dy * 50 - 50).toFixed(1)}%`);
    });
  }

  /** From each of two notes to each zone, or to the frame around all circles when there are no zones. */
  shapeRibbons() {
    const n = v => v.toFixed(1);
    if (this.frame) {
      const xs = this.places.map(p => p.x), ys = this.places.map(p => p.y), x = Math.min(...xs) - 70, y = Math.min(...ys) - 45;
      for (const [key, v] of Object.entries({ x, y, width: Math.max(...xs) + 70 - x, height: Math.max(...ys) + 85 - y })) this.frame.setAttribute(key, n(v));
    }
    for (const { zone, head, el } of this.ribbons) {
      const mine = zone ? this.places.filter(p => p.zone === zone) : this.places, side = head === this.heads[0] ? -1 : 1;
      const x = Math.max(...mine.map(p => p.x * side)) * side + side * (zone ? 40 : 70);
      const y = zone ? mine.reduce((sum, p) => sum + p.y, 0) / mine.length + 20 : head.y;
      const far = x - head.x; // it turns close to the note, and then runs straight, so that it does not cross the names of other zones
      el.setAttribute('d', `M${n(head.x)} ${n(head.y)}C${n(head.x + far * .06)} ${n(head.y + (y - head.y) * .8)} ${n(head.x + far * .12)} ${n(y)} ${n(head.x + far * .42)} ${n(y)}H${n(x)}`);
    }
  }

  /** The search on the map itself: circles without the word in their name fade. */
  drawFind(low) {
    const box = low.createDiv({ cls: 'lk-find' });
    setIcon(box.createSpan({ cls: 'lk-icon' }), 'search');
    const input = this.findEl = box.createEl('input', { type: 'search', attr: { placeholder: tr('Find on this map'), 'aria-label': tr('Find on this map'), spellcheck: 'false' } });
    input.value = this.wanted;
    this.hitsEl = box.createSpan({ cls: 'lk-soft', attr: { role: 'status' } });
    input.oninput = () => { this.wanted = input.value; this.fade(); };
    input.onkeydown = ev => {
      if (ev.isComposing) return;
      if (ev.key === 'Escape' && input.value) { ev.preventDefault(); input.value = this.wanted = ''; this.fade(); }
      const first = ev.key === 'Enter' && this.world.querySelector('.lk-node.is-hit');
      if (first) first.focus({ preventScroll: true });
    };
  }

  fade() {
    const word = this.findEl ? plainKey(this.wanted) : '';
    const fitting = new Set(word ? findNamed(this.places, word, p => p.note.names).map(x => x.item) : []);
    let hits = 0;
    for (const [el, p] of this.nodes) {
      if (this.heads.includes(p)) continue;
      const hit = fitting.has(p);
      if (hit) hits++;
      el.classList.toggle('is-hit', hit);
      for (const part of [el, ...(p.lines || []).map(l => l.el)]) part.classList.toggle('is-faded', !!word && !hit);
    }
    this.world.toggleClass('has-few', hits > 0 && hits <= 12); // few enough to show their names from far away
    if (this.findEl) this.hitsEl.setText(word ? tr('{0} of {1}', hits, this.places.length) : '');
  }

  /** The menu of a circle, under the right mouse button. */
  menu(ev, p, el) {
    ev.preventDefault();
    const { note } = p;
    const menu = new Menu();
    const item = (title, icon, act) => menu.addItem(i => i.setTitle(title).setIcon(icon).onClick(act));
    const now = this.all.get(this.picked);
    if (now && note !== now && note.path !== this.pair) item(tr('What connects {0} and {1}', nameOf(now), nameOf(note)), 'git-compare', () => this.pick(this.picked, note.path));
    if (note !== now || this.pair) item(tr('Go to this circle'), 'locate', () => this.pick(note.path));
    item(tr('Open the note'), 'file-text', () => this.app.workspace.openLinkText(note.path, '', 'tab'));
    this.plugin.markItems(menu, note.path, note.fm);
    const r = el.getBoundingClientRect();
    if (ev.clientX || ev.clientY) menu.showAtMouseEvent(ev);
    else menu.showAtPosition({ x: r.left, y: r.bottom }); // opened with the keyboard
  }

  /** A new map grows out of its middle. The same circles in another order glide to their new places. */
  animate(world, stage, oneByOne) {
    const { before, startAt } = this;
    const end = this.at;
    const mid = this.heads[0] || { x: 0, y: 0 };
    if (!oneByOne) for (const [el, p] of this.nodes) {
      const from = before ? before.spots.get(p.note.path) : this.heads.length ? mid : p;
      const late = before ? 0 : Math.min(Math.hypot(p.x - mid.x, p.y - mid.y) * .25, 220);
      for (const part of [el, ...(p.lines || []).map(l => l.el)]) {
        part.style.setProperty('--lk-dx', `${(from || p).x - p.x}px`);
        part.style.setProperty('--lk-dy', `${(from || p).y - p.y}px`);
        part.style.setProperty('--lk-late', `${Math.round(late)}ms`);
        part.classList.toggle('is-new', !from);
      }
      for (const l of p.lines || []) l.el.style.transformOrigin = `${l.head.x}px ${l.head.y}px`;
    }
    const name = before ? 'is-shifting' : 'is-growing';
    world.addClass(name);
    this.main.addClass(name);
    window.setTimeout(() => { world.classList.remove(name); if (this.world === world || !this.world) this.main.classList.remove(name); }, 800);
    const r = stage.getBoundingClientRect();
    const start = before ? before.at : startAt && this.heads.length ? { k: end.k, x: startAt.x - r.left - mid.x * end.k, y: startAt.y - r.top - mid.y * end.k } : null;
    this.startAt = null;
    if (!start) return;
    this.move(start);
    void world.offsetWidth; // the browser has to see the start first
    this.move(end, true, this.free ? null : this.shifts); // the names stand as they did in the whole map
  }

  /** Puts a circle somewhere else, with its lines and its zone. Only for the map on the screen. */
  put(p, el, x, y) {
    Object.assign(p, { x, y });
    this.moved.set(p.note.path, { x, y });
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    const end = (line, n) => { line.setAttribute('x' + n, x); line.setAttribute('y' + n, y); };
    for (const l of p.lines || []) end(l.el, 2);
    if (this.heads.includes(p)) for (const other of this.nodes.values()) for (const l of other.lines || []) if (l.head === p) end(l.el, 1);
    if (this.ribbons.length) this.shapeRibbons();
    if (this.zones.length && !this.shaping) this.shaping = window.requestAnimationFrame(() => { this.shaping = 0; if (this.zones.length && this.world) this.shapeZones(); });
  }

  drawNode(world, p, mid) {
    const { note } = p;
    const b = world.createEl('button', { cls: `lk-node is-${note.kind}${mid ? ' is-picked' : ''}`, attr: { 'aria-label': `${nameOf(note)}, ${tr(KINDS[note.kind][0])}` } });
    this.nodes.set(b, p);
    b.style.left = `${p.x}px`;
    b.style.top = `${p.y}px`;
    setIcon(b.createSpan({ cls: 'lk-dot' }), KINDS[note.kind][1]);
    // A small sign on the circle: a mark, or a character you can meet in a game.
    const marks = marksOf(note.fm);
    const sign = marks.length ? MARKS[marks[0]] : ['wakfu', 'dofus'].some(g => metIn(g)(note) === 'met') && [MET.met[1], MET.met[0]];
    if (sign) {
      setIcon(b.createSpan({ cls: 'lk-sign' + (marks.length ? ' is-mark' : '') }), sign[0]);
      b.setAttr('aria-label', `${b.getAttribute('aria-label')}, ${(marks.length ? marks.map(m => MARKS[m][1]) : [sign[1]]).map(t => tr(t)).join(', ')}`);
    }
    const label = b.createSpan({ cls: 'lk-label', text: nameOf(note) });
    // Found by another name: say which one, or the reader wonders why it is here.
    if (p.as && p.as !== nameOf(note) && !fitNames([nameOf(note)], this.word, p.loose)) label.createSpan({ cls: 'lk-as', text: p.as });
    b.onclick = () => { if (!this.dragged) this.pick(note.path); };
    b.oncontextmenu = ev => this.menu(ev, p, b);
    b.onmouseenter = b.onfocus = () => this.light(p, true);
    b.onmouseleave = b.onblur = () => this.light(p, false);
    if (this.fits && this.fits.has(p)) { b.addClass('is-named'); b.setAttribute('data-side', this.fits.get(p)); }
    return b;
  }

  /** While the reader points at a circle, its lines stand out and its name says why it is here. */
  light(p, on) {
    const why = on && this.whys.get(p.note.path);
    const el = why && !this.heads.includes(p) && [...this.nodes].find(([, q]) => q === p)[0].querySelector('.lk-label');
    if (el && !el.querySelector('.lk-hint')) for (const text of why) el.createSpan({ cls: 'lk-hint', text });
    for (const l of p.lines || []) l.el.classList.toggle('is-on', on);
  }

  drawKinds(box, list) {
    const row = this.kindsEl = box.createDiv({ cls: 'lk-kinds', attr: { role: 'group', 'aria-label': tr('Show or hide a kind') } });
    const count = kind => list.filter(c => c.note.kind === kind).length;
    const here = Object.keys(KINDS).filter(count);
    // Too many buttons would cover the map, so the smallest kinds wait behind one more button. A hidden kind always shows.
    const main = here.length > FEW + 1 ? [...here].sort((a, b) => count(b) - count(a)).slice(0, FEW) : here;
    const late = here.filter(k => !main.includes(k) && !this.hidden.has(k));
    for (const kind of here) {
      if (late.includes(kind) && !this.allKinds) continue;
      const b = row.createEl('button', { cls: 'is-' + kind, attr: { 'aria-pressed': String(!this.hidden.has(kind)), 'data-kind': kind } });
      setIcon(b.createSpan({ cls: 'lk-icon' }), KINDS[kind][1]);
      b.appendText(`${tr(KINDS[kind][0])} ${count(kind)}`);
      b.onclick = () => {
        if (!this.hidden.delete(kind)) this.hidden.add(kind);
        if (this.plugin.settings.zones) this.moved.clear(); // the zones find new places
        const top = this.main.querySelector('.lk-side').scrollTop;
        this.draw('shift');
        this.main.querySelector('.lk-side').scrollTop = top;
        const again = this.main.querySelector(`.lk-kinds [data-kind="${kind}"]`) || this.main.querySelector('.lk-more');
        if (again) again.focus();
      };
    }
    if (!late.length) return;
    const more = row.createEl('button', { cls: 'lk-more', text: this.allKinds ? tr('Fewer') : tr('More: {0}', late.length), attr: { 'aria-expanded': String(!!this.allKinds) } });
    more.onclick = () => {
      this.allKinds = !this.allKinds;
      row.remove();
      this.drawKinds(box, list);
      this.kindsEl.querySelector('.lk-more').focus();
    };
  }

  drawSide(note, list) {
    const side = this.main.createDiv({ cls: 'lk-side', attr: { role: 'region', 'aria-label': tr('Details') } });
    const { fm } = note;
    this.drawTurn(side, tr('Connections: {0}', list.length));
    side.createEl('h2', { text: nameOf(note) });
    const kind = side.createEl('p', { cls: 'lk-soft lk-kind is-' + note.kind });
    setIcon(kind.createSpan({ cls: 'lk-icon' }), KINDS[note.kind][1]);
    kind.appendText(tr(KINDS[note.kind][0]));
    if (plain(fm.summary)) side.createEl('p', { text: plain(fm.summary) });
    for (const m of marksOf(fm)) {
      const line = side.createEl('p', { cls: 'lk-mark' });
      setIcon(line.createSpan({ cls: 'lk-icon' }), MARKS[m][0]);
      if (m !== 'not canon') { line.appendText(tr(MARKS[m][1])); continue; }
      // Readers must see who says so, or an opinion looks like a fact.
      const words = line.createSpan();
      words.appendText(asText(fm.mark_by) === 'official' ? tr('Not canon, says an official source') : tr('Not canon, but only an opinion'));
      words.createSpan({ cls: 'lk-why lk-soft', text: plain(fm.mark_reason) || tr('No reason given') });
    }
    const open = side.createEl('button', { cls: 'lk-main-btn', text: tr('Open the note') });
    open.onclick = ev => this.app.workspace.openLinkText(note.path, '', ev.ctrlKey || ev.metaKey ? 'split' : 'tab');
    const way = side.createEl('button', { cls: 'lk-to-way' });
    setIcon(way.createSpan({ cls: 'lk-icon' }), 'waypoints');
    way.createSpan({ text: tr('Find the way to another name') });
    way.onclick = () => this.openWay(note.path);
    this.seeIn(side, note.path, note.path, nameOf(note));
    const also = note.names.filter(n => fold(n) !== fold(nameOf(note)));
    const [era, when, seen] = [fm.era, fm.when, fm.first_seen].map(plain);
    const person = metIn('wakfu')(note) !== 'none';
    const met = game => tr(MET[metIn(game)(note)][0]);
    const facts = [also.length && tr('Also called: {0}', also.join(', ')), era && tr('Era: {0}', era), when && tr('When: {0}', when), seen && tr('First seen in: {0}', seen), person && tr('In WAKFU: {0}', met('wakfu')), person && tr('In DOFUS: {0}', met('dofus'))].filter(Boolean);
    const info = side.createDiv({ cls: 'lk-facts lk-soft' });
    for (const text of facts) info.createEl('p', { text });
    side.createEl('h3', { text: tr('Connections: {0}', list.length) });
    if (!list.length) side.createEl('p', { cls: 'lk-soft', text: tr('Nothing is connected to this note yet.') });
    this.drawList(side, list);
  }

  /** On a phone the map and the list take turns. Only a narrow page shows this button. */
  drawTurn(side, text) {
    const b = side.createEl('button', { cls: 'lk-turn' });
    const say = () => {
      b.empty();
      setIcon(b.createSpan({ cls: 'lk-icon' }), this.asList ? 'waypoints' : 'list');
      b.createSpan({ text: this.asList ? tr('Back to the map') : text });
    };
    say();
    b.onclick = () => {
      this.asList = !this.asList;
      this.main.toggleClass('is-list', this.asList);
      say();
      side.scrollTop = 0;
      if (!this.asList) this.fitAll();
    };
  }

  /** Two notes are compared: who they are, and what they share. */
  drawPairSide(note, second, list) {
    const side = this.main.createDiv({ cls: 'lk-side', attr: { role: 'region', 'aria-label': tr('Details') } });
    this.drawTurn(side, tr('Shared connections: {0}', list.length));
    side.createEl('h2', { text: tr('{0} and {1}', nameOf(note), nameOf(second)) });
    this.seeIn(side, '', note.path + '\n' + second.path, tr('{0} and {1}', nameOf(note), nameOf(second)));
    side.createEl('button', { cls: 'lk-to-way', text: tr('The way between two names') }).onclick = () => this.openWay(note.path, second.path);
    side.createEl('h3', { text: tr('Why they belong together') });
    this.whyEl = side.createDiv({ cls: 'lk-reasons' });
    if (!note.near.has(second.path)) this.whyEl.createEl('p', { cls: 'lk-soft', text: tr('Neither note names the other.') });
    const facts = side.createDiv({ cls: 'lk-facts' });
    for (const n of [note, second]) {
      facts.createEl('p').createEl('button', { cls: 'lk-name', text: nameOf(n), attr: { 'data-lore': n.path } }).onclick = () => this.pick(n.path);
      if (plain(n.fm.summary)) facts.createEl('p', { cls: 'lk-soft', text: plain(n.fm.summary) });
    }
    side.createEl('h3', { text: tr('Shared connections: {0}', list.length) });
    if (!list.length) side.createEl('p', { cls: 'lk-soft', text: tr('No other note is linked to both.') });
    this.drawList(side, list);
  }

  /** The connections as a list: the closest first, then one part for each kind. The reasons come right after, see explain. */
  drawList(side, list) {
    const rows = this.rows = []; // each line of the list, with the connection it is about
    const row = (ul, c) => {
      const li = ul.createEl('li');
      const head = li.createDiv({ cls: 'lk-row-head' });
      head.createEl('button', { cls: 'lk-name', text: nameOf(c.note), attr: { 'data-lore': c.note.path } }).onclick = () => this.pick(c.note.path);
      if (!this.pair) {
        const label = tr('What connects {0} and {1}', nameOf(this.all.get(this.picked)), nameOf(c.note));
        const b = head.createEl('button', { cls: 'lk-both', attr: { 'aria-label': label } });
        setIcon(b, 'git-compare');
        b.onclick = () => this.pick(this.picked, c.note.path);
      }
      rows.push({ li, c });
    };
    const many = list.length > CLOSE + 4;
    if (many) {
      side.createEl('h3', { text: tr('The closest') });
      const ul = side.createEl('ul', { cls: 'lk-near' });
      for (const c of closest(list.filter(c => !this.hidden.has(c.note.kind))).slice(0, CLOSE)) row(ul, c);
      side.createEl('h3', { text: tr('All connections') });
    }
    for (const k in KINDS) {
      const mine = list.filter(c => c.note.kind === k);
      if (!mine.length) continue;
      const part = side.createEl('details', { cls: 'lk-part' });
      part.open = !this.hidden.has(k) && (!many || this.unfolded.has(k));
      part.ontoggle = () => { if (many && !this.hidden.has(k)) this.unfolded[part.open ? 'add' : 'delete'](k); };
      const head = part.createEl('summary');
      setIcon(head.createSpan({ cls: 'lk-icon is-' + k }), KINDS[k][1]);
      head.appendText(`${tr(KINDS[k][0])} (${mine.length})`);
      const ul = part.createEl('ul');
      for (const c of mine) row(ul, c);
    }
    if (lang !== 'en') side.createEl('p', { cls: 'lk-soft lk-foot', text: tr('The notes themselves are in English.') });
  }

  /** The words of a note. Read once, and again only after a change in the notes. */
  async textOf(path) {
    if (this.texts.has(path)) return;
    const file = this.app.vault.getFileByPath(path);
    this.texts.set(path, file ? await this.app.vault.cachedRead(file) : '');
  }

  /** Reads the notes on the map and says why each one is connected. The map is already there, so nobody waits for this. */
  async explain(note, second, list) {
    const { world, rows, whyEl, found } = this;
    this.whys = new Map();
    const heads = second ? [note, second] : [note];
    await Promise.all([...heads, ...list.map(c => c.note)].map(n => this.textOf(n.path)));
    if (this.world !== world || !this.all) return; // the reader has gone on
    const find = (link, from) => {
      const key = from + '\n' + link;
      if (!found.has(key)) { const file = this.app.metadataCache.getFirstLinkpathDest(link, from); found.set(key, file ? file.path : ''); }
      return found.get(key);
    };
    const why = (a, b) => reasons(a, b, this.texts.get(a.path), this.texts.get(b.path), find);
    const write = (box, r, start = '') => {
      const p = box.createEl('p', { cls: 'lk-because' });
      if (start) p.createEl('strong', { text: start + ' ' });
      p.appendText(r.text);
      if (r.reported) p.createSpan({ cls: 'lk-told', text: tr('Reported'), attr: { title: tr('Told by a wiki or the press') } });
      return p;
    };
    const plainOne = (a, b) => ({ text: tr('Only named in the note: {0}', nameOf(a.to.has(b.path) ? a : b)) });
    for (const { note: other } of list) this.whys.set(other.path, heads.map(h => ({ r: why(h, other)[0] || plainOne(h, other), h })));
    for (const { li, c } of rows) for (const { r, h } of this.whys.get(c.note.path)) write(li, r, second ? nameOf(h) + ':' : '');
    for (const [path, said] of this.whys) this.whys.set(path, said.map(({ r, h }) => (second ? nameOf(h) + ': ' : '') + r.text));
    if (!second || !note.near.has(second.path)) return;
    const all = why(note, second).slice(0, 6);
    if (!all.length) write(whyEl, plainOne(note, second));
    for (const r of all) write(whyEl, r).createSpan({ cls: 'lk-from lk-soft', text: tr('From the note: {0}', nameOf(r.from)) });
  }

  /* ---- moving around the map ---- */

  move(at, glide = false, shifts = null) {
    this.at = at;
    if (!this.world) return;
    if (shifts || this.namedAt !== at.k) this.spreadNames(at.k, shifts);
    this.gliding = glide && this.moves();
    this.world.toggleClass('is-gliding', this.gliding);
    window.clearTimeout(this.glideEnd);
    const { world } = this;
    if (this.gliding) this.glideEnd = window.setTimeout(() => { this.gliding = false; world.classList.remove('is-gliding'); }, 460);
    this.world.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.k})`;
    this.world.style.setProperty('--lk-back', String(1 / at.k)); // names of far circles are shown at full size
    this.world.toggleClass('is-far', at.k < NAMES_FROM);
    this.farEl.toggleClass('is-on', at.k < NAMES_FROM);
    if (at.k < NAMES_FROM) this.nameClosest(at.k);
    this.namedAt = at.k;
  }

  /** The names of the zones step aside for each other. */
  spreadNames(k, shifts) {
    const boxes = this.zones.map(({ at, dir, name }) => nameBox({ at, dir, w: name.offsetWidth, h: name.offsetHeight }, k));
    (shifts || spread(boxes)).forEach(({ x, y }, i) => {
      const { name } = this.zones[i], [left, top, right, bottom] = boxes[i];
      this.zones[i].box = [left + x, top + y, right + x, bottom + y];
      name.style.setProperty('--lk-mx', `${x.toFixed(1)}px`);
      name.style.setProperty('--lk-my', `${y.toFixed(1)}px`);
    });
  }

  /** On a small map only some names fit. The closest ones get theirs. */
  nameClosest(k) {
    if (this.namedAt === k) return;
    const heads = this.heads.flatMap(p => { // the big circle, and the name under it
      const x = p.x * k, y = p.y * k, half = Math.min(nameOf(p.note).length * 8 + 8, 150) / 2;
      return [[x - 31 * k, y - 31 * k, x + 31 * k, y + 31 * k], [x - half, y + 31 * k, x + half, y + 34 * k + 20]];
    });
    const fits = this.fits = namesThatFit(this.ranked, k, [...heads, ...this.zones.map(z => z.box)]);
    for (const [el, p] of this.nodes) {
      el.classList.toggle('is-named', fits.has(p));
      if (fits.has(p)) el.setAttribute('data-side', fits.get(p));
    }
  }

  zoom(by, x, y, glide = false) {
    const { at } = this;
    const k = clamp(at.k * by, Math.min(FAR, this.whole || FAR), BIG); // never smaller than the whole map
    this.free = true;
    this.move({ k, x: x - (x - at.x) * k / at.k, y: y - (y - at.y) * k / at.k }, glide);
  }

  fitAll(glide = false) {
    this.free = false;
    const { clientWidth: w, clientHeight: h } = this.stage;
    const top = this.kindsEl ? this.kindsEl.offsetHeight + 24 : 52;
    // The kinds, the count and the hint lie over the edges, so they keep some room.
    const heads = this.heads.map(p => ({ at: { x: p.x, y: p.y + 31 }, dir: { x: 0, y: 1 }, w: Math.min(nameOf(p.note).length * 8 + 8, 150), h: 34 })); // their names need room too
    const names = [...heads, ...this.zones.map(({ at, dir, name }) => ({ at, dir, w: name.offsetWidth, h: name.offsetHeight }))];
    const v = fitNamed([...this.places, ...this.heads], names, Math.max(w - 16, 50), k => Math.max(h - top - (k < NAMES_FROM ? 100 : 56), 50));
    this.whole = v.k;
    this.shifts = v.shifts.slice(heads.length);
    this.namedAt = 0;
    this.move({ k: v.k, x: v.x + 8, y: v.y + top }, glide, this.shifts);
  }

  listen(stage) {
    const down = new Map();
    let gone = 0;
    let held = null; // the circle under the left button: { p, el, spot, x, y }
    const letGo = () => {
      if (!held) return;
      held.el.classList.remove('is-held');
      this.light(held.p, false);
      if (this.dragged) held.el.blur();
      held = null;
    };
    const spot = ev => { const r = stage.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
    stage.addEventListener('wheel', ev => { ev.preventDefault(); const p = spot(ev); this.zoom(Math.exp(-clamp(ev.deltaY * (ev.deltaMode ? 30 : 1), -120, 120) * .0022), p.x, p.y); }, { passive: false });
    stage.onmousedown = ev => { if (ev.button === 1) ev.preventDefault(); }; // no scroll sign under the middle button
    stage.onpointerdown = ev => {
      this.finger = ev.pointerType === 'touch';
      if (ev.button > 1) return; // the middle button always moves the map, the left one moves a circle or the map
      letGo(); // a second finger means zoom
      if (!down.size) {
        gone = 0;
        this.dragged = false;
        const el = ev.button === 0 && ev.target.closest('.lk-node');
        const p = el && this.nodes.get(el);
        if (p) held = { p, el, spot: spot(ev), x: p.x, y: p.y };
      }
      down.set(ev.pointerId, spot(ev));
    };
    stage.onpointermove = ev => {
      const was = down.get(ev.pointerId);
      if (!was) return;
      const now = spot(ev);
      const other = [...down].find(([id]) => id !== ev.pointerId);
      down.set(ev.pointerId, now);
      gone += Math.hypot(now.x - was.x, now.y - was.y);
      if (gone < 5 && !other) return;
      if (!this.dragged) { this.dragged = true; stage.addClass('is-moving'); }
      if (!stage.hasPointerCapture(ev.pointerId)) stage.setPointerCapture(ev.pointerId);
      if (other) { // two fingers
        const o = other[1];
        const far = Math.hypot(was.x - o.x, was.y - o.y) || 1;
        this.zoom(Math.hypot(now.x - o.x, now.y - o.y) / far, (now.x + o.x) / 2, (now.y + o.y) / 2);
      } else if (held) {
        held.el.classList.add('is-held');
        this.light(held.p, true);
        this.put(held.p, held.el, held.x + (now.x - held.spot.x) / this.at.k, held.y + (now.y - held.spot.y) / this.at.k);
      } else { this.free = true; this.move({ ...this.at, x: this.at.x + now.x - was.x, y: this.at.y + now.y - was.y }); }
    };
    // With a mouse: the zone under it stands out. A short wait, so that nothing blinks on the way from one zone to the next.
    let next = null, soon = 0;
    const into = zone => {
      if (zone === next) return;
      next = zone;
      window.clearTimeout(soon);
      soon = window.setTimeout(() => { if (this.stage === stage) this.lookInto(next); }, zone ? 60 : 160);
    };
    stage.addEventListener('pointermove', ev => {
      if (this.zones.length < 2 || ev.pointerType === 'touch' || ev.buttons || this.world.classList.contains('is-arriving')) return;
      const el = ev.target.closest('.lk-node, .lk-zone, .lk-zone-name');
      const p = el && this.nodes.get(el);
      into(p ? p.zone || null : el && this.zones.find(z => z.path === el || z.name === el) || null);
    });
    stage.onpointerleave = () => into(null);
    stage.onpointerup = stage.onpointercancel = ev => {
      down.delete(ev.pointerId);
      if (down.size) return;
      letGo();
      stage.removeClass('is-moving');
      window.setTimeout(() => { this.dragged = false; }, 0); // the click comes first
    };
    // A finger is wider than a small circle: the first tap comes closer, and later the nearest circle counts.
    stage.addEventListener('click', ev => {
      if (!this.finger || this.dragged || ev.target.closest('.lk-label')) return;
      const p = spot(ev), { k, x, y } = this.at;
      if (40 * k < 22) { ev.stopPropagation(); this.free = true; this.zoom(28 / (40 * k), p.x, p.y, true); return; }
      if (ev.target.closest('.lk-node')) return;
      const far = q => Math.hypot(x + q.x * k - p.x, y + q.y * k - p.y);
      const near = [...this.nodes.values()].reduce((a, q) => !a || far(q) < far(a) ? q : a, null);
      if (near && far(near) < 28) this.pick(near.note.path);
    }, true);
    // The keyboard: a circle that gets the focus comes into view.
    stage.onfocusin = ev => {
      stage.scrollTop = stage.scrollLeft = 0;
      const b = ev.target.closest('.lk-node');
      if (!b || down.size || this.gliding) return;
      const s = stage.getBoundingClientRect(), r = b.querySelector('.lk-dot').getBoundingClientRect();
      const dx = Math.max(s.left + 40 - r.left, 0) || Math.min(s.right - 40 - r.right, 0);
      const dy = Math.max(s.top + 60 - r.top, 0) || Math.min(s.bottom - 60 - r.bottom, 0);
      if (dx || dy) this.move({ ...this.at, x: this.at.x + dx, y: this.at.y + dy }, true);
    };
    stage.onkeydown = ev => {
      if (ev.altKey) return;
      const by = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[ev.key];
      if (by) { this.free = true; this.move({ ...this.at, x: this.at.x + by[0], y: this.at.y + by[1] }, true); }
      else if (ev.key === '+' || ev.key === '=') this.zoom(1.35, stage.clientWidth / 2, stage.clientHeight / 2, true);
      else if (ev.key === '-') this.zoom(1 / 1.35, stage.clientWidth / 2, stage.clientHeight / 2, true);
      else if (ev.key === '0') this.fitAll(true);
      else return;
      ev.preventDefault();
    };
  }

  onResize() {
    if (!this.all) return;
    if (this.stale && this.contentEl.isShown()) return this.refresh();
    if (this.stage && !this.free) this.fitAll();
    if (this.tour) this.placeTour();
  }

  /* ---- Show me around: a few short steps ---- */

  restore(home) { Object.assign(this, { word: home.word, picked: home.picked, pair: home.pair, way: home.way, wanted: home.wanted, hidden: home.hidden, moved: home.moved, lookAt: home.at }); this.input.value = home.word; }

  startTour() {
    this.asList = false;
    const $ = sel => () => this.contentEl.querySelector(sel);
    const star = [...this.all.values()].find(n => n.name === STARTS[0]) || [...this.all.values()].sort((a, b) => b.near.size - a.near.size)[0];
    if (!star) return;
    const show = (word, picked) => () => { this.word = this.input.value = word; this.picked = picked; this.way = null; this.pair = this.wanted = ''; this.hidden = new Set(); this.moved = new Map(); this.draw(); };
    const home = this.now();
    this.showSettings(false);
    const steps = [
      [show(nameOf(star), ''), () => this.input, tr('Search for a name'), tr('Every circle is a note with your word in its name.')],
      [show(nameOf(star), star.path), $('.lk-stage'), tr('Only what is connected'), this.contentEl.clientWidth <= 640 ? tr('The chosen note is in the middle. Tap another circle to go there. If the circles are small, the first tap comes closer. One finger moves the map, two fingers zoom.') : tr('The chosen note is in the middle. Click another circle to go there. Drag a circle to move it, drag the empty space to move the map, and zoom with the wheel. Right-click a circle to open its menu.')],
      [show(nameOf(star), star.path), $('.lk-kinds'), tr('Too many circles?'), tr('Click a kind to hide it. Click again to bring it back. The box at the bottom left fades every circle without your word.')],
      [show(nameOf(star), star.path), $('.lk-side'), tr('Read more here'), this.contentEl.clientWidth <= 640 ? tr('Here you read what the note is about. The button above it opens the whole list of connections, with the reason for each. The same button brings the map back.') : tr('This side tells you what the note is about. Below you see the closest connections and why they are there. The small button beside a name shows every reason.')],
      [show(nameOf(star), star.path), $('.lk-set-btn'), tr('Your own view'), tr('Here you can switch zones and animations on or off.')],
    ];
    this.tour = { steps, at: 0, home };
    this.bar.inert = this.main.inert = true; // the keyboard stays with the tour
    this.showStep();
  }

  showStep() {
    const { steps, at } = this.tour;
    this.app.workspace.trigger('lore-tour'); // Lore Home shows a stop button while a tour runs
    const [prepare, , title, text] = steps[at];
    prepare();
    const el = this.tourEl;
    const from = this.spotEl && this.spotEl.isConnected ? this.spotEl.style.cssText : '';
    el.empty();
    el.show();
    this.spotEl = el.createDiv({ cls: 'lk-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'lk-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lk-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lk-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lk-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lk-row' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lk-main-btn', text: last ? tr('Start exploring') : tr('Next') });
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
    // Beside a tall part when there is room, so the text does not cover it.
    const left = top === low && x1 > w + gap ? x1 - w - gap : (x1 + x2 - w) / 2;
    Object.assign(this.bubbleEl.style, { left: `${clamp(left, 8, Math.max(8, root.width - w - 8))}px`, top: `${top}px` });
  }

  endTour() {
    this.restore(this.tour.home);
    this.tour = null;
    this.app.workspace.trigger('lore-tour');
    this.tourEl.empty();
    this.tourEl.hide();
    this.bar.inert = this.main.inert = false;
    if (!this.all) this.read();
    else this.sound(); // the game may have changed while the tour ran
    this.draw();
    this.aroundBtn.focus();
  }
}

/** Asks who says that a note is not canon, and why. Without a reason nothing is saved. */
class WhyModal extends Modal {
  constructor(app, done) { super(app); this.done = done; }

  onOpen() {
    const { contentEl } = this;
    contentEl.addClass('lore-connections', 'lk-ask');
    contentEl.createEl('h2', { text: tr('Why is it not canon?') });
    let by = 'opinion';
    const row = contentEl.createDiv({ cls: 'lk-row', attr: { role: 'group' } });
    const choice = (key, text) => {
      const b = row.createEl('button', { text, attr: { 'aria-pressed': String(by === key) } });
      b.onclick = () => { by = key; for (const x of row.children) x.setAttribute('aria-pressed', String(x === b)); };
    };
    choice('opinion', tr('It is my opinion'));
    choice('official', tr('An official source says so'));
    const field = contentEl.createEl('textarea', { attr: { rows: '3', 'aria-label': tr('Say where you read it, or why you think so.'), placeholder: tr('Say where you read it, or why you think so.') } });
    const end = contentEl.createDiv('lk-row');
    const save = end.createEl('button', { cls: 'lk-main-btn', text: tr('Save') });
    save.disabled = true;
    field.oninput = () => { save.disabled = !field.value.trim(); };
    save.onclick = () => { this.done(by, field.value.trim().replace(/\s+/g, ' ')); this.close(); };
    end.createEl('button', { text: tr('Cancel') }).onclick = () => this.close();
    field.focus();
  }

  onClose() { this.contentEl.empty(); }
}

class LoreConnections extends Plugin {
  async onload() {
    readLang(this.app);
    this.settings = readSettings(this.app);
    this.registerView(VIEW, leaf => new ConnectionsView(leaf, this));
    this.registerEvent(this.app.workspace.on('lore-language', code => this.speak(code)));
    this.registerEvent(this.app.workspace.on('lore-game', () => { for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.all) { leaf.view.read(); leaf.view.draw(); } }));
    this.addRibbonIcon('waypoints', tr('Open lore connections'), () => this.open());
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => { // the same marks in the menu of any lore note
      const seen = this.app.metadataCache.getFileCache(file);
      if (seen && seen.frontmatter && seen.frontmatter.type) this.markItems(menu, file.path, seen.frontmatter);
    }));
    this.registerEvent(this.app.workspace.on('lore-light', () => { for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.changed) leaf.view.changed('animate'); }));
    this.addCommand({ id: 'open', name: tr('Open lore connections'), callback: () => this.open() });
  }

  /** Lines in a menu that put a mark on a note or take it off. The mark is written into the note itself. */
  markItems(menu, path, fm) {
    if (!this.app.fileManager) return; // on the website the notes can only be read
    const has = marksOf(fm);
    for (const m in MARKS) {
      const on = has.includes(m);
      menu.addItem(i => i.setTitle(tr(MARKS[m][on ? 3 : 2])).setIcon(MARKS[m][0]).onClick(() => {
        if (m === 'not canon' && !on) new WhyModal(this.app, (by, reason) => this.setMark(path, m, true, { mark_by: by, mark_reason: reason })).open();
        else this.setMark(path, m, !on);
      }));
    }
  }

  async setMark(path, mark, on, why = {}) {
    const file = this.app.vault.getFileByPath(path);
    if (!file) return;
    await this.app.fileManager.processFrontMatter(file, fm => {
      const rest = asList(fm.mark).filter(m => m !== mark);
      const now = on ? [...rest, mark] : rest;
      if (now.length) fm.mark = now;
      else delete fm.mark;
      if (mark === 'not canon') for (const k of ['mark_by', 'mark_reason']) { if (on) fm[k] = why[k]; else delete fm[k]; }
    });
  }

  /** A setting was switched. It is kept on this device. */
  change(key, value) {
    this.settings[key] = value;
    if (this.app.saveLocalStorage) this.app.saveLocalStorage('lore-connections-settings', this.settings);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.changed) leaf.view.changed(key);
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
    if (leaf.view.stale && leaf.view.ready) leaf.view.refresh(); // the notes changed while this tab was hidden
  }
}

module.exports = LoreConnections;
module.exports.logic = logic;

});
