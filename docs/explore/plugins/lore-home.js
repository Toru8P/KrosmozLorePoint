loreSite.plugin('lore-home', (require, module) => {
'use strict';
/*
 * Lore Home for the KrosmozLorePoint vault.
 *
 * The start page of the vault: it opens when Obsidian starts or the last tab is closed, and leads to everything. It also keeps the buttons on the
 * left side short and always in the same order. Everything on the page is read live from the notes. This plugin holds no lore, never changes a
 * note or a setting of Obsidian, and never goes online. It saves its two settings and the language you picked, on this device,
 * and your bookmarks in data.json beside this file, which git leaves out.
 * It also draws the row under the cards of the other lore plugins: the same thing elsewhere, the way back, the bookmark.
 */
const obsidian = require('obsidian');
const { Plugin, PluginSettingTab, Setting, Notice, ItemView, Modal, Menu, Platform, debounce, setIcon } = obsidian;

const VIEW = 'lore-home';
const ICON = 'house';
const OPEN = 'Open the home page';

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
  'Guide': ['Guide', 'Гайд'],
  'Mini-games': ['Mini-jeux', 'Мини-игры'],
  'Open the guide': ['Ouvrir le guide', 'Открыть гайд'],
  'Open the mini-games': ['Ouvrir les mini-jeux', 'Открыть мини-игры'],
  'New here? The guide shows what everything is for.': ['Première visite ? Le guide montre à quoi tout sert.', 'Вы здесь впервые? Гайд покажет, что для чего нужно.'],
  'What is KrosmozLorePoint?': ['Qu\'est-ce que KrosmozLorePoint ?', 'Что такое KrosmozLorePoint?'],
  'A place to read, search and check the lore of WAKFU, DOFUS, Waven and the other works of Ankama. Fans make it. It is not an official site.': ['Un endroit pour lire, chercher et vérifier le lore de WAKFU, DOFUS, Waven et des autres œuvres d\'Ankama. Il est fait par des fans et n\'est pas officiel.', 'Здесь можно читать лор WAKFU, DOFUS, Waven и других произведений Ankama, искать в нём и проверять его. Проект делают фанаты, он не официальный.'],
  'Every person, place, event or thing has its own note. A note is a list of facts, and each fact says where we know it from.': ['Chaque personnage, lieu, événement ou objet a sa note. Une note est une liste de faits, et chaque fait dit d\'où nous le tenons.', 'У каждого персонажа, места, события или предмета есть своя заметка. Она состоит из фактов, и у каждого факта указано, откуда он известен.'],
  'The plugins show the same notes in different ways: as a timeline, a map, a calendar and so on.': ['Les plugins montrent ces mêmes notes de plusieurs façons : en chronologie, en carte, en calendrier, etc.', 'Плагины показывают одни и те же заметки по-разному: хронологией, картой, календарём и так далее.'],
  'Where are we now?': ['Où en sommes-nous ?', 'Что сейчас с проектом?'],
  'Obsidian is the heart of this project, and most of our work goes there. The online pages are something we are trying out beside it.': ['Obsidian est au cœur du projet, et c\'est là que va l\'essentiel de notre travail. Les pages en ligne sont un essai, à côté.', 'Главное в проекте — Obsidian, и больше всего мы работаем над ним. Онлайн-страницы — это пока проба.'],
  'Where we go from here is still open. We are finding our way as we go, so things may change, and your ideas are welcome.': ['La suite n\'est pas encore décidée. Nous cherchons notre chemin en avançant : les choses peuvent changer, et vos idées sont les bienvenues.', 'Куда двигаться дальше, ещё не решено. Мы ищем свой путь по ходу дела, так что многое может измениться, и ваши идеи нам пригодятся.'],
  'What would you like to do?': ['Que voulez-vous faire ?', 'Что вы хотите сделать?'],
  'Open': ['Ouvrir', 'Открыть'],
  'Animated guide': ['Guide animé', 'Гайд с анимацией'],
  'Look someone or something up': ['Chercher un nom', 'Найти имя или название'],
  'One search for all notes. It knows English, French and Russian names, forgives small mistakes and also looks inside the facts.': ['Une seule recherche pour toutes les notes. Elle connaît les noms anglais, français et russes, pardonne les petites erreurs et cherche aussi dans les faits.', 'Один поиск по всем заметкам. Он знает английские, французские и русские имена, прощает мелкие ошибки и ищет ещё и в самих фактах.'],
  'Follow the story': ['Suivre l\'histoire', 'Проследить историю'],
  'All events in order, from the beginning of the world. You can also follow the life of one character.': ['Tous les événements dans l\'ordre, depuis le début du monde. Vous pouvez aussi suivre la vie d\'un personnage.', 'Все события по порядку, от начала мира. Можно проследить и судьбу одного персонажа.'],
  'See where things happened': ['Voir où cela s\'est passé', 'Увидеть, где это было'],
  'The maps of the games. Click a place to read what happened there and who has to do with it.': ['Les cartes des jeux. Cliquez sur un lieu pour lire ce qui s\'y est passé et qui y est lié.', 'Карты из игр. Нажмите на место и прочитайте, что там произошло и кто с ним связан.'],
  'Puzzle over open questions': ['Réfléchir aux questions ouvertes', 'Поломать голову над загадками'],
  'What nobody knows yet, and where sources tell different stories. You see both sides and decide for yourself.': ['Ce que personne ne sait encore, et ce que les sources racontent différemment. Vous voyez les deux versions et jugez vous-même.', 'То, чего ещё никто не знает, и то, о чём источники рассказывают по-разному. Сравните версии и решите сами.'],
  'Find out what day it is': ['Savoir quel jour on est', 'Узнать, какой сегодня день'],
  'Feasts, birthdays and old events for each day in the World of Twelve.': ['Fêtes, anniversaires et événements anciens pour chaque jour du Monde des Douze.', 'Праздники, дни рождения и давние события на каждый день Мира Двенадцати.'],
  'See who belongs together': ['Voir qui est lié à qui', 'Увидеть, кто с кем связан'],
  'Type a name and see everything connected to it, or find the way from one name to another.': ['Tapez un nom et voyez tout ce qui y est lié, ou trouvez le chemin d\'un nom à un autre.', 'Введите имя и увидите всё, что с ним связано. Или найдите путь от одного имени к другому.'],
  'Read the quests as a story': ['Lire les quêtes comme une histoire', 'Читать квесты как историю'],
  'Why each quest starts, what you are asked to do, what you get and what comes next.': ['Pourquoi chaque quête commence, ce qu\'on vous demande, ce que vous recevez et la suite.', 'С чего начинается каждый квест, о чём вас просят, что вы получите и что будет дальше.'],
  'Find a game, series or book': ['Trouver un jeu, une série ou un livre', 'Найти игру, сериал или книгу'],
  'Tell us something': ['Nous dire quelque chose', 'Рассказать нам о чём-то'],
  'A mistake, something new, a question or a translation. You pick from lists, and the form on GitHub is filled in for you.': ['Une erreur, une nouveauté, une question ou une traduction. Vous choisissez dans des listes, et le formulaire sur GitHub est rempli pour vous.', 'Ошибка, новые сведения, вопрос или перевод. Вы выбираете из списков, а форма на GitHub заполняется за вас.'],
  'Every work the lore comes from: when it came out, who made it and which notes use it.': ['Toutes les œuvres d\'où vient le lore : leur date de sortie, leurs auteurs et les notes qui s\'en servent.', 'Все произведения, из которых взят лор: когда вышли, кто их создал и в каких заметках они использованы.'],
  'Just have fun': ['Simplement s\'amuser', 'Просто развлечься'],
  'Guess a character, choose your favourite, or watch a life go by.': ['Devinez un personnage, choisissez votre favori ou regardez une vie défiler.', 'Угадайте персонажа, выберите любимого или посмотрите историю жизни одного из героев.'],
  'Good to know': ['Bon à savoir', 'Полезно знать'],
  'Only one game': ['Un seul jeu', 'Только одна игра'],
  'Pick WAKFU, DOFUS or Waven on the home page, and every plugin shows only that game.': ['Choisissez WAKFU, DOFUS ou Waven sur l\'accueil, et chaque plugin ne montre que ce jeu.', 'Выберите на главной WAKFU, DOFUS или Waven, и все плагины покажут только эту игру.'],
  'From one plugin to the next': ['D\'un plugin à l\'autre', 'Из плагина в плагин'],
  'Under a name you find "See it in". It shows the same person or event in another plugin, and "Back to" brings you back.': ['Sous un nom se trouve « Voir dans ». Il montre le même personnage ou événement dans un autre plugin, et « Retour à » vous ramène.', 'Под именем есть строка «Показать в разделе». Она откроет того же персонажа или то же событие в другом плагине, а рядом появится кнопка, чтобы вернуться.'],
  'No spoilers': ['Sans spoilers', 'Без спойлеров'],
  'Tell the home page how far you have watched the Wakfu series, and later parts stay hidden.': ['Dites sur l\'accueil où vous en êtes dans la série Wakfu, et la suite reste cachée.', 'Укажите на главной, докуда вы досмотрели сериал «Вакфу», и всё, что дальше, будет скрыто.'],
  'Easier to read': ['Lire plus facilement', 'Чтобы было легче читать'],
  '"Aa" is a font for readers with dyslexia. The sun and moon switch between light and dark. Light mode on the home page leaves out big movements.': ['« Aa » est une police pour les lecteurs dyslexiques. Le soleil et la lune passent du clair au sombre. Le mode léger, sur l\'accueil, retire les grands mouvements.', '«Aa» включает шрифт для людей с дислексией. Солнце с луной переключают светлую и тёмную тему. Лёгкий режим на главной убирает крупную анимацию.'],
  'Keep what you like': ['Garder ce qui vous plaît', 'Сохранить интересное'],
  'Bookmark a card and find it again on the home page. Only you can see your bookmarks.': ['Mettez une carte en favori et retrouvez-la sur l\'accueil. Vous seul voyez vos favoris.', 'Добавьте карточку в закладки, и она появится на главной. Свои закладки видите только вы.'],
  'Show it to friends': ['Montrer à des amis', 'Показать друзьям'],
  '"Share" copies a link, a picture or a text. You choose what goes in: the character, the summary or one fact.': ['« Partager » copie un lien, une image ou un texte. Vous choisissez ce qu\'on y voit : le personnage, le résumé ou un fait.', 'Кнопка «Поделиться» копирует ссылку, картинку или текст. Вы сами решаете, что там будет: персонаж, краткое описание или один из фактов.'],
  'Lost on a page?': ['Perdu sur une page ?', 'Не понимаете, что на странице?'],
  '"Show me around" explains the page you are on in a few short steps. The same button stops the tour.': ['« Visite guidée » explique la page où vous êtes en quelques étapes. Le même bouton arrête la visite.', '«Экскурсия» за несколько шагов объяснит страницу, которую вы открыли. Закончить её можно той же кнопкой.'],
  'Can I trust a fact?': ['Puis-je me fier à un fait ?', 'Можно ли верить факту?'],
  'Each fact says how sure it is:': ['Chaque fait dit à quel point il est sûr :', 'У каждого факта указано, насколько он надёжен:'],
  'We read it in something Ankama published.': ['Nous l\'avons lu dans une œuvre publiée par Ankama.', 'Мы прочитали это в том, что издала сама Ankama.'],
  'Someone from Ankama said it, for example in an interview.': ['Quelqu\'un d\'Ankama l\'a dit, par exemple dans une interview.', 'Это сказал кто-то из Ankama, например в интервью.'],
  'We have not checked the original yet.': ['Nous n\'avons pas encore vérifié l\'original.', 'С оригиналом мы это ещё не сверяли.'],
  'Theories and opinions of fans. They are kept apart from the facts.': ['Des théories et avis de fans, rangés à part des faits.', 'Теории и мнения фанатов. Они хранятся отдельно от фактов.'],
  'If nobody knows, the note says "Unknown". We do not guess.': ['Si personne ne sait, la note dit « Unknown » (inconnu). Nous ne devinons pas.', 'Если ответа никто не знает, в заметке стоит «Unknown» (неизвестно). Мы не гадаем.'],
  'Anyone can help. Found a mistake? Press the three dots beside a fact, and a form opens with the fact already in it.': ['Tout le monde peut aider. Une erreur ? Appuyez sur les trois points à côté d\'un fait : un formulaire s\'ouvre avec le fait déjà rempli.', 'Помочь может каждый. Нашли ошибку? Нажмите на три точки рядом с фактом, и откроется форма, где этот факт уже указан.'],
  'More guides': ['Autres guides', 'Другие гайды'],
  'Every plugin step by step, with moving examples, in your browser': ['Chaque plugin pas à pas, avec des exemples animés, dans votre navigateur', 'Каждый плагин шаг за шагом, с живыми примерами, в браузере'],
  'Tour of the home page': ['Visite de l\'accueil', 'Экскурсия по главной'],
  'The start page in five short steps': ['La page de départ en cinq étapes', 'Главная страница за пять коротких шагов'],
  'Four small games about the characters. Your best results stay on this device.': ['Quatre petits jeux sur les personnages. Vos meilleurs résultats restent sur cet appareil.', 'Четыре небольшие игры о персонажах. Лучшие результаты хранятся только на этом устройстве.'],
  'Back to the mini-games': ['Retour aux mini-jeux', 'К мини-играм'],
  'Start with what you want': ['Partez de votre envie', 'Начните с того, что вам нужно'],
  'Each card says what a part of the project is for. "Open" brings you there.': ['Chaque carte dit à quoi sert une partie du projet. « Ouvrir » vous y mène.', 'Каждая карточка рассказывает, для чего нужна та или иная часть проекта. «Открыть» приведёт вас туда.'],
  'See how it works': ['Voir comment ça marche', 'Посмотрите, как это работает'],
  '"Show me around" opens the plugin and explains it. The animated guide shows more examples in your browser.': ['« Visite guidée » ouvre le plugin et l\'explique. Le guide animé montre d\'autres exemples dans votre navigateur.', '«Экскурсия» откроет плагин и всё в нём объяснит. В гайде с анимацией, который откроется в браузере, примеров больше.'],
  'Help on every page': ['De l\'aide sur chaque page', 'Подсказки для всех страниц'],
  'These things work everywhere, not only in one plugin.': ['Tout ceci marche partout, pas seulement dans un plugin.', 'Это работает везде, а не только в одном плагине.'],
  'Pick a game to play': ['Choisissez un jeu', 'Выберите, во что поиграть'],
  'A card starts the game. The line at its end shows your best result.': ['Une carte lance le jeu. Sa dernière ligne montre votre meilleur résultat.', 'Нажмите на карточку, и игра начнётся. Внизу на ней виден ваш лучший результат.'],
  'Characters from one game?': ['Les personnages d\'un seul jeu ?', 'Персонажи только из одной игры?'],
  'Pick WAKFU, DOFUS or Waven here, and only its characters take part.': ['Choisissez WAKFU, DOFUS ou Waven ici, et seuls ses personnages participent.', 'Выберите здесь WAKFU, DOFUS или Waven, и в играх останутся только её персонажи.'],
  'Where to start': ['Par où commencer', 'С чего начать'],
  'Open "Where to start"': ['Ouvrir « Par où commencer »', 'Открыть «С чего начать»'],
  'Know what to watch first': ['Savoir quoi regarder en premier', 'Узнать, что смотреть сначала'],
  'The series, films, comics and webtoons in an order that is easy to follow. Five ways to look at it.': ['Les séries, films, BD et webtoons dans un ordre facile à suivre. Cinq façons de le voir.', 'Сериалы, фильмы, комиксы и вебтуны в удобном порядке. Его можно посмотреть в пяти видах.'],
  'What should I watch or read first?': ['Que regarder ou lire en premier ?', 'Что смотреть или читать сначала?'],
  'Begin with Wakfu or with Dofus. Press a title to open its note.': ['Commencez par Wakfu ou par Dofus. Cliquez sur un titre pour ouvrir sa note.', 'Начните с «Вакфу» или с «Дофуса». Нажмите на название, чтобы открыть заметку.'],
  'Show as': ['Afficher en', 'Вид'],
  'Trail': ['Sentier', 'Тропа'],
  'Night sky': ['Ciel étoilé', 'Ночное небо'],
  'Metro': ['Métro', 'Схема метро'],
  'One at a time': ['Une par une', 'По одному'],
  'Questions': ['Questions', 'Два вопроса'],
  'Start here': ['Commencez ici', 'Начните здесь'],
  'Or start here': ['Ou commencez ici', 'Или начните здесь'],
  'Goes with': ['Va avec', 'Связано с'],
  'before or after': ['avant ou après', 'до или после'],
  'Wakfu, season 1': ['Wakfu, saison 1', 'Вакфу, 1 сезон'],
  'Wakfu, season 2': ['Wakfu, saison 2', 'Вакфу, 2 сезон'],
  'Wakfu, season 3': ['Wakfu, saison 3', 'Вакфу, 3 сезон'],
  'Wakfu, season 4': ['Wakfu, saison 4', 'Вакфу, 4 сезон'],
  'Wakfu, season 5': ['Wakfu, saison 5', 'Вакфу, 5 сезон'],
  'Shak Shaka': ['Wakfu Shak Shaka', 'Шак Шака'],
  'Mini-Wakfu': ['Mini Wakfu', 'Мини-Вакфу'],
  'Goultard the Barbarian': ['Goultard le Barbare', 'Голтард Варвар'],
  'Noximilien the Watchmaker': ['Noximilien l\'horloger', 'Ноксимильен Часовщик'],
  'Ogrest, the Legend': ['Ogrest, la légende', 'Огрест, легенда'],
  'Wakfu Heroes': ['Wakfu Heroes', 'Герои Вакфу'],
  'Remington': ['Remington', 'Ремингтон'],
  'Maskemane': ['Maskemane', 'Маскеман'],
  'Wakfu (manga)': ['Wakfu (manga)', 'Вакфу (манга)'],
  'The Quest for the Six Eliatrope Dofus': ['La quête des six Dofus Eliatropes', 'В поисках шести дофусов'],
  'Six Eliatrope Dofus': ['Six Dofus Eliatropes', 'Шесть дофусов'],
  'Oropo: Battle for the Eliacube': ['Oropo, Bataille pour l\'Éliacube', 'Оропо: Битва за Элиакуб'],
  'Wakfu: The Great Wave': ['Wakfu : La Grande Vague', 'Вакфу: Великая Волна'],
  'The Great Wave': ['La Grande Vague', 'Великая Волна'],
  'The Treasures of Kerubim': ['Aux trésors de Kerubim', 'Сокровища Керуба'],
  'Dofus, Book 1: Julith': ['Dofus, livre I : Julith', 'Дофус – Книга 1: Джулит'],
  'Welsh & Shedar': ['Welsh & Shedar', 'Уэлш и Шедар'],
  'The Last Adventure of Count Lance Dur': ['La Dernière Aventure du Comte Lance Dur', 'Ланс Дур'],
  'Lance Dur': ['Lance Dur', 'Ланс Дур'],
  'Cire Momore': ['Cire Momore', 'Cire Momore'],
  'Tales from Externam': ['Les Contes d\'Externam', 'Les Contes d\'Externam'],
  'Dofus Monster 1: The Soft Oak': ['Dofus Monster 1 : Chêne Mou', 'Монстры Дофус 1: Мягкий Дуб'],
  'The Soft Oak': ['Chêne Mou', 'Мягкий Дуб'],
  'Series · 2008 · 26 episodes': ['Série · 2008 · 26 épisodes', 'Сериал · 2008 · 26 серий'],
  'Comic': ['BD', 'Комикс'],
  'Very short episodes · a joke, not serious lore': ['Épisodes très courts · une parodie, pas du vrai lore', 'Очень короткие серии · это шутка, а не настоящий лор'],
  'Short film · 2007': ['Court métrage · 2007', 'Короткий фильм · 2007'],
  'Special episode · 2010': ['Épisode spécial · 2010', 'Спецвыпуск · 2010'],
  'Special · 2011 · 45 minutes': ['Épisode spécial · 2011 · 45 minutes', 'Спецвыпуск · 2011 · 45 минут'],
  'Comics · from 2010': ['BD · depuis 2010', 'Комиксы · с 2010'],
  'Series · 2011 · 26 episodes': ['Série · 2011 · 26 épisodes', 'Сериал · 2011 · 26 серий'],
  'Comics · 2011': ['BD · 2011', 'Комиксы · 2011'],
  'Manga · from 2012 · 5 volumes': ['Manga · depuis 2012 · 5 tomes', 'Манга · с 2012 · 5 томов'],
  'Three specials · 2014': ['Trois épisodes spéciaux · 2014', 'Три спецвыпуска · 2014'],
  'Series · 2017 · 13 episodes': ['Série · 2017 · 13 épisodes', 'Сериал · 2017 · 13 серий'],
  'Special · 2023': ['Épisode spécial · 2023', 'Спецвыпуск · 2023'],
  'Series · 2024 · 13 episodes': ['Série · 2024 · 13 épisodes', 'Сериал · 2024 · 13 серий'],
  'Series · not out yet': ['Série · pas encore sortie', 'Сериал · ещё не вышел'],
  'Webtoon and manga · from 2024': ['Webtoon et manga · depuis 2024', 'Вебтун и манга · с 2024'],
  'Series · 2013 · 52 episodes': ['Série · 2013 · 52 épisodes', 'Сериал · 2013 · 52 серии'],
  'Film · 2016 · 108 minutes': ['Film · 2016 · 108 minutes', 'Фильм · 2016 · 108 минут'],
  'Series · 2026 · 12 episodes': ['Série · 2026 · 12 épisodes', 'Сериал · 2026 · 12 серий'],
  'Series · 2023 · 7 episodes': ['Série · 2023 · 7 épisodes', 'Сериал · 2023 · 7 серий'],
  'Webtoon · 2023': ['Webtoon · 2023', 'Вебтун · 2023'],
  'Webtoon · since 2025': ['Webtoon · depuis 2025', 'Вебтун · с 2025'],
  'Comic · 2007': ['BD · 2007', 'Комикс · 2007'],
  'The Soft Oak is also in season 1.': ['Chêne Mou apparaît aussi dans la saison 1.', 'Мягкий Дуб есть и в 1 сезоне.'],
  'One of the tales needs The Soft Oak.': ['Un des contes demande d\'avoir lu Chêne Mou.', 'Чтобы понять один из рассказов, нужен «Мягкий Дуб».'],
  'One of the tales needs season 2.': ['Un des contes demande d\'avoir vu la saison 2.', 'Чтобы понять один из рассказов, нужен 2 сезон.'],
  'Linked, in any order.': ['Liés, dans n\'importe quel ordre.', 'Связаны, порядок не важен.'],
  'Probably linked.': ['Probablement liés.', 'Вероятно, связаны.'],
  'Kerubim first: the cat comes back in these specials.': ['Kerubim d\'abord : le chat revient dans ces épisodes spéciaux.', 'Сначала «Сокровища Керуба»: этот кот появляется и в спецвыпусках.'],
  'Linked with each other.': ['Liés entre eux.', 'Связаны друг с другом.'],
  'The Great Wave is easier to follow after it.': ['La Grande Vague est plus facile à suivre après.', 'После этого сериала «Великая Волна» понятнее.'],
  'Wakfu': ['Wakfu', 'Вакфу'],
  'Dofus': ['Dofus', 'Дофус'],
  'Dofus Monster': ['Dofus Monster', 'Монстры Дофус'],
  'You can follow the main story without Dofus.': ['On peut suivre l\'histoire principale sans Dofus.', 'Главную историю можно понять и без «Дофуса».'],
  'Stands on its own. Watch it before, after or in between Wakfu.': ['Se suffit à lui-même. À voir avant, après ou pendant Wakfu.', 'Отдельная история. Её можно смотреть до «Вакфу», после или вперемешку.'],
  'Stands on its own. Cire Momore can come before or after the series, but before the tales.': ['Se suffit à lui-même. Cire Momore peut venir avant ou après la série, mais avant les contes.', 'Отдельная история. Cire Momore можно читать до сериала или после, но раньше рассказов.'],
  'A comic on its own, linked with two other stories.': ['Une BD à part, liée à deux autres histoires.', 'Отдельный комикс, связанный с двумя другими историями.'],
  'Seen Dofus yet?': ['Vous avez déjà vu Dofus ?', 'Уже видели «Дофус»?'],
  'Seen all of Dofus?': ['Vous avez vu tout Dofus ?', 'Посмотрели весь «Дофус»?'],
  'Watch {0} before number 12. Kerubim, the cat, comes back there.': ['Regardez {0} avant le numéro 12. Kerubim, le chat, y revient.', 'Перед номером 12 посмотрите {0}. Там снова появится кот Керуб.'],
  'Number 17 is easier to follow after {0}. It is also linked with {1}, and probably with {2}.': ['Le numéro 17 est plus facile à suivre après {0}. Il est aussi lié à {1}, et sans doute à {2}.', 'Номер 17 понятнее, если сначала посмотреть {0}. Ещё он связан с {1} и, вероятно, с {2}.'],
  'First {0}': ['D\'abord {0}', 'Сначала {0}'],
  'Change here for Dofus': ['Changez ici pour Dofus', 'Пересадка на «Дофус»'],
  'Change here for the rest of Dofus': ['Changez ici pour la suite de Dofus', 'Пересадка на остальной «Дофус»'],
  'Next: {0}': ['Ensuite : {0}', 'Дальше: {0}'],
  'a hint about Dofus': ['un conseil sur Dofus', 'подсказка про «Дофус»'],
  'This is the end of this story.': ['C\'est la fin de cette histoire.', 'На этом история заканчивается.'],
  'Return to: {0}': ['Revenir à : {0}', 'Вернуться: {0}'],
  'Open the note': ['Ouvrir la note', 'Открыть заметку'],
  'Where do you want to begin?': ['Par quoi voulez-vous commencer ?', 'С чего хотите начать?'],
  'Yugo and his friends': ['Yugo et ses amis', 'Юго и его друзья'],
  'Kerubim and his shop of treasures': ['Kerubim et sa boutique aux trésors', 'Керуб и его лавка сокровищ'],
  'What do you like?': ['Qu\'aimez-vous ?', 'Что вам нравится?'],
  'Watching and reading': ['Regarder et lire', 'Смотреть и читать'],
  'Series, films, comics and manga': ['Séries, films, BD et mangas', 'Сериалы, фильмы, комиксы и манга'],
  'Only watching': ['Seulement regarder', 'Только смотреть'],
  'No comics, no manga': ['Ni BD, ni manga', 'Без комиксов и манги'],
  'Your list: {0} works': ['Votre liste : {0} œuvres', 'Ваш список, всего: {0}'],
  'Here, because Kerubim, the cat, comes back in the next one': ['Ici, car Kerubim, le chat, revient dans la suivante', 'Стоит здесь, потому что кот Керуб появится в следующем пункте'],
  'Here, because it makes the next one easier to follow': ['Ici, car la suivante est plus facile à comprendre après', 'Стоит здесь, потому что после этого следующий пункт понятнее'],
  'On the side, whenever you like': ['À côté, quand vous voulez', 'Отдельно, в любое время'],
  'What to watch and read first in the stories of Wakfu and Dofus.': ['Que regarder et lire en premier dans les histoires de Wakfu et Dofus.', 'Что смотреть и читать сначала в историях «Вакфу» и «Дофуса».'],
  'My list: {0} works. It begins with {1}.': ['Ma liste : {0} œuvres. Elle commence par {1}.', 'Мой список, всего: {0}. Первый пункт: {1}.'],
  'Five ways to see the order': ['Cinq façons de voir l\'ordre', 'Пять видов одного порядка'],
  'Trail and Night sky show the way, Metro is a plain list, and Questions makes a list for you.': ['Sentier et Ciel étoilé montrent le chemin, Métro est une simple liste, et Questions fait une liste pour vous.', '«Тропа» и «Ночное небо» показывают путь, «Схема метро» — простой список, а «Два вопроса» составят список для вас.'],
  'Follow the numbers': ['Suivez les numéros', 'Идите по номерам'],
  'A title opens its note. The small buttons beside it show what else goes with it.': ['Un titre ouvre sa note. Les petits boutons à côté montrent ce qui va avec.', 'Название открывает заметку. Кнопки рядом показывают, что ещё с этим связано.'],
  'Show it to a friend': ['Montrez-le à quelqu\'un', 'Покажите друзьям'],
  '"Share" gives you a link to this view, a picture of the map, or the whole list as text.': ['« Partager » donne un lien vers cette vue, une image de la carte ou toute la liste en texte.', 'Кнопка «Поделиться» даёт ссылку на этот вид, картинку с картой или весь список текстом.'],
  'Are you still watching the Wakfu series?': ['Vous regardez encore la série Wakfu ?', 'Ещё смотрите сериал «Вакфу»?'],
  'Tell us how far you are, and what comes later is hidden behind small doors. You can open each one yourself.': ['Dites où vous en êtes : la suite se cache derrière de petites portes, que vous pouvez ouvrir une à une.', 'Скажите, докуда вы досмотрели, и всё, что будет дальше, спрячется за маленькими дверцами. Каждую можно открыть.'],
  'How far have you watched?': ['Jusqu\'où avez-vous regardé ?', 'Докуда вы досмотрели?'],
  'Show everything': ['Tout montrer', 'Показывать всё'],
  'Not started': ['Pas commencé', 'Ещё не начинали'],
  'Season {0}': ['Saison {0}', '{0}-й сезон'],
  'The specials': ['Les épisodes spéciaux', 'Спецвыпуски'],
  'Later parts are hidden now. Not every fact names its season, so something may still slip through.': ['La suite est cachée. Tous les faits n\'indiquent pas leur saison : quelque chose peut encore passer.', 'Дальнейшее скрыто. Не у каждого факта указан сезон, поэтому что-то может проскочить.'],
  'Hidden: season {0}': ['Caché : saison {0}', 'Скрыто: {0}-й сезон'],
  'Hidden: the specials after season 2': ['Caché : les épisodes spéciaux après la saison 2', 'Скрыто: спецвыпуски после 2-го сезона'],
  'Show': ['Montrer', 'Показать'],
  'Slow computer or phone?': ['Ordinateur ou téléphone lent ?', 'Компьютер или телефон тормозит?'],
  'Light mode leaves out the big movements. Everything else stays the same.': ['Le mode léger supprime les grandes animations. Tout le reste ne change pas.', 'Лёгкий режим убирает большие анимации. Всё остальное остаётся как было.'],
  'Light mode': ['Mode léger', 'Лёгкий режим'],
  'Sources disagree: {0}': ['Sources en désaccord : {0}', 'Разные версии: {0}'],
  'We know why they differ. The note of this question explains it.': ['On sait pourquoi elles diffèrent. La note de cette question l\'explique.', 'Известно, почему версии расходятся. Объяснение есть в заметке об этом вопросе.'],
  'Version A': ['Version A', 'Версия A'],
  'Version B': ['Version B', 'Версия B'],
  'Official answer: {0}': ['Réponse officielle : {0}', 'Официальный ответ: {0}'],
  'Compare them in Lore Mysteries': ['Les comparer dans Mystères du lore', 'Сравнить в «Загадках лора»'],
  'Read this note: {0}': ['Lire cette note : {0}', 'Читать заметку: {0}'],
  'English original': ['Original en anglais', 'Английский оригинал'],
  'Help to translate': ['Aider à traduire', 'Помочь с переводом'],
  'This note is not in your language yet.': ['Cette note n\'existe pas encore en français.', 'Этой заметки пока нет на русском.'],
  'Notes in other languages': ['Notes dans d\'autres langues', 'Заметки на других языках'],
  'Play this life ({0} events)': ['Revivre cette vie ({0} événements)', 'Смотреть историю жизни (событий: {0})'],
  'A life on the timeline': ['Une vie sur la chronologie', 'История жизни персонажа'],
  'Not a name, but a question?': ['Pas un nom, mais une question ?', 'Ищете не имя, а ответ?'],
  'Look inside the facts, for example for "immortal" or "prophecy".': ['Cherchez dans les faits eux-mêmes, par exemple « immortal » ou « prophecy » (en anglais).', 'Ищите прямо в фактах, например immortal или prophecy (слова вводятся на английском).'],
  'Search the facts': ['Chercher dans les faits', 'Поиск по фактам'],
  'What is still missing': ['Ce qui manque encore', 'Чего ещё не хватает'],
  'A word in a fact, such as immortal': ['Un mot d\'un fait, par exemple immortal', 'Слово из факта, например immortal'],
  'The facts could not be read. Check your connection, then try again.': ['Les faits n\'ont pas pu être lus. Vérifiez votre connexion, puis réessayez.', 'Не удалось загрузить факты. Проверьте интернет и попробуйте ещё раз.'],
  'Looking through the facts…': ['Lecture des faits…', 'Загружаем факты…'],
  'Every fact': ['Tous les faits', 'Все факты'],
  'Only official': ['Officiels seulement', 'Только официальные'],
  'Known or not': ['Connu ou non', 'С пробелами и без'],
  'Without a reason': ['Sans raison connue', 'Причина неизвестна'],
  'Without a date': ['Sans date', 'Дата неизвестна'],
  'Without a person': ['Sans auteur connu', 'Неизвестно, кто это сделал'],
  'What it is about': ['Sujet', 'О чём'],
  'About everything': ['Tous les sujets', 'Обо всём'],
  'No fact is written like this. These have: {0}': ['Aucun fait ne s\'écrit ainsi. Voici ceux qui contiennent : {0}', 'Точно таких слов в фактах нет. Показаны факты со словами: {0}'],
  'The facts are in English. Names work in every language, other words only in English.': ['Les faits sont en anglais. Les noms marchent dans chaque langue, les autres mots seulement en anglais.', 'Факты записаны на английском. Имена можно вводить и по-русски, остальные слова только по-английски.'],
  'Do you know the answer to one of these? Press "I know this", and a form opens with the fact already in it.': ['Vous connaissez une des réponses ? Cliquez sur « Je le sais » : un formulaire s\'ouvre, avec le fait déjà rempli.', 'Знаете ответ? Нажмите «Я знаю», и откроется форма, где факт уже указан.'],
  'More open questions stand in Lore Mysteries.': ['D\'autres questions ouvertes se trouvent dans Mystères du lore.', 'Другие открытые вопросы собраны в «Загадках лора».'],
  'I know this': ['Je le sais', 'Я знаю'],
  'No fact fits all of these filters.': ['Aucun fait ne correspond à tous ces filtres.', 'Нет фактов, которые подходят под все фильтры.'],
  'No fact has these words. Try one word less, or another word for the same thing.': ['Aucun fait ne contient ces mots. Essayez avec un mot de moins, ou un synonyme.', 'Фактов с такими словами нет. Уберите одно слово или попробуйте синоним.'],
  'Remove the filters': ['Retirer les filtres', 'Сбросить фильтры'],
  'Facts with these words: {0}': ['Faits avec ces mots : {0}', 'Факты с этими словами: {0}'],
  'Show all {0} facts': ['Afficher les {0} faits', 'Показать все факты ({0})'],
  'Show everything that was found': ['Afficher tous les résultats', 'Показать всё найденное'],
  'Names: {0}': ['Noms : {0}', 'Имена и названия: {0}'],
  'No note has a name like this, but these facts have the words.': ['Aucune note n\'a un nom semblable, mais ces faits contiennent ces mots.', 'Заметки с таким именем нет, но эти слова встречаются в фактах.'],
  'Nothing has this name or these words.': ['Rien ne porte ce nom ni ne contient ces mots.', 'Ни в именах, ни в фактах ничего не нашлось.'],
  'Here you search the words of every fact. Each one says how sure it is and opens in its note.': ['Ici, vous cherchez dans les mots de chaque fait. Chacun indique sa fiabilité et s\'ouvre dans sa note.', 'Здесь можно искать по словам в каждом факте. У факта указано, насколько он точен, а нажатие откроет его в заметке.'],
  'Fact {0}: copy or correct': ['Fait {0} : copier ou corriger', 'Факт {0}: скопировать или исправить'],
  'Copy this fact': ['Copier ce fait', 'Скопировать факт'],
  'Report a mistake': ['Signaler une erreur', 'Сообщить об ошибке'],
  'I know the reason': ['Je connais la raison', 'Я знаю причину'],
  'I know the date': ['Je connais la date', 'Я знаю дату'],
  'I know the person': ['Je sais qui c\'est', 'Я знаю, кто это'],
  'The fact is copied, with a link to it.': ['Le fait est copié, avec un lien vers lui.', 'Факт и ссылка на него скопированы.'],
  'More facts: {0}': ['Autres faits : {0}', 'Ещё фактов: {0}'],
  'Show this fact in its note': ['Voir ce fait dans sa note', 'Показать этот факт в заметке'],
  '{0}, fact {1}': ['{0}, fait {1}', '{0}, факт {1}'],
  'The note says: {0}': ['La note dit : {0}', 'В заметке сказано: {0}'],
  'Still missing:': ['Il manque encore :', 'Не хватает:'],
  'What I know:': ['Ce que je sais :', 'Что я знаю:'],
  'What should change:': ['Ce qu\'il faut changer :', 'Что нужно исправить:'],
  'The reason': ['La raison', 'причина'],
  'The date': ['La date', 'дата'],
  'The person': ['Qui l\'a fait', 'кто это сделал'],
  'Two enter, one stays. Who wins?': ['Deux entrent, un seul reste. Qui gagne ?', 'Двое на арене, останется один. Кто победит?'],
  'The one you choose stays. The other does not come back in this round.': ['Celui que vous choisissez reste. L\'autre ne revient pas pendant cette manche.', 'Тот, кого вы выбрали, остаётся. Второй в этом раунде больше не появится.'],
  'Champion of the round: {0}!': ['Champion de la manche : {0} !', 'Чемпион раунда: {0}!'],
  'Share my champion': ['Partager mon champion', 'Поделиться чемпионом'],
  'My champion in "Choose one" is {0}, chosen over {1}. Who is yours?': ['Mon champion à « Choisissez-en un » : {0}, plutôt que {1}. Et le vôtre ?', 'Игра «Выберите одного». Мой чемпион: {0}, а не {1}. А ваш?'],
  '{0} more': ['{0} autres', 'ещё {0}'],
  'Somebody shared their choices with you.': ['Quelqu\'un partage ses choix avec vous.', 'С вами поделились своим выбором.'],
  'Their champion: {0}': ['Champion : {0}', 'Чемпион: {0}'],
  'Their choice: {0}, not {1}': ['Son choix : {0} plutôt que {1}', 'Выбор: {0}, а не {1}'],
  'Their choices': ['Ses choix', 'Весь выбор по порядку'],
  'Play my own round': ['Jouer ma propre manche', 'Начать свой раунд'],
  'Go on with my round': ['Reprendre ma manche', 'Продолжить свой раунд'],
  'Choose between these two': ['Choisir entre ces deux-là', 'Выбрать из этих двоих'],
  'The choices in this link do not fit our notes any more. Here is the game itself.': ['Les choix de ce lien ne correspondent plus à nos notes. Voici le jeu.', 'Выбор из этой ссылки больше не подходит к нашим заметкам. Вот сама игра.'],
  'Share this match': ['Partager ce duel', 'Поделиться этой дуэлью'],
  'In "Choose one" I took {0} over {1}. Who would you pick?': ['À « Choisissez-en un », j\'ai pris {0} plutôt que {1}. Et vous ?', 'Игра «Выберите одного». Мой выбор: {0}, а не {1}. А ваш?'],
  'Your choices': ['Vos choix', 'Ваш выбор по порядку'],
  'Each choice of this round will stand here.': ['Chaque choix de cette manche apparaîtra ici.', 'Здесь появится каждый ваш выбор в этом раунде.'],
  'Choose one': ['Choisissez-en un', 'Выберите одного'],
  'Longest streak: {0} ({1})': ['Plus longue série : {0} ({1})', 'Самая длинная серия: {0} ({1})'],
  'In this round, {0} won the most in a row: {1}.': ['Pendant cette manche, la plus longue série est à {0} : {1}.', 'Самая длинная серия в этом раунде: {0}, {1}.'],
  'over': ['plutôt que', 'вместо'],
  'One fact at a time': ['Un fait à la fois', 'Факт за фактом'],
  'Facts open one by one. Type the name as early as you can.': ['Les faits s\'ouvrent un par un. Tapez le nom le plus tôt possible.', 'Факты открываются по одному. Введите имя как можно раньше.'],
  'Best result: {0} of {1}': ['Meilleur résultat : {0} sur {1}', 'Лучший результат: {0} из {1}'],
  'Character {0} of {1}': ['Personnage {0} sur {1}', 'Персонаж {0} из {1}'],
  'Points: {0}': ['Points : {0}', 'Очки: {0}'],
  'A right answer now: +{0}': ['Bonne réponse maintenant : +{0}', 'Верный ответ сейчас: +{0}'],
  'Type a name, then pick it from the list': ['Tapez un nom, puis choisissez-le dans la liste', 'Введите имя и выберите его в списке'],
  'No character has this name. Try fewer letters.': ['Aucun personnage ne porte ce nom. Essayez moins de lettres.', 'Персонажа с таким именем нет. Введите меньше букв.'],
  'You tried this name already.': ['Vous avez déjà essayé ce nom.', 'Это имя вы уже называли.'],
  'A wrong name opens the next fact and costs {0} points.': ['Un mauvais nom ouvre le fait suivant et coûte {0} points.', 'Каждая ошибка открывает новый факт и отнимает {0} очков.'],
  'This is the last fact. After a wrong name you see the answer.': ['C\'est le dernier fait. Après un mauvais nom, la réponse s\'affiche.', 'Это последний факт. После ошибки вы увидите ответ.'],
  'Next fact (−{0})': ['Fait suivant (−{0})', 'Следующий факт (−{0})'],
  'Show the answer': ['Voir la réponse', 'Показать ответ'],
  'Wrong names': ['Mauvais noms', 'Неверные имена'],
  'All the facts': ['Tous les faits ouverts', 'Все подсказки'],
  'Facts so far': ['Faits ouverts', 'Открытые факты'],
  'No, it is not {0}. Here is a new fact.': ['Non, ce n\'est pas {0}. Voici un nouveau fait.', 'Нет, это не {0}. Вот новый факт.'],
  'Points for this character: {0}': ['Points pour ce personnage : {0}', 'Очки за этого персонажа: {0}'],
  'See the result': ['Voir le résultat', 'Посмотреть результат'],
  'Your result: {0} of {1}': ['Votre résultat : {0} sur {1}', 'Ваш результат: {0} из {1}'],
  'Your best result so far!': ['Votre meilleur résultat !', 'Это ваш лучший результат!'],
  'New game': ['Nouvelle partie', 'Новая игра'],
  'Share my result': ['Partager mon résultat', 'Поделиться результатом'],
  'My result in "One fact at a time" is {0} of {1}. Can you beat it?': ['Mon résultat à « Un fait à la fois » : {0} sur {1}. Ferez-vous mieux ?', 'Мой результат в игре «Факт за фактом»: {0} из {1}. Сможете больше?'],
  'Pick a character and watch their story, event by event.': ['Choisissez un personnage et regardez son histoire, événement par événement.', 'Выберите персонажа и посмотрите его историю, событие за событием.'],
  'Characters to choose from: {0}': ['Personnages au choix : {0}', 'Персонажей на выбор: {0}'],
  'Surprise me': ['Surprends-moi', 'Удиви меня'],
  'Whose life? Type a name': ['La vie de qui ? Tapez un nom', 'Введите имя персонажа'],
  'No life to play under this name yet. Try another one.': ['Pas encore de vie à regarder sous ce nom. Essayez-en un autre.', 'Для этого имени истории пока нет. Попробуйте другое.'],
  'New round': ['Nouvelle manche', 'Новый раунд'],
  'Start again': ['Recommencer', 'Начать заново'],
  'Share': ['Partager', 'Поделиться'],
  'Share: {0}': ['Partager : {0}', 'Поделиться: {0}'],
  'What should be in it?': ['Que voulez-vous y mettre ?', 'Что добавить?'],
  'Picture': ['Image', 'Картинка'],
  'Summary': ['Résumé', 'Краткое описание'],
  'Fact': ['Fait', 'Факт'],
  'No fact': ['Aucun fait', 'Без факта'],
  'Copy link': ['Copier le lien', 'Скопировать ссылку'],
  'Copy picture': ['Copier l\'image', 'Скопировать картинку'],
  'Copy text': ['Copier le texte', 'Скопировать текст'],
  'Save picture': ['Enregistrer l\'image', 'Сохранить картинку'],
  'Send with an app': ['Envoyer avec une application', 'Отправить через приложение'],
  'The picture is copied. You can paste it into a chat.': ['L\'image est copiée. Vous pouvez la coller dans une discussion.', 'Картинка скопирована. Её можно вставить в чат.'],
  'The text is copied, with the link.': ['Le texte est copié, avec le lien.', 'Текст скопирован вместе со ссылкой.'],
  'Copying a picture does not work here. Please save it instead.': ['Impossible de copier une image ici. Enregistrez-la plutôt.', 'Здесь картинку не скопировать. Попробуйте её сохранить.'],
  'This did not work. Please copy the link instead.': ['Cela n\'a pas marché. Copiez plutôt le lien.', 'Не получилось. Попробуйте скопировать ссылку.'],
  'Copy this text': ['Copiez ce texte', 'Скопируйте этот текст'],
  'Share this fact': ['Partager ce fait', 'Поделиться фактом'],
  'Fan project': ['Projet de fans', 'Фанатский проект'],
  'Text: CC BY-SA 4.0': ['Texte : CC BY-SA 4.0', 'Текст: CC BY-SA 4.0'],
  'Picture: {0}': ['Image : {0}', 'Картинка: {0}'],
  'The link is copied. It opens this page in a browser.': ['Le lien est copié. Il ouvre cette page dans un navigateur.', 'Ссылка скопирована. Она откроет эту страницу в браузере.'],
  'Copy this link': ['Copiez ce lien', 'Скопируйте эту ссылку'],
  'Play': ['Jouer', 'Поиграть'],
  'Who am I?': ['Qui suis-je ?', 'Кто я?'],
  'Guess the character with as few clues as you can.': ['Devinez le personnage avec le moins d\'indices possible.', 'Угадайте персонажа. Чем меньше подсказок, тем лучше.'],
  'Best streak: {0}': ['Meilleure série : {0}', 'Лучшая серия: {0}'],
  'In a row: {0}': ['À la suite : {0}', 'Подряд: {0}'],
  'A wrong answer ends the streak. The further you get, the less known the characters are.': ['Une mauvaise réponse met fin à la série. Plus vous avancez, moins les personnages sont connus.', 'Ошибка прерывает серию. Чем дальше, тем менее известны персонажи.'],
  'Another clue': ['Un autre indice', 'Ещё подсказка'],
  'Who is it?': ['Qui est-ce ?', 'Кто это?'],
  'Right! It is {0}.': ['Bravo ! C\'est {0}.', 'Верно! Это {0}.'],
  'Not this time. It is {0}.': ['Raté. C\'est {0}.', 'Не угадали. Это {0}.'],
  'Clues you needed: {0}': ['Indices utilisés : {0}', 'Понадобилось подсказок: {0}'],
  'Your streak was {0}.': ['Votre série était de {0}.', 'Ваша серия: {0}.'],
  'Next character': ['Personnage suivant', 'Следующий персонаж'],
  'Share my streak': ['Partager ma série', 'Поделиться серией'],
  'My streak in "Who am I?" is {0}. Can you beat it?': ['Ma série à « Qui suis-je ? » est de {0}. Ferez-vous mieux ?', 'Моя серия в игре «Кто я?»: {0}. Сможете больше?'],
  'We do not have enough characters from {0} for this game yet.': ['Nous n\'avons pas encore assez de personnages de {0} pour ce jeu.', 'Для этой игры у нас пока мало персонажей из {0}.'],
  'Looking for a character…': ['Recherche d\'un personnage…', 'Ищем персонажа…'],
  'Kind': ['Nature', 'Кто это по природе'],
  'People or class': ['Peuple ou classe', 'Народ или класс'],
  'Appears in': ['Apparaît dans', 'Где появляется'],
  'Died': ['Mort', 'Смерть'],
  'Born': ['Naissance', 'Рождение'],
  'Where they live': ['Lieu de vie', 'Где живёт'],
  'Powers': ['Pouvoirs', 'Способности'],
  'Family': ['Famille', 'Семья'],
  'In short': ['En bref', 'Коротко'],
  'The font could not be loaded.': ['La police n\'a pas pu être chargée.', 'Не удалось загрузить шрифт.'],
  'All games': ['Tous les jeux', 'Все игры'],
  'Which game': ['Quel jeu', 'Какая игра'],
  'Back to all games': ['Revenir à tous les jeux', 'Вернуться ко всем играм'],
  'The world after Ogrest\'s Chaos, when the seas took most of the land: the time of Yugo, of the nations and of a new balance between Wakfu and Stasis.': ['Le monde après le Chaos d\'Ogrest, quand les mers ont pris presque toutes les terres : l\'époque de Yugo, des nations et d\'un nouvel équilibre entre Wakfu et Stasis.', 'Мир после Хаоса Огреста, когда моря забрали почти всю сушу. Время Юго, государств и нового равновесия Вакфу и Стазиса.'],
  'The time before the flood, from year 0 to about 650: Bonta against Brakmar, and heroes who hunt the six Dofus, the eggs of dragons.': ['L\'époque d\'avant le déluge, de l\'an 0 à 650 environ : Bonta contre Brâkmar, et des héros en quête des six Dofus, des œufs de dragons.', 'Время до потопа, примерно с нулевого по 650 год. Бонта против Бракмара и герои, которые ищут шесть Дофусов — яйца драконов.'],
  'The newest time, around year 1000: a second flood has drowned the world, and those who are left live on islands given by their gods.': ['L\'époque la plus récente, vers l\'an 1000 : un second déluge a noyé le monde, et les survivants habitent des îles données par leurs dieux.', 'Самое позднее время, около 1000 года. Мир снова утонул, и выжившие живут на островах, которые дали им боги.'],
  'Only notes that belong to {0} are shown now, in all our plugins. The very beginning of the world belongs to every game.': ['Seules les notes liées à {0} sont affichées maintenant, dans tous nos plugins. Le tout début du monde appartient à chaque jeu.', 'Сейчас во всех наших плагинах показаны только заметки, связанные с {0}. Самое начало мира относится к каждой игре.'],
  'Good to start with': ['Pour bien commencer', 'С чего лучше начать'],
  'Faces': ['Visages', 'Лица'],
  'Pictures from the game clients, © Ankama. They are not under the license of this vault. Each note says where its picture comes from.': ['Images tirées des clients des jeux, © Ankama. Elles ne sont pas sous la licence de cette base. Chaque note dit d\'où vient son image.', 'Изображения из клиентов игр, © Ankama. Лицензия этой базы на них не распространяется. В каждой заметке указано, откуда взято изображение.'],
  'We are only at the start here: {0} notes so far. Most of what we read in the games comes from WAKFU.': ['Nous n\'en sommes qu\'au début ici : {0} notes pour l\'instant. L\'essentiel de ce que nous avons lu dans les jeux vient de WAKFU.', 'Здесь мы только начали. Пока заметок: {0}. Почти всё, что мы прочитали в играх, взято из WAKFU.'],
  'All games are shown again, because {0} does not belong to {1}.': ['Tous les jeux sont de nouveau affichés, car {0} ne fait pas partie de {1}.', 'Снова показаны все игры: {0} не относится к {1}.'],
  'Nothing found in {0}.': ['Rien trouvé dans {0}.', 'В {0} ничего не найдено.'],
  'Only one game?': ['Un seul jeu ?', 'Только одна игра?'],
  'Pick WAKFU, DOFUS or Waven here. Every plugin then shows only that game. "All games" brings everything back.': ['Choisissez WAKFU, DOFUS ou Waven ici. Chaque plugin ne montre alors que ce jeu. « Tous les jeux » ramène tout.', 'Выберите здесь WAKFU, DOFUS или Waven, и каждый плагин покажет только эту игру. «Все игры» вернут всё.'],
  'Home': ['Accueil', 'Главная'],
  'Open the home page': ['Ouvrir la page d\'accueil', 'Открыть главную страницу'],
  'Lore of the World of Twelve': ['Le lore du Monde des Douze', 'Лор Мира Двенадцати'],
  'Everything we know about the story of WAKFU, DOFUS and the other works of Ankama, with a source for each fact.': ['Tout ce que l\'on sait de l\'histoire de WAKFU, de DOFUS et des autres œuvres d\'Ankama, avec une source pour chaque fait.', 'Всё, что известно об истории WAKFU, DOFUS и других произведений Ankama, с источником для каждого факта.'],
  'Find any note, such as Yugo': ['Trouver une note, par exemple Yugo', 'Найти заметку, например Юго'],
  'No name is written like this. These are the nearest ones.': ['Aucun nom ne s\'écrit ainsi. Voici les plus proches.', 'Точно такого имени нет. Вот самые похожие.'],
  'Search the lore': ['Chercher dans le lore', 'Поиск по лору'],
  'A person, a place, an event, a quest…': ['Un personnage, un lieu, un événement, une quête…', 'Персонаж, место, событие, квест…'],
  'Type a name in English, French or Russian, or an English word to look for in the facts. A small mistake is fine.': ['Tapez un nom, en français, en anglais ou en russe, ou un mot anglais à chercher dans les faits. Une petite faute ne gêne pas.', 'Введите имя на русском, английском или французском либо английское слово, чтобы найти его в фактах. Небольшая ошибка не помешает.'],
  'No note has a name like this.': ['Aucune note n\'a un nom semblable.', 'Нет заметки с похожим именем.'],
  'The first {0} of {1}. Type more of the name to find fewer.': ['Les {0} premiers sur {1}. Tapez une plus grande partie du nom.', 'Первые {0} из {1}. Введите имя точнее.'],
  'Look for this word inside the notes': ['Chercher ce mot dans le texte des notes', 'Искать это слово в тексте заметок'],
  'also called {0}': ['aussi appelé {0}', 'другое имя: {0}'],
  'What is new': ['Quoi de neuf', 'Что нового'],
  'This is a fan project, not made or approved by Ankama. WAKFU, DOFUS and their worlds belong to Ankama.': ['Ceci est un projet de fans, ni créé ni approuvé par Ankama. WAKFU, DOFUS et leurs univers appartiennent à Ankama.', 'Это фанатский проект, Ankama его не создавала и не одобряла. WAKFU, DOFUS и их миры принадлежат Ankama.'],
  'All updates': ['Toutes les nouveautés', 'Все обновления'],
  'Facts': ['En bref', 'Кратко'],
  'Show the facts': ['Afficher la fiche', 'Показать карточку'],
  'Hide the facts': ['Masquer la fiche', 'Скрыть карточку'],
  'Mentioned in: {0}': ['Cité dans\u00a0: {0}', 'Упоминается в заметках: {0}'],
  'No other note speaks of this yet.': ['Aucune autre note n\'en parle encore.', 'Другие заметки об этом пока не говорят.'],
  'Show the properties of the note': ['Afficher les propriétés de la note', 'Показать свойства заметки'],
  'Hide the properties of the note': ['Masquer les propriétés de la note', 'Скрыть свойства заметки'],
  'This note in short': ['Cette note en bref', 'Заметка вкратце'],
  'The main facts, as far as we know them. The buttons show the same thing in the other plugins.': ['L\'essentiel, dans la mesure de ce que nous savons. Les boutons montrent la même chose dans les autres plugins.', 'Главное из того, что нам известно. Кнопки покажут то же самое в других плагинах.'],
  'Who speaks of it': ['Qui en parle', 'Где об этом говорится'],
  'Every note that names this one, with its own words. Rest the pointer on a name to see who or what it is.': ['Toutes les notes qui la citent, avec leurs propres mots. Laissez le pointeur sur un nom pour savoir de qui ou de quoi il s\'agit.', 'Все заметки, где это упоминается, и что именно там сказано. Наведите указатель на имя, чтобы узнать, кто это или что это.'],
  'Too much on the page?': ['Trop de choses à l\'écran\u00a0?', 'Слишком много на странице?'],
  'This button folds the card away. It stays folded for every note until you open it again.': ['Ce bouton replie la fiche. Elle reste repliée pour toutes les notes jusqu\'à ce que vous la rouvriez.', 'Эта кнопка сворачивает карточку. Она останется свёрнутой для всех заметок, пока вы её не откроете.'],
  'The world': ['Le monde', 'Мир'],
  'From the games and series': ['Des jeux et des séries', 'Из игр и сериалов'],
  'Not settled': ['Pas encore tranché', 'Ещё не решено'],
  'Where it comes from': ['D\'où ça vient', 'Откуда это известно'],
  'About this vault': ['À propos de cette base', 'Об этой базе'],
  'Added by you': ['Ajouté par vous', 'Добавлено вами'],
  'Templates': ['Modèles', 'Шаблоны'],
  'Groups and icons in the file list': ['Groupes et icônes dans la liste des fichiers', 'Группы и значки в списке файлов'],
  'Puts the folders on the left in clear groups. No file is moved. The folders with our scripts and our website are left out.': ['Range les dossiers de gauche en groupes clairs. Aucun fichier n\'est déplacé. Les dossiers de nos scripts et de notre site n\'y figurent pas.', 'Раскладывает папки слева по понятным группам. Файлы остаются на своих местах. Папки с нашими скриптами и сайтом не показаны.'],
  'Facts beside a note': ['Fiche à côté d\'une note', 'Карточка рядом с заметкой'],
  'A card with the main facts, and every note that speaks of this one.': ['Une fiche avec l\'essentiel et toutes les notes qui en parlent.', 'Карточка с главным и со всеми заметками, где об этом говорится.'],
  'Back to {0}': ['Retour\u00a0: {0}', 'Назад: {0}'],
  'English name': ['Nom anglais', 'По-английски'],
  'French name': ['Nom français', 'По-французски'],
  'Russian name': ['Nom russe', 'По-русски'],
  'Said by': ['Dit par', 'Чьи слова'],
  'By': ['Par', 'Автор'],
  'Game': ['Jeu', 'Игра'],
  'Version': ['Version', 'Версия'],
  'Before': ['Avant', 'Раньше'],
  'After': ['Après', 'Теперь'],
  'Country': ['Pays', 'Страна'],
  'Also called': ['Autres noms', 'Другие имена'],
  'State': ['État', 'Состояние'],
  'About': ['À propos de', 'О чём'],
  'Era': ['Époque', 'Эпоха'],
  'When': ['Quand', 'Когда'],
  'Who': ['Qui', 'Кто'],
  'Where': ['Où', 'Где'],
  'In WAKFU': ['Dans WAKFU', 'В WAKFU'],
  'In DOFUS': ['Dans DOFUS', 'В DOFUS'],
  'Part of': ['Fait partie de', 'Часть'],
  'From': ['Vient de', 'Откуда'],
  'Released': ['Sortie', 'Выход'],
  'Does it count as canon?': ['Est-ce canonique\u00a0?', 'Это канон?'],
  'Made by': ['Auteurs', 'Авторы'],
  'Work': ['Métier', 'Чем занимается'],
  'Active': ['Période', 'Годы работы'],
  'How sure is it?': ['Fiabilité', 'Насколько это точно'],
  'First seen in': ['Première apparition', 'Первое появление'],
  'You can meet them': ['Présent en jeu', 'Можно встретить'],
  'Only named': ['Seulement cité', 'Только упоминается'],
  'Not named in this game': ['Pas cité dans ce jeu', 'В этой игре не упоминается'],
  'Named, meeting not checked': ['Cité, présence non vérifiée', 'Упоминается, встреча не проверена'],
  'Not checked': ['Non vérifié', 'Не проверено'],
  'Alive': ['En vie', 'В живых'],
  'Dead': ['Mort', 'Нет в живых'],
  'It depends on the work': ['Selon l\'œuvre', 'Зависит от произведения'],
  'Undead': ['Mort-vivant', 'Нежить'],
  'Official': ['Officiel', 'Официально'],
  'Said by the staff': ['Dit par l\'équipe', 'Слова сотрудника Ankama'],
  'Told by a wiki or the press': ['Dit par un wiki ou la presse', 'Так пишет вики или пресса'],
  'Reported': ['Rapporté', 'С чужих слов'],
  'Main story': ['Histoire principale', 'Основная история'],
  'Side story': ['Histoire secondaire', 'Побочная история'],
  'Not clear': ['Pas clair', 'Неясно'],
  'Parody': ['Parodie', 'Пародия'],
  'Still open': ['Non résolu', 'Не решено'],
  'Explained': ['Expliqué', 'Объяснено'],
  'Era of Wakfu': ['Ère du Wakfu', 'Эпоха Вакфу'],
  'Age of the Dofus': ['Ère des Dofus', 'Эпоха Дофусов'],
  'Primitive Age': ['Âge primitif', 'Первобытная эпоха'],
  'Creation': ['Création', 'Сотворение'],
  'Not canon': ['Non canonique', 'Не канон'],
  'Removed from the game': ['Retiré du jeu', 'Удалено из игры'],
  'Alternative story': ['Histoire alternative', 'Альтернативная история'],
  'Other notes': ['Autres notes', 'Другие заметки'],
  'Works': ['Œuvres', 'Произведения'],
  'See it in': ['Voir dans', 'Показать в разделе'],
  'Timeline': ['Chronologie', 'Хронология'],
  'Mysteries': ['Mystères', 'Загадки'],
  'Calendar': ['Calendrier', 'Календарь'],
  'Connections': ['Liens', 'Связи'],
  'Sources': ['Sources', 'Источники'],
  'Back to {0} ({1})': ['Retour : {0} ({1})', 'Назад: {0} ({1})'],
  'A short tour of {0}': ['Courte visite\u00a0: {0}', 'Короткая экскурсия: {0}'],
  'Bookmark': ['Mettre en favori', 'В закладки'],
  'Bookmarked': ['En favori', 'В закладках'],
  'Bookmark or remove the bookmark': ['Ajouter ou retirer le favori', 'Добавить или убрать закладку'],
  'Remove the bookmark': ['Retirer le favori', 'Убрать закладку'],
  'Your bookmarks': ['Vos favoris', 'Ваши закладки'],
  'No bookmarks yet.': ['Pas encore de favoris.', 'Закладок пока нет.'],
  'Press Bookmark on a card, or right-click a note. Only you can see your bookmarks.': ['Cliquez sur « Mettre en favori » sur une fiche, ou faites un clic droit sur une note. Vous seul voyez vos favoris.', 'Нажмите «В закладки» на карточке или правой кнопкой мыши на заметке. Закладки видны только вам.'],
  'This note is gone or has a new name.': ['Cette note a disparu ou changé de nom.', 'Заметка удалена или переименована.'],
  'Show in {0}': ['Voir dans : {0}', 'Показать: {0}'],
  'Explore': ['Explorer', 'С чего начать'],
  'Lore Timeline': ['Chronologie du lore', 'Хронология лора'],
  'The whole story on one line, event by event.': ['Toute l\'histoire sur une ligne, événement par événement.', 'Вся история на одной линии, событие за событием.'],
  'Lore Mysteries': ['Mystères du lore', 'Загадки лора'],
  'What nobody has solved yet. Weigh the evidence yourself.': ['Ce que personne n\'a encore résolu. À vous de peser les preuves.', 'То, что ещё никто не разгадал. Сравните версии сами.'],
  'Lore Calendar': ['Calendrier du lore', 'Календарь лора'],
  'Feasts, birthdays and old events of each day.': ['Fêtes, anniversaires et événements anciens de chaque jour.', 'Праздники, дни рождения и давние события каждого дня.'],
  'Lore Connections': ['Liens du lore', 'Связи лора'],
  'Type a name and see who and what belongs to it.': ['Tapez un nom et voyez qui et quoi lui est lié.', 'Введите имя и посмотрите, кто и что с ним связано.'],
  'Lore Map': ['Carte du lore', 'Карта лора'],
  'Map': ['Carte', 'Карта'],
  'Click a place on a map and read what happened there.': ['Cliquez sur un lieu de la carte et lisez ce qui s\'y est passé.', 'Нажмите на место на карте и узнайте, что там произошло.'],
  'Maps: {0}': ['Cartes : {0}', 'Карт: {0}'],
  'Lore Quests': ['Quêtes du lore', 'Квесты лора'],
  'The quests of the games in the order of their story.': ['Les quêtes des jeux dans l\'ordre de leur histoire.', 'Квесты из игр в порядке их истории.'],
  'Lore Sources': ['Sources du lore', 'Источники лора'],
  'Every game, series, comic and book behind the notes.': ['Chaque jeu, série, BD et livre derrière les notes.', 'Все игры, сериалы, комиксы и книги, на которых основаны заметки.'],
  'Events: {0}': ['Événements : {0}', 'Событий: {0}'],
  'Different versions: {0}': ['Versions différentes : {0}', 'Разных версий: {0}'],
  'Today: {0}': ['Aujourd\'hui : {0}', 'Сегодня: {0}'],
  'Notes: {0}': ['Notes : {0}', 'Заметок: {0}'],
  'Quests: {0}': ['Quêtes : {0}', 'Квестов: {0}'],
  'Works: {0}': ['Œuvres : {0}', 'Произведений: {0}'],
  'Lore Report': ['Nous écrire', 'Написать нам'],
  'Report': ['Nous écrire', 'Написать нам'],
  'Tell us what is wrong, what is new, or how it is said in your language.': ['Dites-nous ce qui est faux, ce qui est nouveau, ou comment cela se dit dans votre langue.', 'Расскажите, где ошибка, что нового вы узнали или как это звучит на вашем языке.'],
  'Ways to help: {0}': ['Façons d\'aider : {0}', 'Способов помочь: {0}'],
  '{0} is switched off. Switch it on in Settings > Community plugins.': ['{0} est désactivé. Activez-le dans Settings > Community plugins.', '{0} сейчас выключен. Включите его: Settings > Community plugins.'],
  'Look something up': ['Chercher par sujet', 'Поиск по разделам'],
  'Characters': ['Personnages', 'Персонажи'],
  'Places': ['Lieux', 'Места'],
  'Peoples': ['Peuples', 'Народы'],
  'Groups': ['Groupes', 'Группы'],
  'Events': ['Événements', 'События'],
  'Objects': ['Objets', 'Важные предметы'],
  'Phenomena': ['Phénomènes', 'Явления'],
  'Game items': ['Objets du jeu', 'Предметы из игр'],
  'Quests': ['Quêtes', 'Квесты'],
  'Maps': ['Cartes', 'Карты'],
  'Class spells': ['Sorts des classes', 'Заклинания классов'],
  'Scenes and books': ['Scènes et livres', 'Сцены и книги'],
  'Different versions': ['Versions différentes', 'Разные версии'],
  'Changes between versions': ['Changements entre versions', 'Изменения в версиях'],
  'Creators': ['Créateurs', 'Авторы'],
  'Companies': ['Entreprises', 'Компании'],
  'What the creators said': ['Ce qu\'ont dit les créateurs', 'Что говорили авторы'],
  'Fan theories and sites': ['Théories et sites de fans', 'Теории и сайты фанатов'],
  'Not official': ['Non officiel', 'Неофициально'],
  'By chance': ['Au hasard', 'Случайная заметка'],
  'Another one': ['Une autre', 'Другая'],
  'Where you were': ['Où vous en étiez', 'Вы недавно читали'],
  'Lists': ['Listes', 'Списки'],
  'Every event in order of time': ['Tous les événements dans l\'ordre', 'Все события по порядку'],
  'Where sources disagree': ['Où les sources se contredisent', 'Где источники расходятся'],
  'Names in each language': ['Les noms dans chaque langue', 'Имена и названия на разных языках'],
  'What Ankama changed, version by version': ['Ce qu\'Ankama a changé, version par version', 'Что Ankama меняла от версии к версии'],
  'Readers who sent finds, corrections and translations': ['Les lecteurs qui ont envoyé des trouvailles, des corrections et des traductions', 'Читатели, которые прислали находки, исправления и переводы'],
  'The people and sites this vault builds on': ['Les personnes et sites sur lesquels s\'appuie cette base', 'Люди и сайты, без которых не было бы этой базы'],
  'Help out': ['Participer', 'Помочь проекту'],
  'How the vault works, and how a fact is written': ['Le fonctionnement de la base et la façon d\'écrire un fait', 'Как устроена база и как записывать факты'],
  'Names without a note, and other gaps': ['Les noms sans note et autres manques', 'Имена без заметок и другие пробелы'],
  'Contradictions, comments and years that need a check': ['Contradictions, commentaires et années à vérifier', 'Противоречия, комментарии и годы, которые нужно проверить'],
  'Back to the home page': ['Retour à l\'accueil', 'На главную'],
  'Found: {0}': ['Trouvé : {0}', 'Найдено: {0}'],
  'Open Home at the start and after the last tab': ['Ouvrir l\'accueil au démarrage et après le dernier onglet', 'Открывать главную страницу при запуске и после закрытия всех вкладок'],
  'What do you want to open?': ['Que voulez-vous ouvrir ?', 'Что открыть?'],
  'The start page of this vault, with links to everything.': ['La page d\'accueil de cette base, avec des liens vers tout le reste.', 'Главная страница базы со ссылками на всё остальное.'],
  'Keep the buttons on the left short': ['Garder peu de boutons à gauche', 'Оставить слева только нужные кнопки'],
  'Shows the lore plugins and the command palette. Buttons of other plugins you add stay too.': ['Montre les plugins du lore et la palette de commandes. Les boutons des autres plugins que vous ajoutez restent aussi.', 'Останутся плагины базы и палитра команд. Кнопки других плагинов, которые вы добавите, тоже не пропадут.'],
  'How has the lore changed?': ['Comment le lore a-t-il changé ?', 'Как менялся лор?'],
  'New peoples, rewritten origins and dropped stories, by the date in the real world.': ['Nouveaux peuples, origines réécrites et histoires abandonnées, par date réelle.', 'Новые народы, переписанное происхождение и убранные истории, по реальным датам.'],
  'The latest big change:': ['Le dernier grand changement :', 'Последнее большое изменение:'],
  'Lore changes': ['Changements du lore', 'Изменения лора'],
  'Six ways into the story': ['Six portes vers l\'histoire', 'Шесть способов узнать историю'],
  'Each card opens one of our plugins. The same buttons are on the left side, always in this order.': ['Chaque carte ouvre un de nos plugins. Les mêmes boutons sont à gauche, toujours dans cet ordre.', 'Каждая карточка открывает один из наших плагинов. Те же кнопки есть слева, всегда в этом порядке.'],
  'You know the name?': ['Vous connaissez le nom ?', 'Знаете название?'],
  'Type it here. French and Russian names work too.': ['Tapez-le ici. Les noms français et russes marchent aussi.', 'Введите его здесь. Русские и французские названия тоже подойдут.'],
  'Just looking around?': ['Envie de flâner ?', 'Просто смотрите?'],
  'Pick a subject to see all its notes.': ['Choisissez un sujet pour voir toutes ses notes.', 'Выберите раздел, чтобы увидеть все его заметки.'],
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

/** Our plugins in the order of their buttons: id, icon, name, what it is, a live line. */
const LORE = [
  ['lore-timeline', 'milestone', 'Lore Timeline', 'The whole story on one line, event by event.', d => tr('Events: {0}', d.count.event || 0)],
  ['lore-map', 'map', 'Lore Map', 'Click a place on a map and read what happened there.', d => tr('Maps: {0}', d.count.map || 0)],
  ['lore-mysteries', 'telescope', 'Lore Mysteries', 'What nobody has solved yet. Weigh the evidence yourself.', d => tr('Different versions: {0}', d.count.open || 0)],
  ['lore-calendar', 'calendar-days', 'Lore Calendar', 'Feasts, birthdays and old events of each day.', () => tr('Today: {0}', today(new Date()))],
  ['lore-connections', 'waypoints', 'Lore Connections', 'Type a name and see who and what belongs to it.', d => tr('Notes: {0}', d.notes.length)],
  ['lore-quests', 'scroll-text', 'Lore Quests', 'The quests of the games in the order of their story.', d => tr('Quests: {0}', d.count.quest || 0)],
  ['lore-sources', 'library', 'Lore Sources', 'Every game, series, comic and book behind the notes.', d => tr('Works: {0}', d.count.source || 0)],
  ['lore-report', 'message-square-plus', 'Lore Report', 'Tell us what is wrong, what is new, or how it is said in your language.', () => tr('Ways to help: {0}', 14)],
];
/** Buttons of Obsidian itself that a reader of this vault does not need. All of them stay in the command palette. */
const SPARE = ['switcher', 'canvas', 'daily-notes', 'templates', 'bases', 'graph', 'random-note', 'zk-prefixer', 'audio-recorder', 'publish', 'slides', 'workspaces', 'webviewer', 'sync'];
const LAST = 'command-palette';
/** The place of Lore Report on the left: after everything else, the command palette too. */
const APART = 100; // Lore Report: the last button, down in the corner
/** What a reader can look up: type of the note, its name, its icon. */
const SUBJECTS = [
  ['character', 'Characters', 'user'], ['place', 'Places', 'map-pin'], ['people', 'Peoples', 'users'], ['group', 'Groups', 'shield'],
  ['event', 'Events', 'flag'], ['object', 'Objects', 'gem'], ['phenomenon', 'Phenomena', 'sparkles'], ['item', 'Game items', 'backpack'],
  ['quest', 'Quests', 'scroll'], ['spells', 'Class spells', 'wand'], ['map', 'Maps', 'map'], ['transcription', 'Scenes and books', 'book-open'], ['conflict', 'Different versions', 'split'], ['version-change', 'Changes between versions', 'history'],
  ['creator', 'Creators', 'feather'], ['company', 'Companies', 'building-2'], ['statement', 'What the creators said', 'message-circle'], ['community', 'Fan theories and sites', 'help-circle'],
];
const KIND = [...SUBJECTS, ['source', 'Works', 'clapperboard']];
const LISTS = [['Timeline', 'Every event in order of time'], ['Canon Conflicts', 'Where sources disagree'], ['Translation Variants', 'Names in each language'], ['Lore Changes by Version', 'What Ankama changed, version by version'], ['Credits', 'The people and sites this vault builds on'], ['Contributors', 'Readers who sent finds, corrections and translations']];
/** The newest entry of Updates.md: { when, lines: [[start in bold, the rest]] }, or null. */
function newest(text) {
  const part = text.split(/^## +/m)[1];
  if (!part) return null;
  const [head, ...rows] = part.split('\n');
  const day = new Date(head.trim() + ' UTC');
  const when = isNaN(day) ? head.trim() : new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(day);
  const lines = rows.map(r => r.match(/^- +(?:\*\*(.+?)\*\* *)?(.*)$/)).filter(Boolean).map(m => [m[1] || '', plainText(m[2])]);
  return { when, lines };
}

const HELP = [['Rules', 'How the vault works, and how a fact is written'], ['Gaps', 'Names without a note, and other gaps'], ['Research help', 'Contradictions, comments and years that need a check']];
const CHANCE = ['character', 'place', 'people', 'event', 'object', 'phenomenon', 'item'];
const MONTHS = ['Javian', 'Flovor', 'Martalo', 'Aperirel', 'Maysial', 'Junssidor', 'Jullier', 'Frauguctor', 'Septangel', 'Octolliard', 'Novamaire', 'Descendre'];
const MONTHS_FR = ['Javian', 'Flovor', 'Martalo', 'Aperirel', 'Maisial', 'Juinssidor', 'Joullier', 'Fraouctor', 'Septange', 'Octolliard', 'Novamaire', 'Descendre'];
const today = date => `${date.getDate()} ${(lang === 'fr' ? MONTHS_FR : MONTHS)[date.getMonth()]}`;

/** Where a button belongs: a number for its place, or null when it is hidden. The part in front of ":" never depends on the language. */
function placeOf(id) {
  const plugin = String(id).split(':')[0];
  if (plugin === VIEW) return 1; // the guide is 2, "Where to start" 3, and the mini-games stand after the plugins: ownPlace
  if (plugin === 'lore-report') return APART; // after everything, also after buttons the reader added and the command palette
  const at = LORE.findIndex(([name]) => name === plugin);
  if (at >= 0) return at + 4;
  if (plugin === LAST) return 99;
  return SPARE.includes(plugin) ? null : 50; // plugins that the reader added
}

const ownPlace = play => play === 'guide' ? 2 : play === 'start' ? 3 : LORE.length + 4;

function readSettings(app) {
  const saved = (app.loadLocalStorage && app.loadLocalStorage('lore-home-settings')) || {};
  return { open: saved.open !== false, tidy: saved.tidy !== false, side: saved.side !== false, tree: saved.tree !== false };
}

/** What the search leaves out: help pages, our own lists, and websites, which are only named in the notes themselves. */
const searchable = n => n.fm.type && !['doc', 'generated'].includes(asText(n.fm.type)) && !(asText(n.fm.type) === 'source' && fold(n.fm.medium) === 'website');

/** The notes with a fitting name: [{ item, as, loose }]. People and places come before papers, and what many notes name before the rest. */
function search(notes, query) {
  return findNamed(notes.filter(searchable), query, n => n.names, (a, b) => CHANCE.includes(b.type) - CHANCE.includes(a.type) || (b.used || 0) - (a.used || 0) || byName(a.name, b.name));
}

/** All notes as the search needs them. `links`: path -> { path: count }. */
function toFind(notes, links) {
  const used = {};
  for (const from in links) if (!from.startsWith('Translations/')) for (const to in links[from]) used[to] = (used[to] || 0) + 1;
  return notes.map(n => ({ ...n, type: asText(n.fm.type), names: allNames(n.name, n.fm), used: used[n.path] || 0 })).filter(n => n.type && n.type !== 'doc' && n.type !== 'generated');
}

/** The short names of the plugins, for small buttons. */
const SHORT = { 'lore-home': 'Home', 'lore-timeline': 'Timeline', 'lore-map': 'Map', 'lore-mysteries': 'Mysteries', 'lore-calendar': 'Calendar', 'lore-connections': 'Connections', 'lore-quests': 'Quests', 'lore-sources': 'Sources', 'lore-report': 'Report' };
const DAY = new RegExp(`\\b(?:\\d{1,2} (?:${MONTHS.join('|')}|Septange)|(?:${MONTHS.join('|')}|Septange) \\d{1,2})\\b`, 'gi');
/** One sure day, as in the Lore Calendar: words in brackets and after a semicolon hold other versions. */
const hasDay = fm => asText(fm.precision) === 'exact' && (asText(fm.when).replace(/\([^)]*\)/g, '').replace(/;.*/, '').match(DAY) || []).length === 1;

/**
 * Where each note can be seen, so that no button leads to an empty screen.
 * `notes`: [{ path, fm }]; `links`: path -> { path: count }; `find`: a name -> its path or ''.
 */
function buildPlaces(notes, links, find) {
  const type = new Map(notes.map(n => [n.path, asText(n.fm.type)]));
  const count = { events: new Map(), quests: new Map(), conflicts: new Map() };
  const add = (kind, paths) => { for (const p of new Set(paths)) if (type.has(p)) count[kind].set(p, (count[kind].get(p) || 0) + 1); };
  const named = text => linksIn(text).map(find).filter(Boolean);
  const onLine = fm => asText(fm.sort_year) !== '' && Number.isFinite(Number(asText(fm.sort_year)));
  for (const { path, fm } of notes) {
    if (type.get(path) === 'event' && onLine(fm)) add('events', named([asText(fm.who), asText(fm.where)].join(' ')));
    if (type.get(path) === 'quest') add('quests', Object.keys(links[path] || {}).filter(p => !['quest', 'source', 'transcription', 'creator', 'company'].includes(type.get(p))));
    if (type.get(path) === 'conflict' && asText(fm.ruling) === 'open') add('conflicts', named(asText(fm.about)));
  }
  const drawn = new Set(notes.filter(n => type.get(n.path) === 'map').flatMap(n => [n.path, ...named(asText(n.fm.place))]));
  const by = new Map(notes.map(n => [n.path, n.fm]));
  /** [[plugin, how many or 0]] in the order of the plugins. */
  return path => {
    const fm = by.get(path), kind = type.get(path);
    if (!kind || kind === 'doc' || kind === 'generated') return [];
    const out = [];
    const work = kind === 'source' && fold(fm.medium) !== 'website';
    if (kind === 'event' ? onLine(fm) : work || kind === 'version-change' || count.events.has(path)) out.push(['lore-timeline', count.events.get(path) || 0]);
    if (drawn.has(path)) out.push(['lore-map', 0]);
    if (kind === 'conflict' ? asText(fm.ruling) === 'open' : count.conflicts.has(path)) out.push(['lore-mysteries', count.conflicts.get(path) || 0]);
    if (kind === 'event' && hasDay(fm)) out.push(['lore-calendar', 0]);
    out.push(['lore-connections', 0]);
    if (kind === 'quest' || count.quests.has(path)) out.push(['lore-quests', count.quests.get(path) || 0]);
    if (work) out.push(['lore-sources', 0]);
    return out;
  };
}

/** The bookmarks from data.json, without anything broken or double. */
function readMarks(saved) {
  const seen = new Set();
  return listOf(saved && saved.bookmarks).filter(b => b && typeof b.path === 'string' && b.path && !seen.has(b.path) && seen.add(b.path)).map(b => ({ path: b.path, name: asText(b.name) || baseName(b.path) }));
}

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

/* ------------------------------------------------------------------ Beside a note: its facts, and who speaks of it */

const NOTE = 'markdown'; // Obsidian's own name for the page of a note

/** What the short words in the properties mean. Anything else is shown as it stands. */
const SAYS = {
  met: 'You can meet them', 'only named': 'Only named', named: 'Named, meeting not checked', 'not named': 'Not named in this game', 'not checked': 'Not checked',
  alive: 'Alive', dead: 'Dead', varies: 'It depends on the work', undead: 'Undead', unknown: '',
  official: 'Official', staff: 'Said by the staff', reported: 'Told by a wiki or the press',
  main: 'Main story', side: 'Side story', unclear: 'Not clear', parody: 'Parody', outside: 'Not canon', open: 'Still open', explained: 'Explained',
  'era of wakfu': 'Era of Wakfu', 'age of the dofus': 'Age of the Dofus', 'primitive age': 'Primitive Age', creation: 'Creation',
};
const saySo = v => { const key = asText(v).toLowerCase(); return key in SAYS ? (SAYS[key] ? tr(SAYS[key]) : '') : /^(unknown|none)\.?$/i.test(key) ? '' : asText(v); };

/** 2008-10-30 becomes "30 October 2008". Anything else stays as it is. */
const sayDay = v => asText(v).replace(/^(\d{4})-(\d\d)-(\d\d)$/, (all, y, m, d) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d))));

/** The facts of a note for the card: [name, text]. Only what is known, and nothing that already stands in the title. */
function factsOf(name, fm) {
  const out = [];
  const add = (label, value) => { const text = saySo(value); if (text) out.push([label, text]); };
  const type = asText(fm.type), title = localName(fm) || name.replace(/ \(quest\)$/, '');
  const other = { en: ['English name', fm.name_en || name.replace(/ \(quest\)$/, '')], fr: ['French name', fm.name_fr], ru: ['Russian name', fm.name_ru] };
  // a main name and its variants: "Гултард / Барабек" with "game / mail.ru" marks the second, a joking one, as (Mail.ru)
  const variants = (code, from = asText(fm[`name_${code}_from`]).split(' / ')) => asText(fm['name_' + code]).split(' / ').map((n, i) => n.trim() + (asText(from[i]).trim() === 'mail.ru' ? ' (Mail.ru)' : ''));
  for (const code of ['fr', 'ru']) if (fm['name_' + code]) other[code][1] = variants(code).join(' / ');
  for (const code in other) if (code !== lang && asText(other[code][1]) !== title && !out.some(f => f[1] === asText(other[code][1]))) add(other[code][0], other[code][1]);
  const known = [name, title, fm.name_en, fm.name_fr, fm.name_ru].map(n => plainKey(asText(n)));
  add('Also called', [...(lang === 'en' ? [] : variants(lang).slice(1)), ...listOf(fm.aliases).map(asText)].filter(a => a && !known.includes(plainKey(a))).slice(0, 4).join(', '));
  if (type === 'conflict') { add('State', fm.ruling); add('About', fm.about); return out; }
  if (type === 'statement') { add('Said by', fm.person); add('Work', fm.role); add('When', sayDay(fm.date)); add('About', fm.about); return out; }
  if (type === 'community') { add('By', fm.author); add('When', sayDay(fm.date)); add('About', fm.about); return out; }
  if (type === 'version-change') { for (const [label, value] of [['Game', fm.game], ['Version', fm.version], ['When', sayDay(fm.date)], ['Before', fm.before], ['After', fm.after], ['About', fm.about], ['How sure is it?', fm.status]]) add(label, value); return out; }
  if (type === 'company') { add('Work', fm.role); add('Country', fm.country); add('Active', fm.active); add('Works', fm.works); return out; }
  add('Era', fm.era);
  if (type !== 'item') add('When', fm.when);
  add('Who', fm.who);
  add('Where', fm.where);
  if (type === 'character') add('State', fm.status);
  add('In WAKFU', fm.in_wakfu);
  add('In DOFUS', fm.in_dofus);
  if (type === 'quest' || type === 'transcription') add('Part of', fm.part);
  if (['quest', 'item', 'transcription'].includes(type)) add('From', fm.work);
  if (type === 'source') { add('Released', fm.release); add('Does it count as canon?', fm.canon); add('Made by', fm.makers); }
  if (type === 'creator') { add('Work', fm.role); add('Active', fm.active); }
  if (type === 'event') add('How sure is it?', fm.status);
  add('First seen in', fm.first_seen);
  return out;
}

/** The picture of a note, but only together with its credit: { file, credit }, or null. The first one out of `game`, else the first of all. */
function pictureOf(text, game = '') {
  if (game) for (const m of text.matchAll(/!\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))\)/g)) {
    const file = decodeURIComponent(m[1] || m[2]);
    if (!new RegExp(` - ${game}\\b`).test(file)) continue;
    const under = text.slice(m.index).match(/\bPictures?: ([^\n]*?© ?[^.\n*]+)/);
    if (under && under[1].includes(game)) return { file, credit: plainText(under[1]).trim() };
  }
  const picture = text.match(/!\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))\)/);
  const credit = text.match(/\bPictures?: ([^\n]*?© ?[^.\n*]+)/);
  return picture && credit ? { file: decodeURIComponent(picture[1] || picture[2]), credit: plainText(credit[1]).trim() } : null;
}

/** Everything that speaks of a note, in groups: [{ type, notes }]. What is named by both, or often, comes first. */
function speakersOf(path, notes, links) {
  const here = links[path] || {};
  const order = KIND.map(k => k[0]);
  const by = new Map();
  for (const n of notes) {
    const times = (links[n.path] || {})[path];
    if (!times || n.path === path || !searchable(n)) continue;
    if (!by.has(n.type)) by.set(n.type, []);
    by.get(n.type).push({ note: n, close: times + (here[n.path] ? 5 : 0) });
  }
  return [...by].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([type, list]) => ({ type, notes: list.sort((a, b) => b.close - a.close || byName(a.note.name, b.note.name)).map(x => x.note) }));
}

/* ------------------------------------------------------------------ The file list on the left: groups, order and icons */

const TREE = 'file-explorer'; // Obsidian's own name for the file list

/** The groups of the list, and what stands in each: [name of the file or folder, icon, colour, what a folder is called in the reader's language]. */
const SHELVES = [
  ['The world', [['Characters', 'user', 'character', 'Characters'], ['Places', 'map-pin', 'place', 'Places'], ['Peoples', 'users', 'people', 'Peoples'], ['Groups', 'shield', 'people', 'Groups'],
    ['Events', 'flag', 'event', 'Events'], ['Objects', 'gem', 'object', 'Objects'], ['Phenomena', 'sparkles', 'object', 'Phenomena']]],
  ['From the games and series', [['Quests', 'scroll', 'quest', 'Quests'], ['Items', 'backpack', 'item', 'Game items'], ['Spells', 'wand', 'spells', 'Class spells'], ['Maps', 'map', 'place', 'Maps'], ['Transcriptions', 'book-open', 'text', 'Scenes and books']]],
  ['Not settled', [['Conflicts', 'split', 'question', 'Different versions'], ['Version changes', 'history', 'version', 'Changes between versions'], ['Community', 'help-circle', 'question', 'Fan theories and sites']]],
  ['Where it comes from', [['Sources', 'clapperboard', 'work', 'Works'], ['Creators', 'feather', 'maker', 'Creators'], ['Companies', 'building-2', 'maker', 'Companies'], ['Statements', 'message-circle', 'maker', 'What the creators said']]],
  ['Lists', [['Timeline.md', 'signpost'], ['Canon Conflicts.md', 'split'], ['Lore Changes by Version.md', 'history'], ['Translation Variants.md', 'languages'], ['World of Twelve Sources.md', 'clapperboard'], ['Creators and Companies.md', 'feather'], ['Source Links.md', 'link']]],
  ['About this vault', [['Updates.md', 'gift'], ['README.md', 'info'], ['README.fr.md', 'info'], ['README.ru.md', 'info'], ['Rules.md', 'scale'], ['Credits.md', 'heart'], ['Contributors.md', 'users'], ['Translations', 'languages', 'other', 'Notes in other languages'], ['Research help', 'search', 'other', 'Help out'], ['Templates', 'copy', 'other', 'Templates'], ['AGENTS.md', 'bot']]],
];
const MACHINES = ['_tools', 'docs']; // the scripts and the website, nothing to read here

/** Puts the names at the top of the vault in our order: [{ name, head, icon, kind, label }]. What the reader made stands first, so it is not lost. */
function shelve(names) {
  const known = new Set(SHELVES.flatMap(([, list]) => list.map(([name]) => name)));
  const out = names.filter(n => !known.has(n) && !MACHINES.includes(n)).map((name, i) => ({ name, head: i ? '' : 'Added by you', icon: '', kind: 'other', label: '' }));
  for (const [head, list] of SHELVES) {
    list.filter(([name]) => names.includes(name)).forEach(([name, icon, kind = 'work', label = ''], i) => out.push({ name, head: i ? '' : head, icon, kind, label }));
  }
  return out;
}

/** The page of a game: what it is about, where to start, and its mark (drawn by us). */
const WORLDS = {
  WAKFU: { what: 'The world after Ogrest\'s Chaos, when the seas took most of the land: the time of Yugo, of the nations and of a new balance between Wakfu and Stasis.',
    start: ['WAKFU (MMORPG)', 'Wakfu (TV series)', 'Ogrest\'s Chaos', 'Yugo', 'Stasis'], mark: 'M0 0C1.5 -2 4 -.5 3.4 2C2.6 5 -2.6 5.4 -4.4 2C-6.4 -2.4 -3 -7 1.6 -7C5.6 -7 8 -4 8 -.5' },
  DOFUS: { what: 'The time before the flood, from year 0 to about 650: Bonta against Brakmar, and heroes who hunt the six Dofus, the eggs of dragons.',
    start: ['DOFUS (MMORPG)', 'Primordial Dofus', 'Bonta', 'Brakmar', 'Joris Jurgen'], mark: 'M0 -8.5C4 -8.5 6.6 -2 6.6 2A6.6 6.6 0 0 1 -6.6 2C-6.6 -2 -4 -8.5 0 -8.5ZM-6 0L-2.6 2.2L0 -.6L2.6 2.2L6 0' },
  Waven: { what: 'The newest time, around year 1000: a second flood has drowned the world, and those who are left live on islands given by their gods.',
    start: ['Waven', 'Great Wave', 'Beginning of the Waven era', 'The Art of Waven', 'Lance Dur'], mark: 'M-8.5 4.5C-5.5 4.5 -5 -5.5 1 -5.5C5 -5.5 6.4 -1.6 4 .2C2.4 1.4 .4 .2 1.2 -1.4M-8.5 8C-6 5.6 -4 5.6 -1.8 8S3 8 4.6 6.6S7.4 6 8.5 7' },
};

/** The pages of Lore Home that have a button of their own: name, icon, title. Every other name in `play` is a page inside them. */
const OWN = [['guide', 'book-open', 'Guide', 'Open the guide'], ['start', 'compass', 'Where to start', 'Open "Where to start"'], ['games', 'gamepad-2', 'Mini-games', 'Open the mini-games']];
const ownOf = play => play === 'guide' || play === 'start' ? play : ['games', 'who', 'guess', 'choose'].includes(play) ? 'games' : '';
/** The guide with the moving examples. It is a page of our own website, in three languages. */
const ANIMATED = 'https://toru8p.github.io/KrosmozLorePoint/';
/** What a reader may want to do: where it leads, the wish, what is there, the chapter of the animated guide. */
const WISHES = [
  ['search', 'Look someone or something up', 'One search for all notes. It knows English, French and Russian names, forgives small mistakes and also looks inside the facts.'],
  ['start', 'Know what to watch first', 'The series, films, comics and webtoons in an order that is easy to follow. Five ways to look at it.'],
  ['lore-timeline', 'Follow the story', 'All events in order, from the beginning of the world. You can also follow the life of one character.', 'guide-timeline'],
  ['lore-map', 'See where things happened', 'The maps of the games. Click a place to read what happened there and who has to do with it.', 'guide-map'],
  ['lore-mysteries', 'Puzzle over open questions', 'What nobody knows yet, and where sources tell different stories. You see both sides and decide for yourself.', 'guide-mysteries'],
  ['lore-calendar', 'Find out what day it is', 'Feasts, birthdays and old events for each day in the World of Twelve.', 'guide-calendar'],
  ['lore-connections', 'See who belongs together', 'Type a name and see everything connected to it, or find the way from one name to another.', 'guide-graph'],
  ['lore-quests', 'Read the quests as a story', 'Why each quest starts, what you are asked to do, what you get and what comes next.', 'guide-quests'],
  ['lore-sources', 'Find a game, series or book', 'Every work the lore comes from: when it came out, who made it and which notes use it.', 'guide-sources'],
  ['lore-report', 'Tell us something', 'A mistake, something new, a question or a translation. You pick from lists, and the form on GitHub is filled in for you.'],
  ['games', 'Just have fun', 'Guess a character, choose your favourite, or watch a life go by.'],
];
const KNOW = [
  ['help-circle', 'Lost on a page?', '"Show me around" explains the page you are on in a few short steps. The same button stops the tour.'],
  ['layers', 'Only one game', 'Pick WAKFU, DOFUS or Waven on the home page, and every plugin shows only that game.'],
  ['arrow-right', 'From one plugin to the next', 'Under a name you find "See it in". It shows the same person or event in another plugin, and "Back to" brings you back.'],
  ['shield', 'No spoilers', 'Tell the home page how far you have watched the Wakfu series, and later parts stay hidden.'],
  ['type', 'Easier to read', '"Aa" is a font for readers with dyslexia. The sun and moon switch between light and dark. Light mode on the home page leaves out big movements.'],
  ['bookmark', 'Keep what you like', 'Bookmark a card and find it again on the home page. Only you can see your bookmarks.'],
  ['share-2', 'Show it to friends', '"Share" copies a link, a picture or a text. You choose what goes in: the character, the summary or one fact.'],
];
const TRUST = [['Official', 'We read it in something Ankama published.'], ['Said by the staff', 'Someone from Ankama said it, for example in an interview.'], ['Told by a wiki or the press', 'We have not checked the original yet.'], ['Not official', 'Theories and opinions of fans. They are kept apart from the facts.']];
/** Where to start: the order and the links come from readers (January 2027). Story, id, title, what it is, w watch or r read, big in the drawing, short title, note. */
const WORKS = [
  ['wakfu', 's1', 'Wakfu, season 1', 'Series · 2008 · 26 episodes', 'w', 1, '', 'Wakfu (TV series)'],
  ['wakfu', 'shak', 'Shak Shaka', 'Comic', 'r', 0, '', 'Shak Shaka'],
  ['wakfu', 'mini', 'Mini-Wakfu', 'Very short episodes · a joke, not serious lore', 'w', 0, '', 'Mini-Wakfu'],
  ['wakfu', 'goultard', 'Goultard the Barbarian', 'Short film · 2007', 'w', 0, '', 'Goultard the Barbarian'],
  ['wakfu', 'nox', 'Noximilien the Watchmaker', 'Special episode · 2010', 'w', 0, '', 'Noximilien the Watchmaker (special)'],
  ['wakfu', 'ogrest', 'Ogrest, the Legend', 'Special · 2011 · 45 minutes', 'w', 0, '', 'Ogrest the Legend'],
  ['wakfu', 'heroes', 'Wakfu Heroes', 'Comics · from 2010', 'r', 0, '', 'Wakfu Heroes'],
  ['wakfu', 's2', 'Wakfu, season 2', 'Series · 2011 · 26 episodes', 'w', 1, '', 'Wakfu (TV series)'],
  ['wakfu', 'remington', 'Remington', 'Comics · from 2010', 'r', 0, '', 'Remington (comic)'],
  ['wakfu', 'maskemane', 'Maskemane', 'Comics · 2011', 'r', 0, '', 'Maskemane (comic)'],
  ['wakfu', 'manga', 'Wakfu (manga)', 'Manga · from 2012 · 5 volumes', 'r', 0, '', 'Wakfu (manga)'],
  ['wakfu', 'ova', 'The Quest for the Six Eliatrope Dofus', 'Three specials · 2014', 'w', 1, 'Six Eliatrope Dofus', 'Wakfu The Quest for the Six Eliatrope Dofus'],
  ['wakfu', 's3', 'Wakfu, season 3', 'Series · 2017 · 13 episodes', 'w', 1, '', 'Wakfu (TV series)'],
  ['wakfu', 'oropo', 'Oropo: Battle for the Eliacube', 'Special · 2023', 'w', 0, '', 'Oropo Battle for the Eliacube'],
  ['wakfu', 's4', 'Wakfu, season 4', 'Series · 2024 · 13 episodes', 'w', 1, '', 'Wakfu (TV series)'],
  ['wakfu', 's5', 'Wakfu, season 5', 'Series · not out yet', 'w', 1, '', 'Wakfu season 5'],
  ['wakfu', 'wave', 'Wakfu: The Great Wave', 'Webtoon and manga · from 2024', 'r', 1, 'The Great Wave', 'Wakfu The Great Wave'],
  ['dofus', 'kerubim', 'The Treasures of Kerubim', 'Series · 2013 · 52 episodes', 'w', 1, '', 'Dofus - The Treasures of Kerubim'],
  ['dofus', 'julith', 'Dofus, Book 1: Julith', 'Film · 2016 · 108 minutes', 'w', 1, '', 'Dofus Book 1 - Julith'],
  ['dofus', 'welsh', 'Welsh & Shedar', 'Series · 2026 · 12 episodes', 'w', 1, '', 'Welsh & Shedar'],
  ['lance', 'lance', 'The Last Adventure of Count Lance Dur', 'Series · 2023 · 7 episodes', 'w', 1, 'Lance Dur', 'Lance Dur (series)'],
  ['lance', 'cire', 'Cire Momore', 'Webtoon · 2023', 'r', 1, '', 'Cire Momore (webtoon)'],
  ['lance', 'externam', 'Tales from Externam', 'Webtoon · since 2025', 'r', 1, '', 'Tales from Externam'],
  ['monster', 'oak', 'Dofus Monster 1: The Soft Oak', 'Comic · 2007', 'r', 1, 'The Soft Oak', 'Dofus Monster'],
].map(([c, id, title, facts, kind, big, short, note], i, all) => ({ c, id, title, facts, kind, big: !!big, short: short || title, note, n: c === 'wakfu' || c === 'dofus' ? all.slice(0, i).filter(w => w[0] === c).length + 1 : 0 }));
/** One work can have as many links as it needs. The last mark: the stop before the Wakfu work says it already. */
const WORK_LINKS = [['oak', 's1', 'The Soft Oak is also in season 1.'], ['oak', 'externam', 'One of the tales needs The Soft Oak.'], ['s2', 'externam', 'One of the tales needs season 2.'], ['lance', 's4', 'Linked, in any order.'], ['lance', 's5', 'Linked, in any order.'],
  ['lance', 'wave', 'Probably linked.', 1], ['kerubim', 'ova', 'Kerubim first: the cat comes back in these specials.', 1], ['kerubim', 'wave', 'Linked with each other.', 1], ['welsh', 'wave', 'The Great Wave is easier to follow after it.', 1]];
const STORIES = { wakfu: ['Wakfu', 'You can follow the main story without Dofus.', 'W'], dofus: ['Dofus', 'Stands on its own. Watch it before, after or in between Wakfu.', 'D'],
  lance: ['Lance Dur', 'Stands on its own. Cire Momore can come before or after the series, but before the tales.', 'L'], monster: ['Dofus Monster', 'A comic on its own, linked with two other stories.', 'M'] };
/** A stop in front of a work: the question, the hint, the works named in it, the title on the metro. */
const STOPS = { ova: ['Seen Dofus yet?', 'Watch {0} before number 12. Kerubim, the cat, comes back there.', ['kerubim'], 'Change here for Dofus'],
  wave: ['Seen all of Dofus?', 'Number 17 is easier to follow after {0}. It is also linked with {1}, and probably with {2}.', ['welsh', 'kerubim', 'lance'], 'Change here for the rest of Dofus'] };
const START_VIEWS = [['trail', 'Trail'], ['sky', 'Night sky'], ['metro', 'Metro'], ['one', 'One at a time'], ['ask', 'Questions']];
const workAt = id => WORKS.find(w => w.id === id);
const storyOf = c => WORKS.filter(w => w.c === c);
/** A story with its stops: { stop } stands in front of its work. */
const wayOf = c => storyOf(c).flatMap(w => c === 'wakfu' && STOPS[w.id] ? [{ stop: w.id }, w] : [w]);
const spotIn = one => one.stop ? 'stop-' + one.stop : one.id;
/** What a work goes with: [[work, reason]]. `all`: also what a stop says already. */
const goesWith = (id, all) => WORK_LINKS.filter(([a, b, , told]) => (a === id || b === id) && (all || !(told && b === id))).map(([a, b, why]) => [workAt(a === id ? b : a), why]);
/** "one:ova" -> ['one', 'ova']. Anything unknown opens the trail. */
function startSpot(text) {
  const [view, at = ''] = asText(text).split(':');
  if (!START_VIEWS.some(v => v[0] === view)) return ['trail', ''];
  return [view, view === 'ask' ? (/^[wd]\.(all|see)$/.test(at) ? at : 'w.all') : view === 'one' ? (Object.keys(STORIES).flatMap(wayOf).some(w => spotIn(w) === at) ? at : 's1') : ''];
}
/** The own list out of two answers, "d.see": [{ work, why }]. */
function myList(answers) {
  const [first, kind] = answers.split('.'), list = [], put = (id, why = '') => list.push({ work: workAt(id), why });
  if (first === 'd') for (const w of storyOf('dofus')) put(w.id);
  for (const w of storyOf('wakfu').filter(x => kind === 'all' || x.kind === 'w')) {
    if (first === 'w' && w.id === 'ova') put('kerubim', 'Here, because Kerubim, the cat, comes back in the next one');
    if (first === 'w' && w.id === 'wave') { put('julith'); put('welsh', 'Here, because it makes the next one easier to follow'); }
    put(w.id);
  }
  if (first === 'w' && kind !== 'all') { put('julith'); put('welsh'); }
  return list;
}
const workLine = (w, i) => `${i ? i + '. ' : '- '}${tr(w.title)} (${tr(w.facts)})`;
const stopLine = id => `${tr(STOPS[id][0])} ${tr(STOPS[id][1], ...STOPS[id][2].map(w => tr(workAt(w).title)))}`;
/** The list as words, to paste into a chat. */
function startText(view, at) {
  if (view === 'ask') return myList(at).map(({ work, why }, i) => workLine(work, i + 1) + (why ? `\n   ${tr(why)}` : '')).join('\n');
  if (view === 'one') return '';
  return Object.keys(STORIES).map(c => `${tr(STORIES[c][0]).toUpperCase()}\n${tr(STORIES[c][1])}\n` + wayOf(c).map(w => {
    if (w.stop) return `   > ${stopLine(w.stop)}`;
    const near = goesWith(w.id).map(l => tr(l[0].title));
    return workLine(w, w.n) + (near.length ? `\n   ${tr('Goes with')}: ${near.join(', ')}` : '');
  }).join('\n')).join('\n\n');
}
/** The picture behind the night sky as plain shapes: [tag, attributes, group]. The same width always gives the same sky. */
function nightSky(w, h) {
  const out = [], put = (tag, attr, group = 0) => out.push([tag, attr, group]);
  let seed = 7;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const block = (x, y, a, b, fill, opacity, group) => put('rect', { x: x.toFixed(1), y: y.toFixed(1), width: a, height: b, fill, opacity }, group);
  for (let i = 0; i < w * h / 6500; i++) {
    const z = r(), q = z > .96 ? 3.5 : z > .75 ? 2.2 : 1.4, fill = r() > .9 ? '#f0b45c' : r() > .5 ? '#e9f7f3' : '#7fe3d2', x = r() * w, y = r() * Math.max(h - 130, 1), light = (.16 + r() * (q > 3 ? .5 : .34)).toFixed(2);
    block(x, y, q, q, fill, light, q > 2 && r() > .5 ? 1 + i % 3 : 0);
  }
  const side = w < 600 ? 32 : 44, mx = w - side - (w < 600 ? 18 : 34), my = 18;
  put('rect', { x: mx, y: my, width: side, height: side, rx: 8, fill: '#f3d9a6', opacity: .72 });
  block(mx + side * .2, my + side * .24, side * .2, side * .2, '#c99a55', .35);
  block(mx + side * .56, my + side * .52, side * .26, side * .26, '#c99a55', .3);
  for (const [low, high, fill, lit] of [[70, 150, '#103f3c'], [40, 104, '#0c302f', 1], [14, 50, '#082121']]) {
    for (let x = -10; x < w;) {
      const a = 24 + Math.round(r() * 46), b = low + Math.round(r() * (high - low));
      block(x, h - b, a + 1, b, fill, 1);
      if (lit) for (let k = 0; k < 2; k++) if (r() > .72) block(x + 6 + r() * (a - 16), h - b + 9 + r() * Math.max(b - 26, 1), 4, 5, '#f0b45c', .55);
      x += a;
    }
  }
  return out;
}
/** The map as a picture to share, drawn like the view that is open, but plain: squares, short titles and arrows. `hue`: name of a colour -> colour. The scene is measured first and drawn second. */
function drawStartMap(canvas, view, at, hue) {
  const W = 1200, PAD = 48, FOOT = 92, g = canvas.getContext('2d'), plain = '"Segoe UI", system-ui, Roboto, sans-serif', proud = lang === 'ru' ? plain : `"Trebuchet MS", ${plain}`;
  const tint = c => hue('s-' + c[0]), step = one => ({ work: one.stop ? null : one, stop: one.stop, n: one.stop ? '!' : one.n || '•', c: one.stop ? 'dofus' : one.c });
  let dry = true;
  const tall = draw => { const was = dry; dry = true; const high = draw(); dry = was; return high; };
  const words = (text, x, y, room, size, { bold = 400, colour = hue('ink'), side = 'left', face = plain } = {}) => {
    g.font = `${bold} ${size}px ${face}`;
    const lines = wrapWords(text, room, t => g.measureText(t).width);
    if (!dry) { g.fillStyle = colour; g.textAlign = side; lines.forEach((line, i) => g.fillText(line, x, y + size + i * size * 1.28)); g.textAlign = 'left'; }
    return lines.length * size * 1.28;
  };
  const block = (x, y, w, h, r, fill, stroke = '') => {
    if (dry) return;
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
  };
  const number = (x, y, side, { n, c }) => { // around its middle
    block(x - side / 2, y - side / 2, side, side, 9, tint(c));
    if (dry) return;
    g.font = `700 ${Math.round(side * .42)}px ${plain}`;
    g.fillStyle = hue('s-on');
    g.textAlign = 'center';
    g.fillText(String(n), x, y + side * .15);
    g.textAlign = 'left';
  };
  const arrow = (points, colour, free) => { // a line with soft corners and a clean head; `free`: the order does not matter
    if (dry) return;
    const [[ax, ay], [bx, by]] = points.slice(-2), turn = Math.atan2(by - ay, bx - ax), head = a => [bx - 11 * Math.cos(turn + a), by - 11 * Math.sin(turn + a)];
    g.strokeStyle = colour;
    g.lineWidth = 3;
    g.lineCap = g.lineJoin = 'round';
    g.setLineDash(free ? [1, 9] : []);
    g.beginPath();
    g.moveTo(...points[0]);
    points.slice(1).forEach((p, i) => { if (points[i + 2]) g.arcTo(...p, ...points[i + 2], 9); else g.lineTo(...p); });
    g.stroke();
    g.setLineDash([]);
    if (free) return;
    g.beginPath();
    g.moveTo(...head(.6));
    g.lineTo(bx, by);
    g.lineTo(...head(-.6));
    g.stroke();
  };
  /** The words of a step: only its short title. Gives back the height. */
  const tell = (one, x, y, room, side = 'left', size = 22) => {
    const from = y;
    if (one.stop) return words(tr('First {0}', tr(workAt(STOPS[one.stop][2][0]).title)), x, y, room, size - 2, { bold: 600, colour: tint('dofus'), side });
    const w = one.work, start = view !== 'ask' && { s1: 'Start here', kerubim: 'Or start here' }[w.id];
    if (start) y += words(tr(start), x, y, room, 17, { bold: 700, colour: tint(w.c), side }) + 2;
    return y - from + words(tr(w.short), x, y, room, size, { bold: w.big ? 700 : 400, side });
  };
  /** Steps in rows that turn back at the end, like the night sky. */
  const snake = (all, x, y, room, many) => {
    const cell = room / many, rows = [], mid = i => { const r = Math.floor(i / many); return x + cell * ((r % 2 ? many - 1 - i % many : i % many) + .5); };
    const top = one => (one.work && one.work.big ? 58 : 46) / 2;
    for (let i = 0; i < all.length; i += many) { rows.push(y + 30); y += 72 + Math.max(...all.slice(i, i + many).map(one => tall(() => tell(one, 0, 0, cell - 34, 'center', 20)))) + 20; }
    const here = i => rows[Math.floor(i / many)];
    all.forEach((one, i) => {
      if (i) {
        const a = all[i - 1], g1 = Math.sign(mid(i) - mid(i - 1)), colour = tint(one.c === a.c ? one.c : 'wakfu'), free = a.work && a.work.id === 'lance' && one.work && one.work.id === 'cire';
        if (here(i) === here(i - 1)) arrow([[mid(i - 1) + g1 * (top(a) + 10), here(i)], [mid(i) - g1 * (top(one) + 12), here(i)]], colour, free);
        else { const out = Math.floor((i - 1) / many) % 2 ? -1 : 1, edge = mid(i) + out * (cell / 2 - 4); arrow([[mid(i - 1) + out * (top(a) + 10), here(i - 1)], [edge, here(i - 1)], [edge, here(i)], [mid(i) + out * (top(one) + 12), here(i)]], colour); }
      }
      number(mid(i), here(i), top(one) * 2, one);
      tell(one, mid(i), here(i) + 36, cell - 34, 'center', 20);
    });
    return y;
  };
  /** A story as a list from top to bottom. `frame`: in a box of its own colour. */
  const list = (c, x, y, room, frame = true) => {
    const draw = () => {
      let at_ = y + 20;
      at_ += words(tr(STORIES[c][0]), x + 22, at_, room - 44, 26, { bold: 700, colour: tint(c), face: proud }) + 14;
      const all = wayOf(c).map(step);
      all.forEach((one, i) => {
        const high = Math.max(tall(() => tell(one, 0, 0, room - 96, 'left', 20)), 38), next = all[i + 1];
        number(x + 41, at_ + 19, one.work && one.work.big ? 38 : 32, one);
        tell(one, x + 74, at_ + Math.max(0, 19 - tall(() => tell(one, 0, 0, room - 96, 'left', 20)) / 2), room - 96, 'left', 20);
        if (next) arrow([[x + 41, at_ + 44], [x + 41, at_ + high + 38]], tint(c), one.work && one.work.id === 'lance');
        at_ += high + 46;
      });
      return at_ - 24 - y;
    };
    const high = tall(draw);
    if (frame) block(x, y, room, high, 14, hue('panel'), tint(c));
    draw();
    return y + high;
  };
  const inner = W - PAD * 2;
  const scene = {
    trail: y => {
      const all = wayOf('wakfu').map(step), room = 690, mid = i => PAD + room / 2 + 105 * [-1, 0, 1, 1, 0, -1][i % 6];
      let now = y + 10, last = 0;
      all.forEach((one, i) => {
        const right = i % 6 === 2 || i % 6 === 3, space = (right ? mid(i) - PAD : PAD + room - mid(i)) - 46, high = tall(() => tell(one, 0, 0, space));
        const from = now;
        now += i ? 88 : Math.max(high, 46) / 2;
        if (i) { const turn = now - 46; arrow(mid(i) === mid(i - 1) ? [[mid(i), from + 30], [mid(i), now - 32]] : [[mid(i - 1), from + 30], [mid(i - 1), turn], [mid(i), turn], [mid(i), now - 32]], tint('wakfu')); }
        number(mid(i), now, 46, one);
        tell(one, mid(i) + (right ? -38 : 38), now - high / 2, space, right ? 'right' : 'left');
        last = high;
      });
      let low = y;
      for (const c of ['dofus', 'lance', 'monster']) low = list(c, PAD + room + 30, low, inner - room - 30) + 22;
      return Math.max(now + last / 2, low);
    },
    sky: y => {
      const title = (c, x, top, room) => top + words(tr(STORIES[c][0]), x, top, room, 28, { bold: 700, colour: tint(c), face: proud }) + 14;
      y = snake(wayOf('wakfu').map(step), PAD, title('wakfu', PAD, y, inner - 120), inner, 6) + 12;
      const half = (inner - 40) / 2;
      const a = snake(storyOf('dofus').map(step), PAD, title('dofus', PAD, y, half), half, 3), b = snake(storyOf('lance').map(step), PAD + half + 40, title('lance', PAD + half + 40, y, half), half, 3);
      y = Math.max(a, b) + 12;
      return snake(storyOf('monster').map(step), PAD, title('monster', PAD, y, inner), 240, 1);
    },
    metro: y => {
      const half = (inner - 28) / 2;
      let low = y;
      for (const c of ['dofus', 'lance', 'monster']) low = list(c, PAD + half + 28, low, half) + 22;
      return Math.max(list('wakfu', PAD, y, half), low);
    },
    one: y => {
      const way = Object.keys(STORIES).map(wayOf).find(all => all.some(w => spotIn(w) === at)), i = way.findIndex(w => spotIn(w) === at), one = way[i], near = one.stop ? [] : goesWith(one.id, true);
      y += words(tr(STORIES[(one.stop ? way[0] : one).c][0]), PAD, y, inner, 28, { bold: 700, colour: tint(way[0].c || 'wakfu'), face: proud }) + 18;
      const part = way.slice(Math.max(0, i - 1), i + 2), cell = inner / part.length, mine = part.indexOf(one), top = y;
      block(PAD + cell * mine + 8, top - 6, cell - 16, tall(() => snake(part.map(step), PAD, top + 8, inner, part.length)) - top + 2, 14, hue('panel'), tint(one.stop ? 'dofus' : one.c));
      y = snake(part.map(step), PAD, top + 8, inner, part.length) + 16;
      if (one.stop) return y + words(stopLine(one.stop), PAD, y, inner, 24);
      if (near.length) y += words(tr('Goes with'), PAD, y, inner, 24, { bold: 700, face: proud }) + 12;
      for (const [w] of near) {
        block(PAD, y + 4, 26, 26, 7, tint(w.c));
        y += words(tr(w.short), PAD + 42, y + 2, inner - 42, 22, { colour: tint(w.c) }) + 16;
      }
      return y;
    },
    ask: y => { const mine = myList(at); y += words(tr('Your list: {0} works', mine.length), PAD, y, inner, 28, { bold: 700, face: proud }) + 16; return snake(mine.map(({ work }, i) => ({ ...step(work), n: i + 1 })), PAD, y, inner, 6); },
  }[view];
  const whole = () => scene(PAD + words(tr('Where to start'), PAD, PAD - 8, inner - 120, 46, { bold: 700, face: proud }) + 14);
  const H = Math.max(630, Math.ceil(whole()) + 26 + FOOT);
  Object.assign(canvas, { width: W, height: H });
  g.fillStyle = hue('bg');
  g.fillRect(0, 0, W, H);
  dry = false;
  whole();
  cardFoot(g, W, H, PAD, hue);
}
/* ------------------------------------------------------------------ The game "Who am I?" */

/** The lines of a profile that make a clue, from the vaguest to the one that nearly tells the name: [in the note, on the screen]. */
const CLUES = [['Kind', 'Kind'], ['Era', 'Era'], ['People or class', 'People or class'], ['Appears in', 'Appears in'], ['Died', 'Died'], ['Born', 'Born'], ['Home', 'Where they live'], ['Groups', 'Groups'], ['Powers', 'Powers'], ['Family', 'Family']];
const VAGUE = ['Kind', 'Era', 'Appears in'];
const TITLES = /^(the|and|von|van|les|des|god|goddess|king|queen|prince|princess|count|lord|lady|sir|master|captain|general|doctor|great|old|young|father|mother|brother|sister|roi|reine|comte|dieu|maître|для|или)$/i;

const namesOf = ({ name, fm }) => [name, fm.name_en, fm.name_fr, fm.name_ru, ...listOf(fm.aliases)].flatMap(n => asText(n).split(' / ')).map(n => n.replace(/\([^)]*\)/g, '').trim()).filter(Boolean);
const partsOf = note => [...new Set(namesOf(note).flatMap(n => n.split(/[\s\-–'’.,"]+/)).filter(w => w.length > 2 && !TITLES.test(w)).map(w => w.toLowerCase()))];

/** A text without the name it is about: "Otomai's Disciples" becomes "…'s Disciples". */
function hideName(text, note) {
  const words = [...namesOf(note), ...partsOf(note)].sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (/^\p{L}{4,}$/u.test(w) ? '\\p{L}{0,3}' : /^\p{L}{3}$/u.test(w) ? 's?' : '')); // Eniripsas is as clear as Eniripsa
  return words.length ? text.replace(new RegExp(`(?<![\\p{L}\\d])(?:${words.join('|')})(?![\\p{L}\\d])`, 'giu'), '…').replace(/…(\s+…)+/g, '…') : text;
}

/** The clues of a character: [name of the line, text], or nothing when the note tells too little for a fair question. */
function cluesOf(note, text) {
  const rows = new Map([['Era', asText(note.fm.era)]]);
  const profile = (text.match(/\n## Profile\n([\s\S]*?)(?=\n## |$)/) || [, ''])[1];
  for (const row of profile.split('\n')) {
    const cells = row.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());
    if (cells.length === 2 && cells[1]) rows.set(cells[0], cells[1]);
  }
  const clue = value => {
    let said = hideName(plainText(value), note);
    if (said.length > 150) said = said.slice(0, 150).replace(/[;,.(]?\s*\S*$/, '') + '…';
    return /^(unknown|none|not |no |alive\b)/i.test(said) || !/\p{L}{3}/u.test(said) ? '' : said;
  };
  const found = CLUES.map(([key, label]) => [label, clue(rows.get(key) || '')]).filter(c => c[1]);
  const short = clue(asText(note.fm.summary));
  if (!short || found.filter(c => !VAGUE.includes(c[0])).length < 2) return [];
  return [...found, ['In short', short]];
}

const shuffled = list => { const all = [...list]; for (let i = all.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; } return all; };

/** The next life to play. Nobody comes twice before everybody had a turn. `left`: those who still wait for theirs. */
function nextLife(paths, left = []) {
  const waiting = left.filter(p => paths.includes(p));
  const [path = '', ...rest] = waiting.length ? waiting : shuffled(paths);
  return { path, left: rest };
}

const FILLER = /^(later|with|from|first|also|their|known|wiki|some|this|that|then|many|into|after|before|among)$/;
const wordsIn = text => new Set((text.toLowerCase().match(/[\p{L}\d]+/gu) || []).filter(w => w.length > 2 && !FILLER.test(w)));

/** True when a clue cannot be meant for the other one: our note about them has the same line, and it says something else. */
function tellsApart([label, text], other) {
  const line = other.find(c => c[0] === label);
  if (!line) return false; // we do not know, so the clue might fit
  const there = wordsIn(line[1]);
  return [...wordsIn(text)].some(w => !there.has(w));
}

/**
 * A fair question: one of the two clues at the start rules out all three wrong names, and no clue fits everybody.
 * `candidates` is [{ note, clues }], the best first. Gives { others, clues }, or null when the notes do not allow it.
 */
function fairQuestion(clues, candidates) {
  for (const lead of shuffled(clues.filter(c => !VAGUE.includes(c[0]) && c[0] !== 'In short'))) {
    const others = candidates.filter(c => tellsApart(lead, c.clues)).slice(0, 3);
    if (others.length < 3) continue;
    const some = clues.filter(c => c !== lead && c[0] !== 'In short' && others.some(o => tellsApart(c, o.clues)));
    const start = some.find(c => VAGUE.includes(c[0])) || some[0];
    const rest = some.filter(c => c !== start).slice(-4);
    return { others: others.map(o => o.note), clues: [...(start ? [start] : []), lead, ...rest, clues[clues.length - 1]] };
  }
  return null;
}

/** Others who could be meant, the best first: of the same kind where possible, never one whom a clue names. */
function othersFor(note, clues, people) {
  const said = clues.map(c => c[1]).join(' ').toLowerCase(), mine = partsOf(note);
  const fair = shuffled(people.filter(p => p.path !== note.path && partsOf(p).every(w => !mine.includes(w) && !said.includes(w))));
  return [...fair.filter(p => asText(p.fm.kind) === asText(note.fm.kind)), ...fair.filter(p => asText(p.fm.kind) !== asText(note.fm.kind))].slice(0, 16);
}

/** How far down the list of known characters a question may go: the longer the streak, the further. */
const reach = (streak, all) => Math.min(all, streak < 3 ? 60 : streak < 8 ? 150 : all);

/* ------------------------------------------------------------------ The game "Choose one" */

const ROUND = 30; // so many characters meet in one round

/** A new round: two characters stand there, the others wait. */
const newRound = (paths, game = '', first = []) => { const all = [...first, ...shuffled(paths.filter(p => !first.includes(p)))].slice(0, ROUND); return { game, pair: all.slice(0, 2), left: all.slice(2), champion: '', streak: 0, past: [], top: { path: '', streak: 0 } }; };

/** The chosen one stays where it is. The other is out for this round, and the next one takes its place. */
function choose(round, path) {
  const streak = round.champion === path ? round.streak + 1 : 1;
  const [next, ...left] = round.left;
  const past = [{ won: path, lost: round.pair.find(p => p !== path) }, ...round.past]; // the newest first
  return { ...round, champion: path, streak, left, past, pair: next ? round.pair.map(p => p === path ? p : next) : [path], top: streak > round.top.streak ? { path, streak } : round.top };
}

/** The choices of a round, one entry for each streak, the newest first: who was chosen, and over whom. */
function runsOf(past) {
  const runs = [];
  for (const { won, lost } of past) { const last = runs[runs.length - 1]; if (last && last.won === won) last.lost.push(lost); else runs.push({ won, lost: [lost] }); }
  return runs;
}

/* The choices inside a link: four signs for each character in the order they came, then one bit for each match. Nothing is kept anywhere else. */
const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** Four signs for a character, made from the name, so that new notes do not change old links. */
function signOf(path) {
  let n = 2166136261;
  for (const ch of baseName(path)) n = Math.imul(n ^ ch.codePointAt(0), 16777619) >>> 0;
  n = (n ^ n >>> 24) & 0xffffff;
  return [18, 12, 6, 0].map(at => SIGNS[n >> at & 63]).join('');
}
/** `past`: the newest first, as a round keeps it. '' when it is empty or broken. */
function packChoices(past) {
  const all = [...past].reverse(), people = [], bits = [];
  for (const { won, lost } of all) {
    const stood = bits.length ? all[bits.length - 1].won : won;
    if (stood !== won && stood !== lost) return '';
    if (!people.length) people.push(stood);
    people.push(stood === won ? lost : won);
    bits.push(stood === won ? 0 : 1);
  }
  let tail = '';
  for (let i = 0; i < bits.length; i += 6) tail += SIGNS[[0, 1, 2, 3, 4, 5].reduce((n, k) => n * 2 + (bits[i + k] || 0), 0)];
  return people.map(signOf).join('') + tail;
}
/** The choices of a link, the newest first, or null when it is no such link or a character has no note any more. */
function unpackChoices(code, paths) {
  const text = asText(code);
  let count = 1;
  while (count < ROUND && 4 * (count + 1) + Math.ceil(count / 6) < text.length) count++;
  if (4 * (count + 1) + Math.ceil(count / 6) !== text.length || count >= ROUND || !/^[\w-]+$/.test(text)) return null;
  const by = new Map(paths.map(p => [signOf(p), p])), people = Array.from({ length: count + 1 }, (_, i) => by.get(text.slice(i * 4, i * 4 + 4)));
  if (people.some(p => !p) || new Set(people).size !== people.length) return null;
  const past = [];
  let stood = people[0];
  for (let i = 0; i < count; i++) {
    const fresh = people[i + 1], wins = SIGNS.indexOf(text[4 * (count + 1) + Math.floor(i / 6)]) >> 5 - i % 6 & 1;
    past.unshift(wins ? { won: fresh, lost: stood } : { won: stood, lost: fresh });
    if (wins) stood = fresh;
  }
  return past;
}

/** Names as a short list: "A, B, C and 5 more". */
const fewNames = (names, most = 3) => new Intl.ListFormat(lang === 'en' ? 'en-GB' : lang).format(names.length > most + 1 ? [...names.slice(0, most), tr('{0} more', names.length - most)] : names);

/** A round from an earlier visit, if it is whole, of this game, and all its characters still have a note. */
function sameRound(saved, game, known) {
  const paths = saved && Array.isArray(saved.pair) && Array.isArray(saved.left) ? [...saved.pair, ...saved.left] : [];
  return paths.length && saved.pair.length < 3 && saved.game === game && Array.isArray(saved.past) && saved.top && paths.every(p => known.has(p)) ? saved : null;
}

/* ---- The facts themselves: every row of every "Facts" table, to search, to copy and to correct ---- */

const FACT = ['n', 'what', 'who', 'why', 'when', 'status', 'source'];
const GAPS = [['why', 'The reason'], ['when', 'The date'], ['who', 'The person']];
const isGap = text => /^(unknown|none|\?|)\.?$/i.test(asText(text));

/** The rows of the table "Facts" of a note: [{ n, what, who, why, when, status, source }]. */
const factRows = text => rowsUnder(text, 'Facts').filter(row => /^\d+$/.test(row[0]) && row[1]).map(row => Object.fromEntries(FACT.map((name, i) => [name, asText(row[i])])));

/** The work a fact comes from. Websites are not named here: the link to them stands in the note. */
const SITES = /wiki|fandom|blog|\.(com|fr|gg|org|net|io|tv|be|de|es|ru)\b|https?:|dofusdb|jeuxonline|gamosaurus|otakia|bedetheque|krozmotion|smythposium|youtube|twitter|facebook|reddit|instagram|imdb|anilist|forum|board|website|krosmoz (fr|en)/i;
const OUR_WORKS = /\b(DOFUS|WAKFU|Dofus Touch) (book|quest)|rulebook/;
function workOf(source) {
  const raw = asText(source), inside = /\s*\((?:[^()]|\([^()]*\))*\)/g;
  const all = plainText(raw);
  // A link to a page on the web counts only when a book, a quest or a rulebook stands behind it.
  if (/\]\(https?:/.test(raw.replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '')) && !OUR_WORKS.test(all)) return '';
  const text = all.replace(inside, part => SITES.test(part) || /^\s*\((WAKFU|DOFUS|Waven)\)$/.test(part) ? '' : part).replace(/\s+/g, ' ').trim();
  return !text || SITES.test(text) ? '' : text;
}

/** Words that say nothing about what is looked for. */
const EMPTY = new Set('a an the of in on at to and or is was were are be his her its their he she it they by for with from who whom what why when where which how did does do'.split(' '));
const padded = text => ` ${plainKey(text)} `;
/** "killed" also finds "kills" and "killer". Short words stay as they are. */
const stemOf = word => { const stem = word.replace(/(ies|ied|ing|ed|es|s|e|y)$/, ''); return stem.length >= 4 && !/\d/.test(word) ? stem : word; };
const holds = (key, word) => key.includes(' ' + word + (/^\d+$/.test(word) ? ' ' : ''));

/**
 * All facts, ready to be searched. `notes`: as known() gives them; `texts`: [[path, text]]; `find`: a link -> a path or ''.
 * The names of every note in a fact count in all three languages.
 */
function indexFacts(notes, texts, find) {
  const by = new Map(notes.map(n => [n.path, n])), out = [], seen = new Map();
  for (const [path, text] of texts) {
    const note = by.get(path);
    if (!note || !searchable(note)) continue;
    for (const row of factRows(text)) {
      const what = padded(plainText(row.what));
      const twin = seen.get(what); // the same words stand in two notes: one is enough, in the better known note
      if (twin) { if ((by.get(twin.path).used || 0) >= (note.used || 0)) continue; out.splice(out.indexOf(twin), 1); }
      const named = linksOf(`${row.what} ${row.who} ${row.why}`).map(link => by.get(find(link, path))).filter(Boolean);
      const names = [...note.names, ...named.flatMap(n => [n.name, asText(n.fm.name_fr), asText(n.fm.name_ru)])];
      const fact = { ...row, path, note, key: what, all: padded([plainText(row.what), plainText(row.who), plainText(row.why), plainText(row.when), ...names].join(' ')) };
      out.push(fact);
      seen.set(what, fact);
    }
  }
  return out;
}

/** The facts with every typed word, the best first: { hits, words, instead }. `instead`: what was looked for when a word had a slip. */
function searchFacts(facts, typed) {
  const all = plainKey(typed).split(' ').filter(Boolean), good = all.filter(w => !EMPTY.has(w));
  let words = good.length ? good : all;
  if (!words.length || words.join('').length < 2) return { hits: [], words: [], instead: '' };
  const look = () => {
    const stems = words.map(stemOf), phrase = ' ' + words.join(' '), hits = [];
    for (const f of facts) {
      const rank = words.every(w => holds(f.key, w)) ? 0 : stems.every(w => holds(f.key, w)) ? 1 : words.every(w => holds(f.all, w)) ? 2 : stems.every(w => holds(f.all, w)) ? 3 : 9;
      if (rank < 9) hits.push([rank + (f.status === 'reported' ? .3 : 0) - (words.length > 1 && f.key.includes(phrase) ? .5 : 0), f]);
    }
    return hits.sort((a, b) => a[0] - b[0] || (b[1].note.used || 0) - (a[1].note.used || 0) || byName(a[1].note.name, b[1].note.name) || a[1].n - b[1].n).map(h => h[1]);
  };
  let hits = look();
  if (hits.length) return { hits, words, instead: '' };
  if (!facts.words) facts.words = new Set(facts.flatMap(f => f.all.trim().split(' ')));
  const known = [...facts.words];
  const nearest = word => {
    if (known.some(w => w.startsWith(stemOf(word)))) return word;
    let best = [9, ''];
    for (const w of known) if (Math.abs(w.length - word.length) < 3) { const off = nearestWord(word, [w]); if (off < best[0]) best = [off, w]; }
    return best[1];
  };
  const fixed = words.map(nearest);
  if (fixed.includes('') || fixed.join() === words.join()) return { hits: [], words, instead: '' };
  words = fixed;
  hits = look();
  return { hits, words, instead: hits.length ? words.join(' ') : '' };
}

/** A text in pieces: [words, was it looked for]. */
function marked(text, words) {
  if (!words.length) return [[text, false]];
  const stems = words.map(stemOf);
  return text.split(/([\p{L}\p{N}]+)/u).filter(Boolean).map(part => { const key = plainKey(part); return [part, !!key && stems.some(w => /^\d+$/.test(w) ? key === w : key.startsWith(w))]; });
}

const REPO = 'https://github.com/Toru8P/KrosmozLorePoint';
/** The French and the Russian form: the mixed one with its kinds as they stand there, and the one for translations. A test compares them. */
const FORM = {
  fr: { file: '4-francais', mistake: 'Une erreur dans une note (fait faux, faute, lien mort)', fresh: 'Du lore ou une source que la base n\'a pas', research: 'Une question à creuser, ou des sources qui se contredisent', tool: 'Un problème avec un plugin ou le site', translation: '8-traduction' },
  ru: { file: '5-russian', mistake: 'Ошибка в заметке (неверный факт, опечатка, нерабочая ссылка)', fresh: 'Лор или источник, которого нет в базе', research: 'Открытый вопрос или противоречие в источниках', tool: 'Проблема с плагином или сайтом', translation: '9-russian-translation' },
};

/** The project's own form with the fact already in it. Nothing is sent until the reader does it there. `gap`: 'why', 'when' or 'who', when the reader knows what is missing. */
function factUrl(name, fact, gap = '') {
  const cut = (text, room) => { let out = ''; for (const ch of asText(text)) { const e = encodeURIComponent(ch); if (e.length > room) break; room -= e.length; out += e; } return out; };
  const about = tr('{0}, fact {1}', name, fact.n), says = tr('The note says: {0}', plainText(fact.what));
  const missing = gap && `${tr('Still missing:')} ${tr(GAPS.find(g => g[0] === gap)[1])}`;
  const words = gap ? `${says}\n${missing}\n\n${tr('What I know:')} ` : `${says}\n\n${tr('What should change:')} `;
  const head = `${REPO}/issues/new?template=`;
  if (FORM[lang]) return `${head}${FORM[lang].file}.yml&title=${cut(`[${lang.toUpperCase()}] ${about}`, 600)}&kind=${encodeURIComponent(FORM[lang][gap ? 'fresh' : 'mistake'])}&about=${cut(about, 600)}&details=${cut(words, 5000)}`;
  return gap ? `${head}2-new-lore.yml&title=${cut('New: ' + about, 600)}&about=${cut(about, 600)}&found=${cut(words, 5000)}` : `${head}1-mistake.yml&title=${cut('Mistake: ' + about, 600)}&note=${cut(about, 600)}&wrong=${cut(words, 5000)}`;
}

/** The address of one fact on the website: note/Characters/Nox/Nox.md/fact/5 */
const factSpot = fact => `note/${fact.path}/fact/${fact.n}`;
/* ------------------------------------------------------------------ The game "One fact at a time" */

const GUESS = { people: 5, facts: 7, full: 100, minus: 15 }; // the last fact is worth 10 points

/** What a right name is worth after so many wrong ones. */
const worthOf = wrong => wrong >= GUESS.facts ? 0 : GUESS.full - GUESS.minus * wrong;

/**
 * The facts to open, the vaguest first and the summary last, all without the name. Empty when the note has too few.
 * A fact that names many others tells more. `hides`: true for a fact the reader does not want to see yet.
 */
function hintsOf(note, text, hides = () => false) {
  const short = said => said.length > 220 ? said.slice(0, 220).replace(/[;,.(]?\s*\S*$/, '') + '…' : said;
  const tells = said => (said.replace(/…/g, '').match(/\p{L}{3,}/gu) || []).length >= 3;
  const known = new Set(), facts = [];
  for (const { what } of shuffled(factRows(text))) {
    const said = short(hideName(plainText(what), note)), key = [...wordsIn(said)].slice(0, 4).join(' ');
    if (!tells(said) || known.has(key) || hides(plainText(what))) continue; // two sources often say the same thing
    known.add(key);
    facts.push([linksOf(what).length + said.length / 200, said]);
  }
  const last = short(hideName(plainText(asText(note.fm.summary)), note));
  if (facts.length < GUESS.facts - 1 || !tells(last) || hides(plainText(asText(note.fm.summary)))) return [];
  return [...facts.slice(0, GUESS.facts - 1).sort((a, b) => a[0] - b[0]).map(f => f[1]), last];
}

const newGuess = (game = '') => ({ game, done: [], now: null });
/** The next character stands there with the first fact open. */
const askGuess = (round, path, hints) => ({ ...round, now: { path, hints, wrong: [], given: '' } });
/** A name was given, or '' for "I do not know": right ends the turn, wrong opens the next fact, and after the last fact it is over. */
function tellGuess(round, path) {
  const { now } = round;
  if (now.given) return round;
  const right = path === now.path, wrong = right ? now.wrong : [...now.wrong, path];
  if (!right && wrong.length < GUESS.facts) return { ...round, now: { ...now, wrong } };
  return { ...round, now: { ...now, wrong, given: right ? 'right' : 'none' }, done: [...round.done, { path: now.path, points: worthOf(right ? wrong.length : GUESS.facts) }] };
}
/** The reader gives up: the answer is shown, and it brings nothing. */
function leaveGuess(round) {
  while (!round.now.given) round = tellGuess(round, '');
  return round;
}
const sumOf = round => round.done.reduce((sum, d) => sum + d.points, 0);
/** On to the next character with another figure. The result after the last character keeps the figure. */
const nextTurn = round => ({ ...round, now: null, figure: round.done.length >= GUESS.people ? round.figure : pickFigure(round.figure).code });
const isOver = round => round.done.length >= GUESS.people && !round.now;

/** The game that was begun, if it is whole, of this game, and all its characters still have a note. */
function sameGuess(saved, game, known) {
  if (!saved || saved.game !== game || !Array.isArray(saved.done) || !saved.done.every(d => d && known.has(d.path) && Number.isFinite(d.points))) return null;
  const { now } = saved;
  return !now || (known.has(now.path) && Array.isArray(now.hints) && now.hints.length === GUESS.facts && Array.isArray(now.wrong)) ? saved : null;
}

/* ---- The figure of "One fact at a time": six line drawings of our own. Its mood sinks a little with each wrong name ---- */

const MOODS = 8; // from a laugh to tears
/** The mood for a turn: a step down for each wrong name, all smiles again for the right one, tears when nobody guessed it. */
const moodOf = (wrong, given = '') => given === 'right' ? 0 : given ? MOODS - 1 : Math.min(wrong, MOODS - 2);
/** The mood at the end of a game: the more points, the happier. */
const moodAfter = share => Math.round((1 - Math.max(0, Math.min(1, share))) * (MOODS - 1));

const FIGURES = (() => {
/* Drawing parts for small line icons. Canvas 500 x 490, the ground is at y 442, the middle is x 250.
   Every part returns a piece of SVG text; later parts lie on top of earlier ones and hide the lines behind them.
   Classes: m = line with the page colour inside (hides what is behind), l = only a line, p = solid dot, t = tear.
   i = mood, 0 (laughs) to 7 (cries). T(i) turns it into 0..1, L(a,b,t) goes from a to b. */
const L=(a,b,t)=>a+(b-a)*t, T=i=>i/7, D=Math.PI/180, both=f=>f(-1)+f(1);
const r=n=>Math.round(n*10)/10, fix=d=>d.replace(/-?\d+\.\d+(e-?\d+)?/g,n=>r(+n));

/* ---- lines and shapes ---- */
const p=(d,c='m')=>`<path class="${c}" d="${fix(d)}"/>`, l=d=>p(d,'l');
const ov=(x,y,a,b,rot=0,c='m')=>`<ellipse class="${c}" cx="${r(x)}" cy="${r(y)}" rx="${r(a)}" ry="${r(b)}"${rot?` transform="rotate(${r(rot)} ${r(x)} ${r(y)})"`:''}/>`;
const dot=(x,y,a,b=a,rot=0)=>ov(x,y,a,b,rot,'p');
const rot=(g,a,x,y)=>`<g transform="rotate(${r(a)} ${r(x)} ${r(y)})">${g}</g>`, mv=(g,x,y)=>`<g transform="translate(${r(x)} ${r(y)})">${g}</g>`;
const zoom=(g,s,x,y,sy=s)=>`<g transform="translate(${x} ${y}) scale(${s} ${sy}) translate(${-x} ${-y})">${g}</g>`;
/* a soft curve through points */
const cv=(q,z=true)=>{const n=q.length,g=i=>z?q[(i+n)%n]:q[Math.max(0,Math.min(n-1,i))];let d=`M${q[0][0]} ${q[0][1]}`;for(let i=0;i<(z?n:n-1);i++){const[a,b,c,e]=[g(i-1),g(i),g(i+1),g(i+2)];d+=` C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6} ${c[0]} ${c[1]}`}return d+(z?' Z':'')};
/* give the right half as "x,y x,y ..." from the top to the bottom, beginning and ending at x 250; the left half is its mirror */
const half=s=>{const q=s.trim().split(/\s+/).map(v=>v.split(',').map(Number)),m=[...q].reverse().filter(v=>v[0]!==250).map(([x,y])=>[500-x,y]);return [...q,...m]};
const soft=s=>p(cv(half(s)));                                             // round head
const stone=s=>p('M'+half(s).map(v=>v.join(' ')).join(' L')+' Z');        // straight edges: stone, spiky fur
const wool=(s,k=.56)=>{const q=half(s);let d=`M${q[0].join(' ')}`;for(let i=1;i<=q.length;i++){const a=q[i-1],b=q[i%q.length],m=Math.hypot(b[0]-a[0],b[1]-a[1])*k;d+=` A${m} ${m} 0 0 1 ${b.join(' ')}`}return p(d+' Z')};   // bumps between the points
/* a block of jelly: place(u,v) gives a point on it, u -1..1 from left to right, v 0..1 from the ground to the top */
const block=(place,R=.24,g=.05)=>{const P=[[-1,1],[1,1],[1,0],[-1,0]].map(v=>place(...v)),m=place(0,.5),mix=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];let d='';for(let j=0;j<4;j++){const a=P[(j+3)%4],b=P[j],c=P[(j+1)%4],s=mix(b,a,R),e=mix(b,c,R),f=mix(c,b,R),k=mix(e,f,.5),o=[k[0]+(k[0]-m[0])*g*2,k[1]+(k[1]-m[1])*g*(j===2?.6:2)];d+=(j?'':`M${s.join(' ')}`)+` Q${b.join(' ')} ${e.join(' ')} Q${o.join(' ')} ${f.join(' ')}`}return p(d+' Z')};

/* ---- bending parts ---- */
/* ear, horn, leaf, straw. Angles count from straight up, clockwise: a at the root, b at the tip. ws: half widths from root to tip.
   rings: numbers of the steps (of 10) that get a growth ring, as on a horn. inner: length of a line inside, as in an ear */
const limb=(x,y,a,b,len,ws,{inner=0,cls='m',c=0,rings=[],hold=0,n=10}={})=>{const q=[];let X=x,Y=y;for(let j=0;j<=n;j++){const s=j/n,g=L(a,b,Math.max(0,s-hold)/(1-hold))*D,k=s*(ws.length-1),f=Math.min(ws.length-2,Math.floor(k));q.push([X,Y,g,L(ws[f],ws[f+1],k-f)]);X+=Math.sin(g)*len/n;Y-=Math.cos(g)*len/n}
 const A=q.map(([u,v,g,o])=>[u-Math.cos(g)*o,v-Math.sin(g)*o]),B=q.map(([u,v,g,o])=>[u+Math.cos(g)*o,v+Math.sin(g)*o]).reverse(),e=q[n],tip=[e[0]+Math.sin(e[2])*ws.at(-1)*.9,e[1]-Math.cos(e[2])*ws.at(-1)*.9];
 const z=q[0],back=rings.length?` Q${z[0]-Math.sin(z[2])*z[3]*.8} ${z[1]+Math.cos(z[2])*z[3]*.8} ${A[0][0]} ${A[0][1]} Z`:'';return p(cv([...A,tip,...B],false)+back,cls)+rings.map(k=>{const[u,v,g,o]=q[k];return l(`M${u-Math.cos(g)*o} ${v-Math.sin(g)*o} Q${u+Math.sin(g)*o*.5} ${v-Math.cos(g)*o*.5} ${u+Math.cos(g)*o} ${v+Math.sin(g)*o}`)}).join('')+(inner?l(cv(q.slice(1,Math.round(n*inner)).map(v=>[v[0]+c,v[1]]),false)):'')};
const tipOf=(x,y,a,b,len)=>{let X=x,Y=y;for(let j=0;j<10;j++){const g=L(a,b,j/10)*D;X+=Math.sin(g)*len/10;Y-=Math.cos(g)*len/10}return[X,Y]};
/* trumpet or pipe. Angles count from the right, clockwise: 0 right, 90 down */
const tube=(x,y,a,b,len,w,bell)=>{const n=10,q=[];let X=x,Y=y;for(let j=0;j<=n;j++){const s=j/n,g=L(a,b,s)*D;q.push([X,Y,g,w*(j<n-1?1:j<n?1.1:1.45)]);X+=Math.cos(g)*len/n;Y+=Math.sin(g)*len/n}
 const A=q.map(([u,v,g,o])=>[u+Math.sin(g)*o,v-Math.cos(g)*o]),B=q.map(([u,v,g,o])=>[u-Math.sin(g)*o,v+Math.cos(g)*o]).reverse(),e=q[n];
 return p(cv(A,false)+' L'+B[0].join(' ')+cv(B,false).replace(/^M\S+ \S+/,''))+ov(e[0]+Math.cos(e[2])*bell*.2,e[1]+Math.sin(e[2])*bell*.2,bell*.4,bell,e[2]/D)};
const snail=(k,x,y,R)=>{const q=[];for(let j=0;j<=15;j++){const w=(-60+j/15*560)*D,s=R*(1-j/16.5);q.push([250+k*(x+Math.cos(w)*s),y+Math.sin(w)*s])}return ov(250+k*x,y,R,R*.98)+l(cv(q,false))};
const feeler=(k,x,y,t,len,q=20)=>{const f=[0,.25,.5,.75,1].map(j=>tipOf(250+k*x,y,k*L(12,46,t),k*L(L(12,46,t),L(40,182,t),j),len*j)),e=f[4];return l(cv(f,false))+ov(e[0],e[1],q,q*1.1)};
const blade=(x,y,a,b,len,w)=>limb(x,y,a,b,len,[w*.55,w*.95,w,w*.7,2]);
const crown=(y,s,a)=>rot(zoom(p(`M194 ${y+16} L176 ${y-66} L220 ${y-32} L250 ${y-94} L280 ${y-32} L324 ${y-66} L306 ${y+16} Q250 ${y+32} 194 ${y+16} Z`)+[[-74,-74],[0,-104],[74,-74]].map(([a,b])=>dot(250+a,y+b,12)).join(''),s,250,y),a,250,y);
const band=(y,w)=>p(`M${250-w} ${y-18} Q250 ${y+6} ${250+w} ${y-18} L${250+w} ${y+18} Q250 ${y+42} ${250-w} ${y+18} Z`);
const feet=(d=58,w=32,y=444)=>both(k=>p(`M${250+k*d-w} ${y} Q${250+k*d-w} ${y-38} ${250+k*d} ${y-38} Q${250+k*d+w} ${y-38} ${250+k*d+w} ${y} Z`));

/* ---- the face ---- */
const tear=(x,y,s=1)=>p(`M${x} ${y} C${x+22*s} ${y+36*s} ${x+18*s} ${y+64*s} ${x} ${y+64*s} C${x-18*s} ${y+64*s} ${x-22*s} ${y+36*s} ${x} ${y} Z`,'m t');
const drops=(i,d,y,s=1)=>(i>5?tear(250+d,y,(i>6?1.05:.8)*s):'')+(i>6?tear(250-d,y,1.05*s):'');
const at=(a,f)=>a*Math.sqrt(Math.max(0,1-f*f));
/* one big round eye with a tiny pupil. o: -1 left eye, 1 right eye, 0 only eye. The lid is one straight line */
const eye=(x,y,a,b,i,o,pr=12)=>{
 if(i<2){const h=b*(i?.95:1.05);return p(`M${x-a*.86} ${y+b*.3} C${x-a*.7} ${y-h} ${x+a*.7} ${y-h} ${x+a*.86} ${y+b*.3}`+(i?` C${x+a*.5} ${y-b*.28} ${x-a*.5} ${y-b*.28} ${x-a*.86} ${y+b*.3} Z`:''))}
 const px=x-o*a*.3;if(i===2){const f=.3;return p(`M${x-at(a,f)} ${y+f*b} A${a} ${b} 0 1 1 ${x+at(a,f)} ${y+f*b} Q${x} ${y-b*.02} ${x-at(a,f)} ${y+f*b} Z`)+dot(px,y-b*.3,pr)}
 const F={4:[-.4,-.4],5:[-.12,-.5],6:[.02,-.52],7:[.14,-.5]}[i];if(!F)return ov(x,y,a,b)+dot(px,y+b*.05,pr);
 return ov(x,y,a,b)+dot(px,y+b*(.2+Math.max(0,F[0])*.6),pr)+(o?l(`M${x+o*at(a,F[0])} ${y+F[0]*b} L${x-o*at(a,F[1])} ${y+F[1]*b}`):l(`M${x-at(a,F[0])} ${y+F[0]*b} L${x+at(a,F[0])} ${y+F[0]*b}`))};
const arch=(x,y,w,h,i)=>p(`M${x-w} ${y+h*.4} C${x-w*.8} ${y-h*.85} ${x+w*.8} ${y-h*.85} ${x+w} ${y+h*.4}`+(i?` C${x+w*.55} ${y-h*.12} ${x-w*.55} ${y-h*.12} ${x-w} ${y+h*.4} Z`:''));
/* two big eyes; the first two moods are two separate smiling arches (apart: false draws them wide and touching) */
const ballEyes=(y,a,b,i,{apart=true,pr=12}={})=>(apart&&i<2?both(k=>arch(250+k*a*1.02,y,a*L(.66,.76,i),b*L(.62,.7,i),i)):both(k=>eye(250+k*a*.98,y,a,b,i,k,pr)))+drops(i,a*1.6,y+b*.62);
/* two dots with brows when sad; g: distance of each from the middle */
const dotEyes=(y,g,i,{a=15,b=19,brow=1}={})=>both(k=>{const x=250+k*g;return i<2?l(`M${x-28} ${y+8} Q${x} ${y-(i?28:46)} ${x+28} ${y+8}`):dot(x,y,a,b)+(brow&&i>4?l(`M${x+k*32} ${y-46+(i-4)*5} L${x-k*18} ${y-46-(i-4)*6}`):'')})+drops(i,g+4,y+30,.9);
const mouth=(y,w,i,{teeth=0}={})=>{const a=250-w,b=250+w;
 if(i<2){const h=i?.72:1.02;return p(`M${a} ${y-w*.2} Q250 ${y+w*.18} ${b} ${y-w*.2} Q${b-w*.1} ${y+w*h} 250 ${y+w*h} Q${a+w*.1} ${y+w*h} ${a} ${y-w*.2} Z`)+(teeth?l(`M${a+w*.09} ${y+w*(i?.16:.24)} Q250 ${y+w*(i?.42:.52)} ${b-w*.09} ${y+w*(i?.16:.24)}`):'')}
 if(i<7){const c=[0,0,.66,.36,0,-.36,-.6][i];return l(`M${a} ${y-w*c*.4} C${a+w*.5} ${y+w*c} ${b-w*.5} ${y+w*c} ${b} ${y-w*c*.4}`)}
 return p(`M${a} ${y+w*.42} Q${a+w*.2} ${y-w*.45} 250 ${y-w*.45} Q${b-w*.2} ${y-w*.45} ${b} ${y+w*.42} Q${b-w*.4} ${y+w*.08} 250 ${y+w*.12} Q${a+w*.4} ${y+w*.08} ${a} ${y+w*.42} Z`)};
/* an open crying mouth, for a face where the thin one gets lost */
const wail=(y,w,h)=>p(`M${250-w} ${y+h*.5} Q${250-w*.95} ${y-h*.5} 250 ${y-h*.5} Q${250+w*.95} ${y-h*.5} ${250+w} ${y+h*.5} Q250 ${y+h*.12} ${250-w} ${y+h*.5} Z`);
/* a beak: the corners go up or down with the mood, the point in the middle is the hook. w: half its width */
const beak=(y,w,i,{hook=24,nostrils=1}={})=>{const t=T(i),c=L(-24,20,t),a=250-w,b=250+w,top=y-w*.72,jaw=i<2?w*(i?.95:1.3):i===7?w*.8:0;
 return (jaw?p(`M${a+5} ${y+c} Q${a+w*.25} ${y+jaw} 250 ${y+jaw} Q${b-w*.25} ${y+jaw} ${b-5} ${y+c} Z`):'')
 +p(`M${a} ${y+c} Q${250-w*.62} ${top} 250 ${top} Q${250+w*.62} ${top} ${b} ${y+c} Q${250+w*.5} ${y+c*.1+4} 250 ${y+L(hook,hook*.4,t)} Q${250-w*.5} ${y+c*.1+4} ${a} ${y+c} Z`)+(nostrils?both(k=>dot(250+k*w*.24,y-w*.3,4.5,6)):'')};
const moustache=(y,i,{len=104,a=L(101,106,T(i)),b=L(58,150,T(i)),ws=[7,15,15,9,2],gap=2}={})=>both(k=>limb(250+k*gap,y,k*a,k*b,len,ws,{cls:'p'}));
/* scales the whole figure from the ground; without sx, sy it sinks from mood to mood */
const sink=(i,g,{k=1,y=442,s=1,sx,sy}={})=>{const t=T(i),v=sy??L(1.05,L(1,.78,k),t)*s,h=sx??L(.97,L(1,1.1,k),t)*s;return `<g transform="translate(250 ${y}) scale(${h.toFixed(3)} ${v.toFixed(3)}) translate(-250 ${-y})">${g}</g>`};
/* The figures the owner has seen and liked. New icons must look as if they belong to this row.
   box: size of the canvas. draw(i): the picture for mood i, 0 to 7. */
const tofus=(()=>{const L=(a,b,t)=>a+(b-a)*t, r=n=>Math.round(n*10)/10;
const p=(d,c='l')=>`<path class="${c}" d="${d.replace(/-?\d+\.\d+/g,n=>r(+n))}"/>`, dot=(x,y,q,o=1)=>o?`<circle class="p" cx="${r(x)}" cy="${r(y)}" r="${q}"/>`:'';
const tear=(x,y,s)=>s?p(`M${x} ${y} C${x+5*s} ${y+8*s} ${x+4*s} ${y+14*s} ${x} ${y+14*s} C${x-4*s} ${y+14*s} ${x-5*s} ${y+8*s} ${x} ${y} Z`,'l t'):'';
const bend=[8,7,6,4,0,-3,-6,-8], open=[15,10,5,0,0,0,0,5], lid=[-9,-4,3,9,13,13,13,12], sad=[0,0,0,0,0,1.5,3,4.5], tl=[0,0,0,0,0,0,.7,1], tr=[0,0,0,0,0,0,0,1];
const C=i=>{const s=sad[i],l=[-14,-9,2,9,17,17,17,17][i],u=[14,12,17,17,17,17,17,17][i],g=i<2?9:1.5,G=i<2?33:41;
 const eye=k=>{const a=50+k*g,o=50+k*G,yi=50-s*1.2,yo=50+s*1.2;const top=L(u*1.33,0,Math.min(1,s/4.5*.95));return p(`M${o} ${yo} C${o} ${yo-top} ${a} ${yi-top} ${a} ${yi} C${a} ${yi+l*1.33} ${o} ${yo+l*1.33} ${o} ${yo} Z`)};
 const py=50-(17-l)*.35+s*1.3,b=bend[i]*.55,y=75-b*.5;
 return p('M30 27 C10 34 4 50 6 64 C9 84 27 94 50 94 C73 94 91 84 94 64 C96 50 90 34 70 27')+p('M30 27 C24 20 22 10 27 1 C35 5 40 11 42 18 C43 9 48 1 56 -4 C61 3 62 11 60 18 C64 13 70 10 77 10 C77 17 75 23 70 27')+eye(-1)+eye(1)+dot(41,py,2.7,l>1)+dot(59,py,2.7,l>1)
 +p(`M42 ${y} Q50 70 58 ${y} Q50 ${y+b*2} 42 ${y} Q50 ${y+b*2+open[i]*1.5} 58 ${y}`)+p('M39 93 V103 M32 106 L39 103 L45 106 M61 93 V103 M55 106 L61 103 L68 106')+tear(16,66,tl[i])+tear(84,66,tr[i])};
const F=i=>{const t=i/7,h=L(80,46,t),w=L(33,49,t),y0=106-h,b=bend[i],ey=y0+h*.42,by=ey+13-b*.25,k=L(0,1,t);
 const tuft=(dx,len,lean)=>{const x=50+dx,tx=x+lean*(1+k*1.2),ty=y0-len*(1-k*1.25);return `M${x} ${y0+1} Q${x+lean*.2} ${y0-len*(1-k*.45)} ${tx} ${ty}`};
 const body=`M50 ${y0} C${50+w*.75} ${y0} ${50+w*L(.95,.8,t)} ${y0+h*.45} ${50+w} ${y0+h*.75} C${50+w*1.05} ${y0+h*.95} ${50+w*.7} 106 50 106 C${50-w*.7} 106 ${50-w*1.05} ${y0+h*.95} ${50-w} ${y0+h*.75} C${50-w*L(.95,.8,t)} ${y0+h*.45} ${50-w*.75} ${y0} 50 ${y0} Z`;
 const eye=s=>{const x=50+s*13;return i<2?p(`M${x-5} ${ey} Q${x} ${ey-(i?5:8)} ${x+5} ${ey}`):dot(x,ey,3.2)+(i>4?p(`M${x+s*6} ${ey-6+sad[i]*.4} L${x-s*4} ${ey-7-sad[i]*.7}`):'')};
 return p(body)+p(tuft(-4,14,-9))+p(tuft(0,21,3))+p(tuft(4,14,12))+eye(-1)+eye(1)+p(`M41 ${by} Q50 ${by-7} 59 ${by} Q50 ${by+b*1.5} 41 ${by}`+(open[i]?` Q50 ${by+b*1.5+open[i]*1.6} 59 ${by}`:''))+tear(33,ey+6,tl[i])+tear(67,ey+6,tr[i])};
return {T3:C,T5:F};})();
const whisperer=i=>{const t=T(i);return sink(i,both(k=>feeler(k,56,170,t,160))+soft('250,146 344,170 394,256 368,346 306,392 250,398')+ballEyes(248,60,66,i,{apart:false})+tube(250,322,L(22,90,t),L(-46,90,t),152*L(1.16,.86,t),24,52))};
const jellyKing=i=>{const t=T(i),last=i===7,
 [w,h]=i<2?[[166,272],[164,284]][i]:last?[150*1.16,262]:[150*L(1,1.16,t),326*L(1,.78,t)],b=i<2?w*1.03:last?150*1.03*1.16:150*1.03*L(1,1.16,t),
 place=(u,v)=>[250+u*L(b,w,v),440-v*h],y=v=>place(0,v)[1];
 return block(place,.24,i<2?.035:.03)+mv(crown(y(last?.985:.99),i<2?.95:1,i<2?[5,1][i]:last?-24:L(6,-20,t)),last?-6:0,0)
 +(last?moustache(y(.375),7,{len:100,a:98,b:138,ws:[6,13,14,9,2],gap:3})+wail(y(.15),36,38):mouth(y(i<2?[.235,.205][i]:L(.19,.125,t)),i<2?[43,42][i]:L(44,32,t),i)+moustache(y(i<2?[.41,.39][i]:L(.385,.31,t)),i))
 +ballEyes(y(i<2?[.68,.675][i]:last?.69:L(.67,.66,t)),last?60:62,last?58:70*L(1,.9,i<2?T(2):t),i)};
const gobball=i=>{const t=T(i),body=wool('250,86 334,98 388,170 398,276 352,382 250,412'),face=mouth([344,344,344,344,344,344,350,352][i],[46,46,46,46,46,46,33,27][i],i)+dotEyes(276,i>5?48:46,i);
 if(i<2)return sink(i,body+face,{sx:[1.05,1.035][i],sy:[.9,.925][i]})+both(k=>snail(k,154,166,[76,77][i]));
 return sink(i,body+both(k=>snail(k,L(146,158,t),L(128,190,t),L(80,76,t)))+face,i>5?{sx:[1.055,1.06][i-6]*.98,sy:[.845,.832][i-6]*.98}:{s:.98})};
const fountain=(t,y)=>both(k=>blade(250+k*24,y+4,k*L(34,78,t),k*L(156,180,t),L(172,140,t),23)+blade(250+k*10,y,k*L(2,50,t),k*L(122,168,t),L(186,156,t),25))+blade(252,y,L(-14,-26,t),L(58,-140,t),L(150,160,t),24);
const puddly=i=>{const t=T(i);return sink(i,fountain(t,186)+soft('250,176 346,200 402,300 366,406 250,438')+ballEyes(L(292,298,t),60,68,i)+mouth(L(368,392,t),L(46,32,t),i)+band(186,L(44,48,t)))};
return [
 {code:'Tofu 3',name:'Tofu with big eyes',box:[100,114],draw:tofus.T3},
 {code:'Tofu 5',name:'Tofu that melts',box:[100,114],draw:tofus.T5},
 {code:'H1',name:'Whisperer',box:[500,490],draw:whisperer},
 {code:'J2A',name:'Jelly King',box:[500,490],draw:jellyKing},
 {code:'G3A',name:'Gobball with snail horns',box:[500,490],draw:gobball},
 {code:'P1A',name:'Dinky Puddly',box:[500,490],draw:puddly}];
})();
/** A figure by chance, but never the same one twice in a row. */
const pickFigure = (last, random = Math.random) => { const free = FIGURES.filter(f => f.code !== last); return free[Math.floor(random() * free.length)]; };

/* ---- Spoilers: what the reader has not watched yet. 1 season 1, 2 season 2, 3 the specials, 4 season 3, 5 season 4, 6 season 5. ---- */

const NOW = 9; // everything may be shown
const STAGE_OF_SEASON = [0, 1, 2, 4, 5, 6];
/** The years of the series, as Wakfu (TV series) gives them. 983 to 989 lie between season 2 and season 3. */
const stageOfYear = year => year === 981 ? 1 : year === 982 ? 2 : year >= 983 && year <= 989 ? 3 : year >= 990 && year <= 993 ? 4 : 0;

/** The latest part of the series that a text names, or 0. `years`: count the years of the story too. */
function stageOfText(text, years = false) {
  const all = asText(text);
  let stage = /\bOVAs?\b|\bthe specials\b/i.test(all) ? 3 : 0;
  for (const m of all.matchAll(/\bseasons? (\d)(?:(?: ?[-–] ?|,? and |, | to )(\d)\b)?|\bS(\d)E\d+/gi)) for (const n of m.slice(1)) if (n) stage = Math.max(stage, STAGE_OF_SEASON[n] || 0);
  if (years) for (const [year] of all.matchAll(/(?<![\d.,]|(?<!\d)-)9[89]\d(?![\d.,]\d|\d)/g)) stage = Math.max(stage, stageOfYear(Number(year)));
  return stage;
}

/** Notes whose summary gives something away without naming a season. */
const TELLS = [[],
  ['Nox', 'Grougaloragran', 'XII Razortime', 'Nox\'s Clock', 'Oma Island', 'Kabrok', 'Mount Zinit'],
  ['Percedal', 'Yugo', 'Qilby', 'Balthazar', 'Remington Smisse', 'Eliacube', 'Eliasphere', 'Emrub', 'White Dimension', 'Mechasms', 'Crimson Claw Archipelago', 'Shinonome'],
  ['Evangelyne', 'Elely', 'Flopin', 'Count Harebourg', 'Aurora', 'Eliotropes', 'Ush Galesh'],
  ['Arpagone', 'Echo', 'Oropo', 'Pin', 'Poo', 'Black Bump', 'Toxine', 'Sipho', 'Mishell', 'Brotherhood of the Forgotten', 'Hyperzaap', 'Oropo\'s Tower'],
  ['Amalia Sheran Sharm', 'Necromes']];

/** Which part of the series an event belongs to, or 0. */
const stageOfEvent = (name, fm) => Math.max(stageOfText(`${name}. ${asText(fm.when)}. ${asText(fm.summary)}`), stageOfYear(Math.floor(Number(asText(fm.sort_year)) || 0)));

/** The part of the series a summary gives away. */
const stageOfNote = (name, fm) => Math.max(asText(fm.type) === 'event' ? stageOfEvent(name, fm) : stageOfText(fm.summary), TELLS.findIndex(names => names.includes(name)), 0);

const HEAD = 26; // letters: lists show long facts cut off, so the beginning must be enough
/** Everything that may have to wait, to be found by its words: { names, texts, events }. `facts` come from indexFacts, when they are read. */
function spoilersIn(notes, facts = []) {
  const names = new Map(), texts = new Map(), events = [];
  const put = (map, text, thing) => { const key = plainKey(plainText(text)); if (key.length > 3) { const k = map === texts ? key.slice(0, HEAD) : key; const old = map.get(k); if (!old || old.stage < thing.stage) map.set(k, thing); } };
  for (const n of notes) {
    if (NO_STORY.has(n.type)) continue;
    const stage = stageOfNote(n.name, n.fm);
    if (!stage) continue;
    const thing = { stage, id: n.path };
    if (n.type === 'event') { for (const name of [n.name, ...n.names]) put(names, name, thing); events.push([` ${plainKey(n.name)} `, thing]); }
    if (asText(n.fm.summary)) put(texts, n.fm.summary, thing);
  }
  const all = { names, texts, events };
  for (const f of facts) {
    if (NO_STORY.has(f.note.type)) continue;
    const stage = Math.max(stageOfText(`${f.what} ${f.when}`, true), stageNamed(all, plainKey(plainText(`${f.what} ${f.why}`))), f.note.type === 'event' ? stageOfEvent(f.note.name, f.note.fm) : 0);
    if (stage) put(texts, f.what, { stage, id: `${f.path}#${f.n}` });
  }
  return all;
}

/** Notes about the making of the works name seasons all the time and give nothing away. */
const NO_STORY = new Set(['source', 'creator', 'company', 'statement', 'version-change', 'doc', 'quest', 'item', 'spells', 'map']);
/** Who only comes into the series later. A sentence with such a name tells something from then on, a bare name in a list does not. */
const LATER = [[2, /\bqilby\b|reborn as percedal|reborn iop|iop god s? ?reincarnation|reincarnation of the iop/], [3, /\b(elely|flopin|eliotropes?)\b|percedal husband|evangelyne wife/], [4, /\b(oropo|toxine|sipho|arpagone)\b|\bpin (children|iop)|brotherhood of the forgotten/], [5, /\b(toross|necromes?)\b|yugo husband|amalia wife/]];
/** The latest event or person that is named inside a text. */
const stageNamed = (all, key) => all.events.reduce((most, [name, thing]) => thing.stage > most && ` ${key} `.includes(name) ? thing.stage : most, LATER.reduce((most, [stage, who]) => who.test(key) ? stage : most, 0));

/** What a text on the screen gives away: { stage, id, name }, or null. `years`: see stageOfText. */
function spoilerOf(all, text, years = false) {
  const key = plainKey(text);
  if (key.length < 4) return null;
  const name = all.names.get(key);
  if (name) return { ...name, name: true };
  const bare = plainKey(asText(text).replace(/^[^:]{1,40}: /, ''));
  for (const k of [key, bare]) { const found = k.length >= 12 && all.texts.get(k.slice(0, HEAD)); if (found) return found; }
  const stage = key.length < 28 && !asText(text).includes(': ') ? 0 : Math.max(stageOfText(text, years), stageNamed(all, key));
  return stage ? { stage, id: key } : null;
}

/** How far the reader has watched: 0 to 5, or NOW when nothing has to be hidden. That is so until somebody asks for it. */
function watchedOf(app) {
  const kept = app.loadLocalStorage && app.loadLocalStorage('lore-watched');
  const at = kept && typeof kept === 'object' ? kept.at : kept; // kept in a box, because Obsidian forgets a plain 0, which is "Not started"
  return Number.isInteger(at) && at >= 0 && at < 6 ? at : NOW;
}
/* ---- Share: a link, a picture or a text of what is open ---- */

/** Only figures and portraits out of these games go on a shared picture. Official artwork stays out until the owner says yes. */
const FIGURE = / - (WAKFU|DOFUS|Waven|One More Gate)\b[^/]*\b(?:model|dialogue)\b/;
/** The first figure of a note with the credit that stands under it: { file, credit }, or null. */
function figureOf(text) {
  for (const m of text.matchAll(/!\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))\)/g)) {
    const game = ((m[1] || m[2]).match(FIGURE) || [])[1];
    const credit = game && text.slice(m.index).match(/\bPictures?: ([^\n]*?© ?[^.\n*]+)/);
    if (credit && credit[1].includes(game)) return { file: decodeURIComponent(m[1] || m[2]), credit: plainText(credit[1]).trim() };
  }
  return null;
}

/** How sure a fact is and which work it comes from: "Official, WAKFU 1.80 game text". */
const sureOf = fact => [tr(fact.status === 'official' ? 'Official' : fact.status === 'staff' ? 'Said by the staff' : 'Told by a wiki or the press'), workOf(fact.source)].filter(Boolean).join(', ');

/** The words to paste anywhere. `card`: { title, tag, say, summary, fact }. */
function shareText({ title, tag, say, more, summary, fact }, link) {
  return [say || title + (tag ? ` (${tag})` : ''), more && `\n${more}\n`, summary, fact && `${plainText(fact.what)} (${sureOf(fact)})`, `KrosmozLorePoint: ${link}`].filter(Boolean).join('\n');
}

/** A text in lines that fit. `measure` gives the width of a text. A word that is too long alone is cut. */
function wrapWords(text, width, measure) {
  const lines = [];
  let line = '';
  for (let word of asText(text).split(/\s+/).filter(Boolean)) {
    if (line && measure(`${line} ${word}`) <= width) { line += ' ' + word; continue; }
    if (line) lines.push(line);
    while (measure(word) > width && [...word].length > 1) {
      let cut = [...word];
      while (cut.length > 1 && measure(cut.join('')) > width) cut.pop();
      lines.push(cut.join(''));
      word = word.slice(cut.join('').length);
    }
    line = word;
  }
  return line ? [...lines, line] : lines;
}
/** The address of a place on the website: the page of a note, or a spot in one of the plugins. */
const SITE = 'https://toru8p.github.io/KrosmozLorePoint/explore/';
const spotOf = ({ view, key, path }) => view === VIEW || view === NOTE ? (path ? 'note/' + path : '') : key ? `${view.slice(5)}/${key}` : '';

const logic = { WORKS, WORK_LINKS, STORIES, STOPS, START_VIEWS, wayOf, spotIn, goesWith, startSpot, myList, startText, nightSky, drawStartMap, LORE, placeOf, nextLife, OWN, ownOf, ownPlace, WISHES, KNOW, TRUST, stageOfText, stageOfEvent, stageOfNote, spoilersIn, spoilerOf, watchedOf, TELLS, factRows, workOf, indexFacts, searchFacts, marked, factUrl, factSpot, figureOf, sureOf, shareText, wrapWords, FORM, isGap, fairQuestion, tellsApart, newRound, choose, runsOf, fewNames, signOf, packChoices, unpackChoices, sameRound, GUESS, worthOf, hintsOf, newGuess, askGuess, tellGuess, leaveGuess, MOODS, moodOf, moodAfter, FIGURES, pickFigure, sumOf, isOver, nextTurn, sameGuess, cluesOf, hideName, othersFor, reach, spotOf, GAMES, WORLDS, gamesNamed, gamesOf, newest, SHELVES, shelve, factsOf, pictureOf, speakersOf, saidAbout, toFind, searchable, buildPlaces, hasDay, readMarks, SHORT, WORDS, tr, speak: code => { lang = code; }, placeOf, readSettings, search, today, LORE, SPARE, SUBJECTS, LISTS, HELP };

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
    const inner = this.main.createDiv({ cls: 'lh-inner' });
    inner.createEl('p', { text: tr('The notes could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
    inner.createEl('button', { cls: 'lh-main', text: tr('Try again') }).onclick = () => { this.main.empty(); this.load_(); };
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
    root.addClass('lore-home');
    root.toggleClass('is-ru', lang === 'ru');
    this.bar = root.createDiv({ cls: 'lh-bar' });
    this.fillBar(this.bar.createDiv({ cls: 'lh-bar-left' }));
    this.aroundBtn = helpCorner(this.bar, this.app, 'lh', () => this.startTour());
    this.main = root.createDiv({ cls: 'lh-page' });
    this.tourEl = root.createDiv({ cls: 'lh-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  searchField(parent, text) {
    const field = this.field = parent.createEl('input', { cls: 'lh-search', attr: { type: 'search', placeholder: text, 'aria-label': text } });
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
    if (had) { const b = this.contentEl.querySelector('.lh-langs [aria-pressed="true"]'); if (b) b.focus(); }
  }

  draw(keep = false) {
    const top = this.main.scrollTop;
    this.main.empty();
    this.aroundBtn.disabled = !this.data;
    const inner = this.main.createDiv({ cls: 'lh-inner' });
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
    this.spotEl = el.createDiv({ cls: 'lh-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'lh-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lh-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lh-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lh-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lh-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lh-main', text: last ? tr('Start exploring') : tr('Next') });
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
    setIcon(parent.createSpan({ cls: ('lh-icon ' + cls).trim(), attr: { 'aria-hidden': 'true' } }), name);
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
    parent.createEl('button', { cls: 'lh-name', text, attr: { 'data-lore': file.path } }).onclick = () => this.openNote(file.path);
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
      const old = parent.querySelector(':scope > .lh-more');
      if (old) old.remove();
      const first = at;
      for (const x of all.slice(at, at + size)) one(parent, x);
      at += size;
      if (at < all.length) parent.createEl('button', { cls: 'lh-more', text: `${tr('Show more')} (${all.length - at})` }).onclick = more;
      if (first) { const next = parent.children[first]; const to = next && (next.matches('button, a') ? next : next.querySelector('button, a')); if (to) to.focus(); }
    };
    more();
  }
}


class View extends LoreView {
  constructor(leaf, plugin) { super(leaf, plugin); this.sift = { gap: '', sure: '', kind: '' }; this.subject = ''; this.chance = null; this.play = ''; this.who = null; }

  getViewType() { return VIEW; }
  getDisplayText() { const own = OWN.find(([play]) => play === ownOf(this.play)); return tr(own ? own[2] : 'Home'); }
  getIcon() { return ICON; }

  fillBar(bar) {
    const field = this.searchField(bar, tr('Find any note, such as Yugo'));
    field.onkeydown = ev => {
      if (ev.key !== 'Enter' || !this.data || this.play === 'facts') return;
      const [first] = search(this.data.notes, this.query);
      if (first) this.openNote(first.item.path);
    };
  }

  async read() { return this.notes().map(({ path, name, fm }) => ({ path, name, fm })).filter(n => n.fm.type); }

  prepare(found) {
    const notes = toFind(found, this.app.metadataCache.resolvedLinks || {});
    const count = {};
    for (const n of notes) count[n.type] = (count[n.type] || 0) + 1;
    count.open = notes.filter(n => n.type === 'conflict' && asText(n.fm.ruling) === 'open').length; // as Lore Mysteries counts them
    return { notes, count };
  }

  found() { this.subject = ''; if (this.query.trim() && this.play !== 'facts') this.setPlay('', false); if (this.data) this.draw(); }

  /** What the last update brought. The words come from the note Updates, so there is one place to write them. */
  async drawNews(box) {
    const file = this.app.vault.getFileByPath('Updates.md');
    const news = file && newest(await this.app.vault.cachedRead(file));
    if (!news || !news.lines.length) return box.remove();
    const head = box.createEl('h2', { text: tr('What is new') + ' ' });
    head.createSpan({ cls: 'lh-soft', text: news.when });
    const list = box.createEl('ul');
    for (const [start, rest] of news.lines) {
      const li = list.createEl('li');
      if (start) li.createEl('strong', { text: start + ' ' });
      li.appendText(rest);
    }
    box.createEl('button', { text: tr('All updates') }).onclick = () => this.openNote('Updates.md');
  }

  drawPage(inner) {
    if (this.play !== 'guess') this.mood = undefined; // no movement when the game opens again
    this.field.placeholder = this.play === 'facts' ? tr('A word in a fact, such as immortal') : tr('Find any note, such as Yugo');
    this.field.setAttribute('aria-label', this.field.placeholder);
    if (this.play === 'facts') return this.drawFacts(inner);
    if (this.query.trim()) {
      const hits = search(this.data.notes, this.query);
      this.results(inner, tr('Found: {0}', hits.length), hits.map(h => h.item), hits.length && hits[0].loose ? tr('No name is written like this. These are the nearest ones.') : '');
      return this.drawFound(inner.createDiv(), this.query);
    }
    if (this.subject) {
      const [type, name] = SUBJECTS.find(s => s[0] === this.subject);
      const notes = this.data.notes.filter(n => n.type === type).sort((a, b) => byName(localName(a.fm) || a.name, localName(b.fm) || b.name));
      return this.results(inner, tr(name), notes, type === 'community' ? tr('Not official') : '');
    }
    const game = chosenGame(this.app);
    if (this.play === 'who') return this.drawWho(inner, game);
    if (this.play === 'guess') return this.drawGuess(inner, game);
    if (this.play === 'choose') return this.drawChoose(inner, game);
    if (this.play === 'guide') return this.drawGuide(inner);
    if (this.play === 'start') return this.drawStart(inner);
    if (this.play === 'games') return this.drawMini(inner, game);
    this.drawGames(inner, game);
    if (game) return this.drawWorld(inner, game);
    const top = inner.createDiv({ cls: 'lh-top' });
    top.createEl('h1', { text: tr('Lore of the World of Twelve') });
    top.createEl('p', { cls: 'lh-soft', text: tr('Everything we know about the story of WAKFU, DOFUS and the other works of Ankama, with a source for each fact.') });
    const ways = top.createDiv({ cls: 'lh-to-own' });
    for (const [play, icon, text] of [['guide', 'book-open', tr('New here? The guide shows what everything is for.')], ['start', 'compass', tr('What should I watch or read first?')], ['games', 'gamepad-2', tr('Mini-games')]]) {
      const b = ways.createEl('button');
      this.drawIcon(b, icon);
      b.createSpan({ text });
      b.onclick = () => { this.setPlay(play); this.main.querySelector('h1').focus(); };
    }

    this.drawMarks(inner.createDiv({ cls: 'lh-box lh-marks' })); // what the reader kept comes first: it is why they come back
    this.drawReading(inner);
    this.drawPlugins(inner);
    this.drawPlay(inner);
    this.drawAsk(inner);
    this.drawChanges(inner);
    this.drawSubjects(inner);
    const low = inner.createDiv({ cls: 'lh-low' });
    this.drawChance(low.createDiv({ cls: 'lh-box lh-chance' }));
    const seen = ((this.app.workspace.getLastOpenFiles && this.app.workspace.getLastOpenFiles()) || []).map(p => this.data.notes.find(n => n.path === p)).filter(Boolean).slice(0, 5);
    if (this.app.website) this.app.website.keepBox(low.createDiv({ cls: 'lh-box lh-keep' }));
    if (seen.length) this.links(low, tr('Where you were'), seen.map(n => [localName(n.fm) || n.name, asText(n.fm.summary), n.path]));
    const pages = all => all.map(([name, what]) => { const f = this.app.metadataCache.getFirstLinkpathDest(name, ''); return f && [name, tr(what), f.path]; }).filter(Boolean);
    this.links(low, tr('Lists'), pages(LISTS));
    this.links(low, tr('Help out'), pages(HELP));
    this.drawNews(inner.createDiv({ cls: 'lh-box lh-news' })); // last: a returning reader looks here once, then goes on reading
    this.drawFoot(inner);
  }

  /** The last lines of the home page: why the notes are not translated, and whose world this is. */
  drawFoot(inner) {
    if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('Most notes are in English.') });
    inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('This is a fan project, not made or approved by Ankama. WAKFU, DOFUS and their worlds belong to Ankama.') });
  }

  /** Two questions to the reader: how far they are in the series, and whether big movements are welcome. */
  drawReading(inner) {
    const { plugin } = this, box = inner.createDiv({ cls: 'lh-reading' });
    const part = (title, words) => { const el = box.createDiv({ cls: 'lh-box' }); el.createEl('h2', { text: title }); el.createEl('p', { text: words }); return el; };
    const watch = part(tr('Are you still watching the Wakfu series?'), tr('Tell us how far you are, and what comes later is hidden behind small doors. You can open each one yourself.'));
    const row = watch.createDiv({ cls: 'lh-far', attr: { role: 'group', 'aria-label': tr('How far have you watched?') } });
    const note = watch.createEl('p', { cls: 'lh-soft', text: tr('Later parts are hidden now. Not every fact names its season, so something may still slip through.'), attr: { role: 'status' } });
    const light = part(tr('Slow computer or phone?'), tr('Light mode leaves out the big movements. Everything else stays the same.'));
    const lamp = light.createEl('button', { cls: 'lh-light' });
    setIcon(lamp.createSpan(), 'feather');
    lamp.createSpan({ text: tr('Light mode') });
    lamp.onclick = () => plugin.setLight(!this.app.loadLocalStorage('lore-light'));
    const ways = [[NOW, tr('Show everything')], [0, tr('Not started')], [1, tr('Season {0}', 1)], [2, tr('Season {0}', 2)], [3, tr('The specials')], [4, tr('Season {0}', 3)]];
    const buttons = ways.map(([at, text]) => { const b = row.createEl('button', { text }); b.onclick = () => plugin.setWatched(at); return [at, b]; });
    this.sayReading = () => {
      const now = watchedOf(this.app);
      for (const [at, b] of buttons) b.setAttribute('aria-pressed', String(at === now));
      note.hidden = now === NOW;
      lamp.setAttribute('aria-pressed', String(!!this.app.loadLocalStorage('lore-light')));
    };
    this.sayReading();
  }

  /** The ways into the story, each with a live number. */
  drawPlugins(inner) {
    inner.createEl('h2', { text: tr('Explore') });
    const cards = inner.createDiv({ cls: 'lh-cards' });
    for (const [id, icon, name, what, live] of LORE) {
      const b = cards.createEl('button', { cls: 'lh-plugin' });
      this.drawIcon(b, icon);
      const text = b.createSpan({ cls: 'lh-plugin-text' });
      text.createEl('strong', { text: tr(name) });
      text.createSpan({ text: tr(what) });
      text.createSpan({ cls: 'lh-live', text: live(this.data) });
      b.onclick = () => this.start(id, name);
    }
  }

  /* ---- the facts themselves ---- */

  /** The way to the lore changes in the timeline, with the newest big one. */
  drawChanges(inner) {
    const changes = this.data.notes.filter(n => n.type === 'version-change');
    if (!changes.length) return;
    const box = inner.createDiv({ cls: 'lh-box lh-ask' });
    const text = box.createDiv();
    text.createEl('h2', { text: tr('How has the lore changed?') });
    text.createEl('p', { text: tr('New peoples, rewritten origins and dropped stories, by the date in the real world.') });
    const last = changes.filter(n => asText(n.fm.big) === 'true' && /^\d{4}/.test(asText(n.fm.date))).sort((a, b) => asText(b.fm.date).localeCompare(asText(a.fm.date)))[0];
    if (last) {
      const p = text.createEl('p', { cls: 'lh-soft', text: tr('The latest big change:') + ' ' });
      p.createEl('button', { cls: 'lh-name', text: localName(last.fm) || last.name, attr: { 'data-lore': last.path } }).onclick = () => this.plugin.jump('lore-timeline', last.path);
    }
    box.createDiv({ cls: 'lh-actions' }).createEl('button', { cls: 'lh-main', text: tr('Lore changes') }).onclick = () => this.plugin.jump('lore-timeline', 'changes');
  }

  /** The way from the home page to the facts. */
  drawAsk(inner) {
    const box = inner.createDiv({ cls: 'lh-box lh-ask' });
    const text = box.createDiv();
    text.createEl('h2', { text: tr('Not a name, but a question?') });
    text.createEl('p', { text: tr('Look inside the facts, for example for "immortal" or "prophecy".') });
    const go = box.createDiv({ cls: 'lh-actions' });
    go.createEl('button', { cls: 'lh-main', text: tr('Search the facts') }).onclick = () => { this.openFacts(); this.field.focus(); };
    go.createEl('button', { text: tr('What is still missing') }).onclick = () => { this.openFacts('', { gap: 'why' }); this.main.querySelector('h1').focus(); };
  }

  /** The page of the facts, with a word and filters if they are given. */
  openFacts(query = '', sift = {}) {
    this.setPlay('facts', false);
    this.subject = '';
    this.query = query;
    if (this.field) this.field.value = query;
    this.sift = { gap: '', sure: '', kind: '', ...sift };
    if (this.data) { this.draw(); this.main.scrollTop = 0; }
  }

  /** The facts of the game that is picked. Null while they are read; the page is then drawn again. */
  facts() {
    const { plugin } = this;
    if (plugin.facts_) { const mine = new Set(this.data.notes.map(n => n.path)); return plugin.facts_.filter(f => mine.has(f.path)); }
    plugin.readFacts().then(() => { if (this.data && this.contentEl.isConnected) this.draw(true); }, () => { this.broken = true; if (this.data) this.draw(true); });
    return null;
  }

  drawFacts(inner) {
    const back = inner.createEl('button', { cls: 'lh-to-home' });
    this.drawIcon(back, 'arrow-left');
    back.appendText(tr('Back to the home page'));
    back.onclick = () => { this.setPlay(''); this.main.querySelector('.lh-ask button').focus(); };
    inner.createDiv({ cls: 'lh-top' }).createEl('h1', { text: tr('Search the facts'), attr: { tabindex: '-1' } });
    if (this.broken) {
      inner.createEl('p', { text: tr('The facts could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
      inner.createEl('button', { cls: 'lh-main', text: tr('Try again') }).onclick = () => { this.broken = false; this.draw(); };
      return;
    }
    const facts = this.facts();
    if (!facts) return inner.createEl('p', { cls: 'lh-soft', text: tr('Looking through the facts…'), attr: { role: 'status' } });
    const { sift } = this, typed = this.query.trim();
    const found = typed ? searchFacts(facts, typed) : { hits: [...facts].sort((a, b) => (b.note.used || 0) - (a.note.used || 0) || byName(a.note.name, b.note.name) || a.n - b.n), words: [], instead: '' };
    const kinds = SUBJECTS.filter(([type]) => found.hits.some(f => f.note.type === type) || sift.kind === type);

    const row = inner.createDiv({ cls: 'lh-filters lh-fact-filters' });
    const pick = (key, label, options) => {
      const s = row.createEl('select', { attr: { 'aria-label': label, 'data-sift': key } });
      for (const [value, text] of options) s.createEl('option', { value, text });
      s.value = sift[key];
      s.onchange = () => { sift[key] = s.value; this.draw(); this.main.querySelector(`[data-sift="${key}"]`).focus(); };
    };
    pick('sure', tr('How sure is it?'), [['', tr('Every fact')], ['official', tr('Only official')], ['reported', tr('Told by a wiki or the press')]]);
    pick('gap', tr('What is still missing'), [['', tr('Known or not')], ['why', tr('Without a reason')], ['when', tr('Without a date')], ['who', tr('Without a person')]]);
    pick('kind', tr('What it is about'), [['', tr('About everything')], ...kinds.map(([type, name]) => [type, tr(name)])]);
    const hits = found.hits.filter(f => (!sift.sure || f.status === sift.sure) && (!sift.gap || isGap(f[sift.gap])) && (!sift.kind || f.note.type === sift.kind));

    inner.createEl('h2', { text: tr('Found: {0}', hits.length), attr: { role: 'status' } });
    if (found.instead) inner.createEl('p', { cls: 'lh-soft', text: tr('No fact is written like this. These have: {0}', found.instead) });
    if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft', text: tr('The facts are in English. Names work in every language, other words only in English.') });
    if (sift.gap) {
      const p = inner.createEl('p', { cls: 'lh-soft', text: tr('Do you know the answer to one of these? Press "I know this", and a form opens with the fact already in it.') + ' ' });
      p.createEl('button', { cls: 'lh-name', text: tr('More open questions stand in Lore Mysteries.') }).onclick = () => this.start('lore-mysteries', 'Lore Mysteries');
    }
    if (!hits.length) {
      const game = chosenGame(this.app), set = sift.sure || sift.gap || sift.kind;
      inner.createEl('p', { text: tr(set ? 'No fact fits all of these filters.' : 'No fact has these words. Try one word less, or another word for the same thing.') });
      const go = inner.createDiv({ cls: 'lh-actions' });
      if (set) go.createEl('button', { cls: 'lh-main', text: tr('Remove the filters') }).onclick = () => { this.sift = { gap: '', sure: '', kind: '' }; this.draw(); this.main.querySelector('select').focus(); };
      if (game) go.createEl('button', { text: tr('All games') }).onclick = () => this.plugin.setGame('');
      return;
    }
    this.parts(inner.createDiv({ cls: 'lh-facts' }), hits, 30, (el, f) => this.factCard(el, f, found.words, sift.gap));
  }

  factCard(el, fact, words, gap = '') {
    const { plugin } = this, name = localName(fact.note.fm) || fact.note.names[0];
    const card = el.createDiv({ cls: 'lh-fact' });
    const b = card.createEl('button', { cls: 'lh-fact-open' });
    b.createSpan({ cls: 'lh-row-name', text: name });
    const what = b.createSpan();
    plugin.mark(what, plainText(fact.what), words);
    b.onclick = () => plugin.showFact(fact.path, fact.n);
    const line = card.createDiv({ cls: 'lh-fact-line' });
    plugin.factLine(line, fact);
    if (gap) line.createEl('a', { cls: 'external-link lh-know', text: tr('I know this'), href: factUrl(name, fact, gap), attr: { target: '_blank', rel: 'noopener' } }).onclick = ev => { ev.preventDefault(); plugin.reportFact(fact.path, fact, gap); }; // Lore Report asks for the source, which the form insists on
    plugin.factButton(line, fact.path, fact);
  }

  /** Under the names that were found: the first facts with the same words. */
  drawFound(box, typed) {
    const show = () => {
      if (!box.isConnected || !this.plugin.facts_) return;
      const { hits, words, instead } = searchFacts(this.facts(), typed);
      if (!hits.length) return;
      box.createEl('h2', { text: tr('Facts with these words: {0}', hits.length) });
      if (instead) box.createEl('p', { cls: 'lh-soft', text: tr('No fact is written like this. These have: {0}', instead) });
      const list = box.createDiv({ cls: 'lh-facts' });
      for (const f of hits.slice(0, 8)) this.factCard(list, f, words);
      if (hits.length > 8) box.createEl('button', { cls: 'lh-more', text: tr('Show all {0} facts', hits.length) }).onclick = () => { this.openFacts(typed); this.main.querySelector('h1').focus(); };
    };
    this.plugin.readFacts().then(show, () => {});
  }

  drawPlay(inner) {
    if (!this.playable()) return;
    inner.createEl('h2', { text: tr('Play') });
    this.playCards(inner);
  }

  playable() { return (this.data.count.character || 0) >= 20; }

  playCards(inner) {
    const cards = inner.createDiv({ cls: 'lh-cards lh-play-cards' }), best = Number(this.app.loadLocalStorage('lore-guess-best')) || 0;
    for (const [play, icon, name, what, live] of [
      ['who', 'user', 'Who am I?', 'Guess the character with as few clues as you can.', tr('Best streak: {0}', this.score().best)],
      ['guess', 'message-circle-question', 'One fact at a time', 'Facts open one by one. Type the name as early as you can.', best ? tr('Best result: {0} of {1}', best, GUESS.people * GUESS.full) : ''],
      ['choose', 'users', 'Choose one', 'Two enter, one stays. Who wins?', this.longest()],
    ]) {
      const b = cards.createEl('button', { cls: 'lh-plugin' });
      this.drawIcon(b, icon);
      const text = b.createSpan({ cls: 'lh-plugin-text' });
      text.createEl('strong', { text: tr(name) });
      text.createSpan({ text: tr(what) });
      if (live) text.createSpan({ cls: 'lh-live', text: live });
      b.onclick = () => { this.setPlay(play); this.main.querySelector('h1').focus(); };
    }
    this.drawLife(cards);
  }

  /** The card "A life on the timeline": type a name and pick it, or let chance decide. */
  drawLife(cards) {
    const people = this.data.notes.filter(n => n.type === 'character' && this.plugin.lifeOf(n.path));
    if (!people.length) return;
    const play = path => this.plugin.jump('lore-timeline', 'play:' + path);
    const card = cards.createDiv({ cls: 'lh-plugin lh-life', attr: { role: 'group', 'aria-label': tr('A life on the timeline') } });
    this.drawIcon(card, 'play');
    const text = card.createDiv({ cls: 'lh-plugin-text' });
    text.createEl('strong', { text: tr('A life on the timeline') });
    text.createSpan({ text: tr('Pick a character and watch their story, event by event.') });
    const row = text.createDiv({ cls: 'lh-life-row' });
    this.namePicker(row, { label: tr('Whose life? Type a name'), items: people, none: tr('No life to play under this name yet. Try another one.'), beside: n => tr('Events: {0}', this.plugin.lifeOf(n.path)), pick: n => play(n.path) });
    row.createEl('button', { text: tr('Surprise me') }).onclick = () => {
      const { path, left } = nextLife(this.lives(), this.livesLeft);
      this.livesLeft = left;
      if (path) play(path);
    };
    text.createSpan({ cls: 'lh-live', text: tr('Characters to choose from: {0}', people.length) });
  }

  /**
   * A field to type a name in. The fitting names open under it, in every language and with small mistakes, and `pick` gets the chosen note.
   * `beside`: a few words at the end of a line. `none`: what to say when no name fits.
   */
  namePicker(parent, { label, items, none, pick, beside = () => '' }) {
    const id = `lh-names-${this.pickers = (this.pickers || 0) + 1}`, box = parent.createDiv({ cls: 'lh-picker' });
    const input = box.createEl('input', { cls: 'lh-picker-field', attr: { type: 'search', placeholder: label, 'aria-label': label, autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': id } });
    const list = box.createDiv({ cls: 'lh-picker-list', attr: { id, role: 'listbox', 'aria-label': label } });
    const say = box.createEl('p', { cls: 'lh-soft lh-picker-say', attr: { role: 'status' } });
    let hits = [], at = 0;
    const close = () => { hits = []; list.empty(); input.setAttr('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const take = note => { input.value = ''; close(); say.empty(); pick(note); };
    const mark = () => {
      [...list.children].forEach((row, i) => { row.toggleClass('is-on', i === at); row.setAttr('aria-selected', String(i === at)); });
      input.setAttr('aria-activedescendant', `${id}-${at}`);
      if (list.children[at]) list.children[at].scrollIntoView({ block: 'nearest' });
    };
    const show = () => {
      close();
      const typed = input.value.trim();
      hits = typed ? findNamed(items, typed, n => n.names, (a, b) => (b.used || 0) - (a.used || 0) || byName(a.name, b.name)).slice(0, 8) : [];
      say.setText(typed && !hits.length ? none : '');
      at = 0;
      if (!hits.length) return;
      hits.forEach(({ item, as }, i) => {
        const call = localName(item.fm) || item.name, row = list.createDiv({ cls: 'lh-picker-hit', attr: { id: `${id}-${i}`, role: 'option' } });
        row.createSpan({ text: call });
        const more = [as !== call && !plainKey(call).includes(plainKey(as)) ? as : '', beside(item)].filter(Boolean).join(' · ');
        if (more) row.createSpan({ cls: 'lh-soft', text: more });
        row.onmousedown = ev => ev.preventDefault(); // the field keeps the keyboard until the click is done
        row.onclick = () => take(item);
      });
      input.setAttr('aria-expanded', 'true');
      mark();
      list.scrollIntoView({ block: 'nearest' }); // a list at the end of the page would stand below the edge
    };
    input.oninput = show;
    input.onfocus = () => { if (input.value.trim()) show(); };
    input.onblur = close;
    input.onkeydown = ev => {
      if (ev.isComposing) return;
      if (ev.key === 'Escape' && hits.length) { ev.preventDefault(); ev.stopPropagation(); close(); return; }
      if (ev.key === 'Enter') { ev.preventDefault(); if (hits[at]) take(hits[at].item); return; }
      if (!hits.length || !['ArrowDown', 'ArrowUp'].includes(ev.key)) return;
      ev.preventDefault();
      at = (at + (ev.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      mark();
    };
    return { input, say };
  }

  /** The paths of the characters for the random life: three events or more. A game with few such characters takes those with two as well. */
  lives() {
    const all = this.data.notes.filter(n => n.type === 'character' && this.plugin.lifeOf(n.path)).map(n => n.path), long = all.filter(p => this.plugin.lifeOf(p) >= 3);
    return long.length < 10 ? all : long;
  }

  /** Opens a game, or goes back to the home page with ''. */
  setPlay(name, draw = true, shared = '') {
    if (draw && name !== 'guess') this.plugin.guess = this.guessing = null; // who leaves "One fact at a time" starts anew next time; a look at a note or a search does not end it
    if (this.play === name && (this.shared || '') === shared) {
      if (draw && !name && (this.subject || this.query) && this.data) { this.subject = this.query = this.field.value = ''; this.draw(); this.main.scrollTop = 0; } // Home leads out of a list or a search too
      return;
    }
    this.play = name;
    this.shared = shared; // the choices out of a link
    this.app.workspace.trigger('lore-play', name);
    if (this.leaf.updateHeader) this.leaf.updateHeader(); // the title of the tab
    if (this.titleEl) this.titleEl.setText(this.getDisplayText());
    if (!draw) return;
    this.subject = this.query = '';
    if (this.field) this.field.value = '';
    if (this.data) { this.draw(); this.main.scrollTop = 0; }
  }

  /** The streak is kept on this device only. */
  score() { const s = this.app.loadLocalStorage('lore-who') || {}; return { streak: Number(s.streak) || 0, best: Number(s.best) || 0 }; }

  /** Picks a character with enough clues, and three others. */
  async ask(game) {
    const round = this.who = { game, note: null };
    const { vault, metadataCache: mc } = this.app;
    const links = mc.resolvedLinks || {}, known = {};
    for (const from in links) for (const to in links[from]) known[to] = (known[to] || 0) + 1;
    const people = this.data.notes.filter(n => n.type === 'character').sort((a, b) => (known[b.path] || 0) - (known[a.path] || 0));
    this.asked = (this.asked || []).slice(-40);
    const near = people.slice(0, reach(this.score().streak, people.length));
    const deck = shuffled(near.filter(n => !this.asked.includes(n.path)));
    try {
      for (const note of deck.length ? deck : shuffled(near)) {
        const file = vault.getFileByPath(note.path);
        const text = file ? await vault.cachedRead(file) : '';
        if (this.who !== round) return; // another game was picked meanwhile
        const all = cluesOf(note, text), candidates = [];
        if (all.length) for (const one of othersFor(note, all, people.slice(0, Math.max(near.length, 60)))) candidates.push({ note: one, clues: cluesOf(one, await vault.cachedRead(vault.getFileByPath(one.path))) });
        if (this.who !== round) return;
        const question = fairQuestion(all, candidates);
        if (!question) continue;
        const { others, clues } = question;
        this.asked.push(note.path);
        Object.assign(round, { note, clues, shown: 2, options: shuffled([note, ...others]), picture: pictureOf(text, chosenGame(this.app)), given: '' });
        break;
      }
    } catch (error) { // online, when a note does not arrive
      console.error(error);
      if (this.who !== round) return;
      round.failed = true;
    }
    round.none = !round.note;
    if (this.play === 'who' && this.data && !this.query.trim()) this.draw();
  }

  /** The top of a game: the way back, and which game the characters come from. */
  drawHead(inner, game) {
    const head = inner.createDiv({ cls: 'lh-who-head' });
    const back = head.createEl('button', { cls: 'lh-to-home' });
    this.drawIcon(back, 'arrow-left');
    back.appendText(tr('Back to the mini-games'));
    back.onclick = () => { this.setPlay('games'); this.main.querySelector('h1').focus(); };
    this.drawGames(head, game);
  }

  /* ---- "Choose one": the round is kept on this device, so a visit to a note does not end it ---- */

  callPath(path) { const n = this.data.notes.find(one => one.path === path); return n ? localName(n.fm) || n.name : baseName(path); }

  longest() { const top = this.app.loadLocalStorage('lore-choose-best'); return top && top.path ? tr('Longest streak: {0} ({1})', top.streak, this.callPath(top.path)) : ''; }

  drawChoose(inner, game) {
    this.drawHead(inner, game);
    const top = inner.createDiv({ cls: 'lh-top' });
    top.createEl('h1', { text: tr('Choose one'), attr: { tabindex: '-1' } });
    const { vault, metadataCache: mc } = this.app;
    const people = this.data.notes.filter(n => n.type === 'character' && asText(n.fm.summary));
    const seen = people.filter(n => ((mc.getFileCache(vault.getFileByPath(n.path)) || {}).embeds || []).length); // a face helps to choose
    const pool = seen.length >= 12 ? seen : people;
    if (pool.length < 8) return inner.createEl('p', { text: tr('We do not have enough characters from {0} for this game yet.', game) });
    const keep = round => this.app.saveLocalStorage('lore-choose', round);
    if (this.shared) {
      const theirs = unpackChoices(this.shared, this.plugin.known().filter(n => n.type === 'character').map(n => n.path));
      if (theirs) return this.drawTheirs(inner, game, theirs, pool.map(n => n.path), keep);
      inner.createEl('p', { cls: 'lh-soft', text: tr('The choices in this link do not fit our notes any more. Here is the game itself.') });
    }
    let round = sameRound(this.app.loadLocalStorage('lore-choose'), game, new Set(people.map(n => n.path)));
    if (!round) keep(round = newRound(pool.map(n => n.path), game));
    const again = () => { keep(null); this.draw(); this.main.querySelector('.lh-choice').focus({ preventScroll: true }); };
    const over = round.pair.length < 2;
    const shared = (path, say, past) => this.plugin.share(['home', game, 'choose', packChoices(past)].filter(Boolean).join('/'), tr('Choose one'), { path, say }); // the link shows these choices

    const main = inner.createDiv({ cls: 'lh-choose' });
    if (over) {
      const go = this.drawChampion(main, { path: round.champion, title: tr('Champion of the round: {0}!', this.callPath(round.champion)),
        more: round.top.path !== round.champion ? tr('In this round, {0} won the most in a row: {1}.', this.callPath(round.top.path), round.top.streak) : '' });
      go.createEl('button', { cls: 'lh-main', text: tr('New round') }).onclick = again;
      go.createEl('button', { text: tr('Share my champion') }).onclick = () => shared(round.champion, tr('My champion in "Choose one" is {0}, chosen over {1}. Who is yours?', this.callPath(round.champion), fewNames(round.past.filter(p => p.won === round.champion).map(p => this.callPath(p.lost)))), round.past);
      go.createEl('button', { text: tr('Open the note') }).onclick = () => this.openNote(round.champion);
      this.drawPast(main.createDiv({ cls: 'lh-past' }), round.past, true);
      if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('Most notes are in English.') });
      return;
    }
    const box = main.createDiv({ cls: 'lh-choices' });
    for (const path of round.pair) {
      if (path !== round.pair[0]) box.createDiv({ cls: 'lh-versus', text: 'VS', attr: { 'aria-hidden': 'true' } });
      const side = box.createDiv({ cls: 'lh-choice-side' });
      const b = side.createEl('button', { cls: 'lh-choice' });
      this.drawChoice(b, people.find(n => n.path === path));
      side.createEl('button', { cls: 'lh-choice-note', text: tr('Open the note') }).onclick = () => this.openNote(path);
      b.onclick = async () => {
        if (box.classList.contains('is-decided')) return; // a second click while the other one leaves
        box.addClass('is-decided');
        b.addClass('is-winner');
        if (!isCalm(document)) await new Promise(done => window.setTimeout(done, 380));
        if (!box.isConnected) return; // another page was opened meanwhile
        const next = choose(round, path), best = this.app.loadLocalStorage('lore-choose-best');
        keep(next);
        if (!best || next.streak > best.streak) this.app.saveLocalStorage('lore-choose-best', { path, streak: next.streak });
        this.draw(true);
        const all = [...this.main.querySelectorAll('.lh-choice')];
        if (next.pair.length < 2) { this.move(this.main.querySelector('.lh-champion'), 'is-fresh'); this.main.querySelector('.lh-actions button').focus({ preventScroll: true }); this.main.scrollTop = 0; return; }
        const at = next.pair.indexOf(path);
        this.move(all[1 - at], 'is-fresh'); // only the new one moves
        all[at].focus({ preventScroll: true });
      };
    }
    this.drawPast(main.createDiv({ cls: 'lh-past' }), round.past || [], false);
    main.createEl('p', { cls: 'lh-soft', text: tr('The one you choose stays. The other does not come back in this round.') });
    if (round.champion) {
      const go = main.createDiv({ cls: 'lh-actions' }), [last] = round.past;
      if (last) go.createEl('button', { text: tr('Share this match') }).onclick = () => shared(last.won, tr('In "Choose one" I took {0} over {1}. Who would you pick?', this.callPath(last.won), this.callPath(last.lost)), [last]);
      go.createEl('button', { text: tr('Start again') }).onclick = again;
    }
    if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('Most notes are in English.') });
  }

  /** One block with all that belongs to the winner: the picture, who it is, and the buttons. `lost`: the other one of a single match, in grey beside it. Gives the row for the buttons. */
  drawChampion(main, { path, lost = '', before = '', title, more = '' }) {
    const box = main.createDiv({ cls: 'lh-champion' + (lost ? ' is-match' : '') }), pictures = box.createDiv({ cls: 'lh-champion-pictures' }), credits = new Set();
    const row = pictures.createDiv({ cls: 'lh-champion-row' }), credit = pictures.createSpan({ cls: 'lh-soft lh-champion-credit' });
    for (const one of [path, lost].filter(Boolean)) {
      if (one === lost) row.createSpan({ cls: 'lh-past-over', text: tr('over') });
      this.photo(row.createSpan({ cls: 'lh-champion-photo' + (one === lost ? ' is-out' : '') }), one).then(said => { if (said) credit.setText([...credits.add(said)].join(' · ')); });
    }
    const text = box.createDiv({ cls: 'lh-champion-text' }), note = this.plugin.known().find(n => n.path === path);
    if (before) text.createEl('p', { cls: 'lh-soft', text: before });
    text.createEl('h2', { text: title });
    if (note) text.createEl('p', { text: plainText(note.fm.summary) });
    if (more) text.createEl('p', { cls: 'lh-soft', text: more });
    return text.createDiv({ cls: 'lh-actions' });
  }

  /** What somebody else chose, out of the link they sent. The reader's own round is not touched before they say so. */
  drawTheirs(inner, game, theirs, pool, keep) {
    const [last] = theirs, one = theirs.length === 1, main = inner.createDiv({ cls: 'lh-choose' });
    const mine = sameRound(this.app.loadLocalStorage('lore-choose'), game, new Set(this.data.notes.map(n => n.path))), begun = !!mine && mine.past.length > 0 && mine.pair.length > 1;
    const play = () => { this.setPlay('choose'); this.main.querySelector('h1').focus(); };
    const go = this.drawChampion(main, { path: last.won, lost: one ? last.lost : '', before: tr('Somebody shared their choices with you.'),
      title: one ? tr('Their choice: {0}, not {1}', this.callPath(last.won), this.callPath(last.lost)) : tr('Their champion: {0}', this.callPath(last.won)) });
    if (one) go.createEl('button', { cls: 'lh-main', text: tr('Choose between these two') }).onclick = () => { keep(newRound(pool, game, shuffled([last.won, last.lost]))); play(); };
    if (!one || begun) go.createEl('button', { cls: one ? '' : 'lh-main', text: begun ? tr('Go on with my round') : tr('Play my own round') }).onclick = () => { if (!begun) keep(null); play(); };
    go.createEl('button', { text: tr('Open the note') }).onclick = () => this.openNote(last.won);
    if (!one) this.drawPast(main.createDiv({ cls: 'lh-past' }), theirs, true, tr('Their choices')); // a single match stands in the block already
    if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('Most notes are in English.') });
  }

  /** Every choice of this round, the newest first: who was chosen, and over whom. A streak is one group with its number. */
  drawPast(box, past, all, title = tr('Your choices')) {
    if (!past.length) return box.remove();
    box.toggleClass('is-all', all);
    box.createEl('h2', { text: title });
    const list = box.createEl('ol', { attr: { tabindex: '0', 'aria-label': title } });
    const credits = new Set(), credit = box.createEl('p', { cls: 'lh-soft lh-past-credit' });
    const face = async (parent, path, cls) => {
      const b = parent.createEl('button', { cls: 'lh-past-face ' + cls, attr: { 'data-lore': path } });
      const photo = b.createSpan({ cls: 'lh-past-photo' });
      b.createSpan({ cls: 'lh-past-name', text: this.callPath(path) });
      b.onclick = () => this.openNote(path);
      const said = await this.photo(photo, path);
      if (said) credit.setText([...credits.add(said)].join(' · '));
    };
    for (const { won, lost } of runsOf(past)) {
      const run = list.createEl('li', { cls: lost.length > 6 ? 'is-long' : '' });
      face(run, won, 'is-won');
      if (lost.length > 1) run.firstElementChild.createSpan({ cls: 'lh-past-times', text: '×' + lost.length });
      run.createSpan({ cls: 'lh-past-over', text: tr('over') });
      const out = run.createDiv({ cls: 'lh-past-lost' });
      for (const path of lost) face(out, path, 'is-lost');
    }
  }

  /** Puts the picture of a character into a box and gives its credit, or draws a figure when there is none. */
  async photo(box, path) {
    const { vault, metadataCache: mc } = this.app, note = vault.getFileByPath(path);
    const picture = note && vault.getResourcePath && pictureOf(await vault.cachedRead(note), chosenGame(this.app));
    const file = picture && mc.getFirstLinkpathDest(picture.file, path);
    if (!file) { this.drawIcon(box, 'user'); return ''; }
    box.createEl('img', { attr: { src: vault.getResourcePath(file), alt: '' } });
    return picture.credit;
  }

  /** A character to choose: the picture with its credit, the name, and who that is. */
  async drawChoice(box, note) {
    const photo = box.createSpan({ cls: 'lh-choice-photo' });
    box.createEl('strong', { text: localName(note.fm) || note.name });
    box.createSpan({ text: plainText(note.fm.summary) });
    const credit = box.createSpan({ cls: 'lh-soft lh-choice-credit' });
    credit.setText(await this.photo(photo, note.path));
  }

  /* ---- "One fact at a time": the game is kept until the page is left or loaded again, so only a visit to a note does not end it ---- */

  /** Picks the next character: known ones first, nobody twice in a while, and only with enough facts. */
  async nextGuess(round) {
    if (this.guessing === round) return;
    this.guessing = round;
    const { vault, metadataCache: mc } = this.app, { guard } = this.plugin;
    const links = mc.resolvedLinks || {}, known = {};
    for (const from in links) for (const to in links[from]) known[to] = (known[to] || 0) + 1;
    const people = this.data.notes.filter(n => n.type === 'character').sort((a, b) => (known[b.path] || 0) - (known[a.path] || 0));
    const seen = listOf(this.app.loadLocalStorage('lore-guess-seen')).slice(-60), near = shuffled(people.slice(0, 160)), out = new Set(round.done.map(d => d.path));
    let next = null;
    this.guessFailed = false;
    try {
      for (const note of [...near.filter(n => !seen.includes(n.path)), ...near.filter(n => seen.includes(n.path)), ...people.slice(160)]) {
        if (out.has(note.path)) continue;
        const hints = hintsOf(note, await vault.cachedRead(vault.getFileByPath(note.path)), text => !!(guard && guard.hides(text)));
        if (this.guessing !== round) return; // another game was picked meanwhile
        if (hints.length) { next = askGuess(round, note.path, hints); break; }
      }
    } catch (error) { // online, when a note does not arrive
      console.error(error);
      if (this.guessing !== round) return;
      this.guessFailed = true;
    }
    this.guessing = null;
    if (next) {
      this.app.saveLocalStorage('lore-guess-seen', [...seen, next.now.path]);
      this.plugin.guess = next;
    }
    this.guessNone = !next && !this.guessFailed ? round.game || 'all' : '';
    if (this.play === 'guess' && this.data && !this.query.trim()) { this.draw(); const field = this.main.querySelector('.lh-guess .lh-picker-field'); if (field && !matchMedia('(pointer: coarse)').matches) field.focus({ preventScroll: true }); } // on a phone the keyboard would cover the facts
  }

  /** The figure beside the title: another one for each character. The round keeps it, so a reload does not change it. */
  drawFigure(box, code, mood) {
    const { box: [width, height], draw } = FIGURES.find(f => f.code === code), moved = this.mood !== undefined && (this.mood !== mood || this.figure !== code) && !isCalm(document);
    const drawn = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${draw(mood)}</svg>`, 'image/svg+xml').documentElement; // our own drawing, no text from outside
    const svg = box.createSvg('svg', { cls: ['lh-figure', width > 100 ? 'is-fine' : 'is-small', ...moved ? ['is-moved'] : []], attr: { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true' } });
    for (const part of [...drawn.childNodes]) svg.appendChild(document.importNode(part, true));
    this.figure = code;
    this.mood = mood;
  }

  drawGuess(inner, game) {
    this.drawHead(inner, game);
    const top = inner.createDiv({ cls: 'lh-top lh-guess-top' });
    top.createEl('h1', { text: tr('One fact at a time'), attr: { tabindex: '-1' } });
    const people = this.data.notes.filter(n => n.type === 'character'), all = GUESS.people * GUESS.full;
    const keep = round => { this.plugin.guess = round; };
    if (this.guessNone === (game || 'all')) return inner.createEl('p', { text: tr('We do not have enough characters from {0} for this game yet.', game) });
    if (this.guessFailed) {
      inner.createEl('p', { text: tr('The notes could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
      inner.createEl('button', { cls: 'lh-main', text: tr('Try again') }).onclick = () => { this.guessFailed = false; this.draw(); };
      return;
    }
    let round = sameGuess(this.plugin.guess, game, new Set(people.map(n => n.path)));
    if (!round) { if (this.guessing && this.guessing.game === game) round = this.guessing; else keep(round = newGuess(game)); }
    if (!FIGURES.some(f => f.code === round.figure)) keep(round = { ...round, figure: pickFigure(this.figure).code }); // a new game, or one from before
    this.drawFigure(top, round.figure, isOver(round) ? moodAfter(sumOf(round) / all) : round.now ? moodOf(round.now.wrong.length, round.now.given) : 0);
    if (isOver(round)) return this.drawResult(inner, round, all);
    const { now } = round, count = top.createEl('p', { cls: 'lh-streak' });
    count.createEl('strong', { text: tr('Points: {0}', sumOf(round)) });
    count.createSpan({ cls: 'lh-soft', text: tr('Character {0} of {1}', round.done.length + (now && now.given ? 0 : 1), GUESS.people) });
    if (!now) {
      inner.createEl('p', { cls: 'lh-soft', text: tr('Looking for a character…'), attr: { role: 'status' } });
      return void this.nextGuess(round);
    }
    const box = inner.createDiv({ cls: 'lh-guess' }), step = now.wrong.length, last = step === GUESS.facts - 1;
    const tell = (note, leave = false) => {
      const next = leave ? leaveGuess(round) : tellGuess(round, note ? note.path : '');
      keep(next);
      if (next.now.given && next.done.length === GUESS.people) { const best = Number(this.app.loadLocalStorage('lore-guess-best')) || 0; this.guessBest = sumOf(next) > best; if (this.guessBest) this.app.saveLocalStorage('lore-guess-best', sumOf(next)); }
      this.draw(true);
      const done = this.main.querySelector('.lh-answer');
      if (done) { this.move(done, 'is-fresh'); done.querySelector('.lh-main').focus({ preventScroll: true }); done.scrollIntoView({ block: 'nearest' }); return; }
      this.move(this.main.querySelector('.lh-facts-open li'), 'is-fresh');
      const field = this.main.querySelector('.lh-guess .lh-picker-field');
      if (note) { field.focus({ preventScroll: true }); this.main.querySelector('.lh-guess .lh-picker-say').setText(tr('No, it is not {0}. Here is a new fact.', this.callPath(note.path))); } else this.main.querySelector('.lh-guess .lh-actions button').focus({ preventScroll: true });
    };
    if (now.given) this.drawTurn(box.createDiv({ cls: 'lh-box lh-answer' }), round, keep);
    else {
      const head = box.createDiv({ cls: 'lh-guess-head' });
      head.createEl('h2', { text: tr('Who is it?') });
      head.createEl('strong', { cls: 'lh-worth', text: tr('A right answer now: +{0}', worthOf(step)) });
      const { say } = this.namePicker(box, { label: tr('Type a name, then pick it from the list'), items: people, none: tr('No character has this name. Try fewer letters.'),
        pick: note => { if (now.wrong.includes(note.path)) return say.setText(tr('You tried this name already.')); tell(note); } });
      const go = box.createDiv({ cls: 'lh-actions' });
      if (!last) go.createEl('button', { text: tr('Next fact (−{0})', GUESS.minus) }).onclick = () => tell(null);
      go.createEl('button', { text: tr('Show the answer') }).onclick = () => tell(null, true);
      go.createSpan({ cls: 'lh-soft', text: last ? tr('This is the last fact. After a wrong name you see the answer.') : tr('A wrong name opens the next fact and costs {0} points.', GUESS.minus) });
    }
    const wrong = now.wrong.filter(Boolean);
    if (wrong.length) {
      const names = box.createEl('ul', { cls: 'lh-wrong', attr: { 'aria-label': tr('Wrong names') } });
      for (const path of wrong) { const li = names.createEl('li'); this.drawIcon(li, 'x'); li.createSpan({ text: this.callPath(path) }); }
    }
    box.createEl('h2', { text: now.given ? tr('All the facts') : tr('Facts so far') });
    const open = now.given ? now.hints.length : step + 1, list = box.createEl('ol', { cls: 'lh-facts-open', attr: { reversed: '' } });
    for (let i = open - 1; i >= 0; i--) { const li = list.createEl('li', { attr: { value: String(i + 1) } }); li.createSpan({ cls: 'lh-fact-no', text: String(i + 1), attr: { 'aria-hidden': 'true' } }); li.createSpan({ text: now.hints[i] }); } // the newest stands next to the field
    if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('Most notes are in English.') });
  }

  /** The end of one turn: who it was, and what it brought. */
  drawTurn(box, round, keep) {
    const { path, given } = round.now, note = this.data.notes.find(n => n.path === path), right = given === 'right';
    this.answerPhoto(box, path);
    const text = box.createDiv();
    text.createEl('h2', { text: tr(right ? 'Right! It is {0}.' : 'Not this time. It is {0}.', this.callPath(path)), attr: { role: 'status' } });
    text.createEl('p', { text: plainText(note.fm.summary) });
    text.createEl('p', { cls: 'lh-soft', text: tr('Points for this character: {0}', round.done[round.done.length - 1].points) });
    const go = text.createDiv({ cls: 'lh-actions' }), end = round.done.length >= GUESS.people;
    go.createEl('button', { cls: 'lh-main', text: end ? tr('See the result') : tr('Next character') }).onclick = () => { keep(nextTurn(round)); this.draw(); this.main.querySelector('h1').focus({ preventScroll: true }); };
    go.createEl('button', { text: tr('Open the note') }).onclick = () => this.openNote(path);
  }

  /** The picture beside an answer, with its credit. Nothing when the note has none. */
  async answerPhoto(box, path) {
    const photo = box.createDiv({ cls: 'lh-answer-photo' }), credit = await this.photo(photo, path);
    if (credit) photo.createSpan({ cls: 'lh-soft', text: credit }); else photo.remove();
  }

  drawResult(inner, round, all) {
    const sum = sumOf(round), box = inner.createDiv({ cls: 'lh-guess' });
    box.createEl('h2', { text: tr('Your result: {0} of {1}', sum, all) });
    box.createEl('p', { cls: 'lh-soft', text: this.guessBest ? tr('Your best result so far!') : tr('Best result: {0} of {1}', Number(this.app.loadLocalStorage('lore-guess-best')) || 0, all) });
    const list = box.createEl('ol', { cls: 'lh-result' });
    for (const { path, points } of round.done) {
      const li = list.createEl('li');
      li.createEl('button', { cls: 'lh-name', text: this.callPath(path), attr: { 'data-lore': path } }).onclick = () => this.openNote(path);
      const bar = li.createSpan({ cls: 'lh-result-bar', attr: { 'aria-hidden': 'true' } });
      bar.createSpan().style.width = points + '%';
      li.createEl('strong', { text: String(points) });
    }
    const go = box.createDiv({ cls: 'lh-actions' });
    go.createEl('button', { cls: 'lh-main', text: tr('New game') }).onclick = () => { this.guessBest = false; this.plugin.guess = null; this.draw(); this.main.querySelector('h1').focus({ preventScroll: true }); };
    go.createEl('button', { text: tr('Share my result') }).onclick = () => this.plugin.share(['home', round.game, 'guess'].filter(Boolean).join('/'), tr('One fact at a time'), { say: tr('My result in "One fact at a time" is {0} of {1}. Can you beat it?', sum, all) });
  }

  drawWho(inner, game) {
    this.drawHead(inner, game);
    const top = inner.createDiv({ cls: 'lh-top' });
    top.createEl('h1', { text: tr('Who am I?'), attr: { tabindex: '-1' } });
    const { streak, best } = this.score();
    const count = top.createEl('p', { cls: 'lh-streak' });
    count.createEl('strong', { text: tr('In a row: {0}', streak) });
    count.createSpan({ cls: 'lh-soft', text: tr('Best streak: {0}', best) });
    if (!this.who || this.who.game !== game) this.ask(game);
    const who = this.who;
    if (who.failed) {
      inner.createEl('p', { text: tr('The notes could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
      inner.createEl('button', { cls: 'lh-main', text: tr('Try again') }).onclick = () => { this.who = null; this.draw(); };
      return;
    }
    if (who.none) return inner.createEl('p', { text: tr('We do not have enough characters from {0} for this game yet.', game) });
    if (!who.note) return inner.createEl('p', { cls: 'lh-soft', text: tr('Looking for a character…'), attr: { role: 'status' } });

    const clues = inner.createEl('ol', { cls: 'lh-clues', attr: { 'aria-live': 'polite' } });
    const clue = ([label, text]) => { const li = clues.createEl('li'); li.createSpan({ cls: 'lh-soft', text: tr(label) }); li.createSpan({ text }); return li; };
    for (const c of who.clues.slice(0, who.given ? who.clues.length : who.shown)) clue(c);
    if (!who.given && who.shown < who.clues.length) {
      const more = inner.createEl('button', { cls: 'lh-clue-more', text: tr('Another clue') });
      more.onclick = () => { this.move(clue(who.clues[who.shown++]), 'is-fresh'); if (who.shown === who.clues.length) { more.remove(); this.main.querySelector('.lh-options button').focus(); } };
    }

    inner.createEl('h2', { text: tr('Who is it?') });
    const box = inner.createDiv({ cls: 'lh-options' });
    const call = n => localName(n.fm) || n.name;
    for (const one of who.options) {
      const b = box.createEl('button', { text: call(one) });
      if (!who.given) { b.onclick = () => this.answer(one.path); continue; }
      b.disabled = true;
      if (one.path === who.note.path) { b.addClass('is-right'); this.drawIcon(b, 'check'); } else if (one.path === who.given) { b.addClass('is-wrong'); this.drawIcon(b, 'x'); }
    }
    if (who.given) this.drawAnswer(inner.createDiv({ cls: 'lh-box lh-answer' }), who, call(who.note), streak);
    else inner.createEl('p', { cls: 'lh-soft', text: tr('A wrong answer ends the streak. The further you get, the less known the characters are.') });
    if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('Most notes are in English.') });
  }

  answer(path) {
    const { who } = this, { streak, best } = this.score(), right = path === who.note.path;
    who.given = path;
    who.before = streak;
    this.app.saveLocalStorage('lore-who', { streak: right ? streak + 1 : 0, best: right ? Math.max(best, streak + 1) : best });
    this.draw(true);
    const box = this.main.querySelector('.lh-answer');
    this.move(box, 'is-fresh');
    box.querySelector('.lh-main').focus({ preventScroll: true });
    box.scrollIntoView({ block: 'nearest' });
  }

  drawAnswer(box, who, name, streak) {
    const right = who.given === who.note.path, { vault, metadataCache: mc } = this.app;
    const file = who.picture && vault.getResourcePath && mc.getFirstLinkpathDest(who.picture.file, who.note.path);
    if (file) {
      const photo = box.createDiv({ cls: 'lh-answer-photo' });
      photo.createEl('img', { attr: { src: vault.getResourcePath(file), alt: name } });
      photo.createSpan({ cls: 'lh-soft', text: who.picture.credit });
    }
    const text = box.createDiv();
    text.createEl('h2', { text: tr(right ? 'Right! It is {0}.' : 'Not this time. It is {0}.', name), attr: { role: 'status' } });
    text.createEl('p', { text: plainText(who.note.fm.summary) });
    if (right) text.createEl('p', { cls: 'lh-soft', text: tr('Clues you needed: {0}', who.shown) });
    else if (who.before) text.createEl('p', { cls: 'lh-soft', text: tr('Your streak was {0}.', who.before) });
    const go = text.createDiv({ cls: 'lh-actions' });
    go.createEl('button', { cls: 'lh-main', text: tr('Next character') }).onclick = () => { this.who = null; this.draw(); this.main.scrollTop = 0; this.main.querySelector('h1').focus({ preventScroll: true }); };
    go.createEl('button', { text: tr('Open the note') }).onclick = () => this.openNote(who.note.path);
    const run = right ? streak : who.before;
    if (run) go.createEl('button', { text: tr('Share my streak') }).onclick = () => this.plugin.share(['home', who.game, 'who'].filter(Boolean).join('/'), tr('Who am I?'), { say: tr('My streak in "Who am I?" is {0}. Can you beat it?', run) });
  }


  /* ---- the guide: what the parts of this project are for. How a plugin works stands in its own tour ---- */

  /** A chapter of the animated guide, in the reader's language. */
  chapter(at = '') { return (this.app.website ? '../' : ANIMATED) + ({ fr: 'fr.html', ru: 'ru.html' }[lang] || (this.app.website ? 'index.html' : '')) + (at && '#' + at); }

  drawGuide(inner) {
    const { plugin } = this;
    this.homeButton(inner);
    const top = inner.createDiv({ cls: 'lh-top' });
    top.createEl('h1', { text: tr('What is KrosmozLorePoint?'), attr: { tabindex: '-1' } });
    for (const text of ['A place to read, search and check the lore of WAKFU, DOFUS, Waven and the other works of Ankama. Fans make it. It is not an official site.', 'Every person, place, event or thing has its own note. A note is a list of facts, and each fact says where we know it from.', 'The plugins show the same notes in different ways: as a timeline, a map, a calendar and so on.']) top.createEl('p', { text: tr(text) });

    const now = inner.createDiv({ cls: 'lh-box lh-now' });
    now.createEl('h2', { text: tr('Where are we now?') });
    now.createEl('p', { text: tr('Obsidian is the heart of this project, and most of our work goes there. The online pages are something we are trying out beside it.') });
    now.createEl('p', { text: tr('Where we go from here is still open. We are finding our way as we go, so things may change, and your ideas are welcome.') });

    inner.createEl('h2', { text: tr('What would you like to do?') });
    const wishes = inner.createDiv({ cls: 'lh-wishes' });
    for (const [id, wish, what, at] of WISHES) {
      const lore = LORE.find(p => p[0] === id), own = OWN.find(o => o[0] === id), name = lore ? lore[2] : own ? own[2] : 'Search the lore';
      const card = wishes.createDiv({ cls: 'lh-box lh-wish' });
      const head = card.createDiv({ cls: 'lh-wish-head' });
      this.drawIcon(head, lore ? lore[1] : own ? own[1] : 'search');
      const words = head.createDiv();
      words.createEl('h3', { text: tr(wish) });
      words.createSpan({ cls: 'lh-live', text: tr(name) });
      card.createEl('p', { text: tr(what) });
      const go = card.createDiv({ cls: 'lh-wish-do' });
      const button = (text, run, cls = '') => { go.createEl('button', { cls, text: tr(text), attr: { 'aria-label': `${tr(text)}: ${tr(name)}` } }).onclick = run; };
      button('Open', () => lore ? this.start(id, tr(name)) : own ? plugin.goPlay(id) : plugin.search(), 'lh-main');
      if (!lore) continue;
      button('Show me around', () => plugin.tourOf(id));
      if (at) this.web(go, tr('Animated guide'), this.chapter(at)).setAttr('aria-label', `${tr('Animated guide')}: ${tr(name)}`);
    }

    inner.createEl('h2', { text: tr('Good to know') });
    const know = inner.createEl('ul', { cls: 'lh-know-list' });
    for (const [icon, title, text] of KNOW) {
      const li = know.createEl('li');
      this.drawIcon(li, icon);
      const words = li.createDiv();
      words.createEl('strong', { text: tr(title) });
      words.createEl('p', { text: tr(text) });
    }

    const low = inner.createDiv({ cls: 'lh-low' });
    const trust = low.createDiv({ cls: 'lh-box lh-trust' });
    trust.createEl('h2', { text: tr('Can I trust a fact?') });
    trust.createEl('p', { text: tr('Each fact says how sure it is:') });
    const list = trust.createEl('dl');
    for (const [name, text] of TRUST) { list.createEl('dt', { text: tr(name) }); list.createEl('dd', { text: tr(text) }); }
    trust.createEl('p', { text: tr('If nobody knows, the note says "Unknown". We do not guess.') });

    const side = low.createDiv({ cls: 'lh-guide-side' });
    const more = side.createDiv({ cls: 'lh-box' });
    more.createEl('h2', { text: tr('More guides') });
    const p = more.createEl('p');
    this.web(p, tr('Animated guide'), this.chapter());
    p.createSpan({ cls: 'lh-soft', text: tr('Every plugin step by step, with moving examples, in your browser') });
    const q = more.createEl('p');
    q.createEl('button', { cls: 'lh-name', text: tr('Tour of the home page') }).onclick = () => { this.setPlay(''); this.startTour(); };
    q.createSpan({ cls: 'lh-soft', text: tr('The start page in five short steps') });
    const pages = all => all.map(([name, what]) => { const f = this.app.metadataCache.getFirstLinkpathDest(name, ''); return f && [name, tr(what), f.path]; }).filter(Boolean);
    this.links(side, tr('Help out'), pages(HELP));
    side.lastElementChild.querySelector('h2').after(side.lastElementChild.createEl('p', { text: tr('Anyone can help. Found a mistake? Press the three dots beside a fact, and a form opens with the fact already in it.') }));
    if (lang !== 'en') inner.createEl('p', { cls: 'lh-soft lh-foot', text: tr('Most notes are in English.') });
  }

  /* ---- the mini-games ---- */

  drawMini(inner, game) {
    const head = inner.createDiv({ cls: 'lh-who-head' });
    this.homeButton(head);
    this.drawGames(head, game);
    const top = inner.createDiv({ cls: 'lh-top' });
    top.createEl('h1', { text: tr('Mini-games'), attr: { tabindex: '-1' } });
    top.createEl('p', { text: tr('Four small games about the characters. Your best results stay on this device.') });
    if (this.playable()) return this.playCards(inner);
    inner.createEl('p', { text: tr('We do not have enough characters from {0} for this game yet.', game) });
    inner.createEl('button', { cls: 'lh-main', text: tr('All games') }).onclick = () => this.plugin.setGame('');
  }

  homeButton(parent) {
    const back = parent.createEl('button', { cls: 'lh-to-home' });
    this.drawIcon(back, 'arrow-left');
    back.appendText(tr('Back to the home page'));
    back.onclick = () => { this.setPlay(''); this.main.querySelector('h1').focus(); };
  }

  /** The tours of these two pages. On every other page the tour of Home starts. */
  ownTour($) {
    const own = ownOf(this.play), play = this.play;
    if (!own) return null;
    this.play = own;
    this.draw();
    return {
      steps: own === 'guide' ? [
        [null, $('.lh-wish'), tr('Start with what you want'), tr('Each card says what a part of the project is for. "Open" brings you there.')],
        [null, $('.lh-wish:nth-child(2) .lh-wish-do'), tr('See how it works'), tr('"Show me around" opens the plugin and explains it. The animated guide shows more examples in your browser.')],
        [null, $('.lh-know-list'), tr('Help on every page'), tr('These things work everywhere, not only in one plugin.')],
      ] : own === 'start' ? [
        [null, $('.lh-start-tools label'), tr('Five ways to see the order'), tr('Trail and Night sky show the way, Metro is a plain list, and Questions makes a list for you.')],
        [null, $('.lh-start [data-work], .lh-start-hero'), tr('Follow the numbers'), tr('A title opens its note. The small buttons beside it show what else goes with it.')],
        [null, $('.lh-start-tools button'), tr('Show it to a friend'), tr('"Share" gives you a link to this view, a picture of the map, or the whole list as text.')],
      ] : [
        this.playable() && [null, $('.lh-cards'), tr('Pick a game to play'), tr('A card starts the game. The line at its end shows your best result.')],
        [null, $('.lh-games'), tr('Characters from one game?'), tr('Pick WAKFU, DOFUS or Waven here, and only its characters take part.')],
      ],
      back: () => { this.play = play; },
    };
  }

  /* ---- where to start: what to watch and read first, in five views ---- */

  drawStart(inner) {
    const [view, at] = startSpot(this.shared || this.app.loadLocalStorage('lore-start'));
    if (this.startEye) this.startEye.disconnect();
    this.startAt = [view, at];
    const head = inner.createDiv({ cls: 'lh-who-head' });
    this.homeButton(head);
    const tools = head.createDiv({ cls: 'lh-start-tools' });
    const label = tools.createEl('label');
    label.createSpan({ text: tr('Show as') });
    const pick = label.createEl('select', { attr: { 'aria-label': tr('Show as') } });
    for (const [id, name] of START_VIEWS) pick.createEl('option', { text: tr(name), value: id });
    pick.value = view;
    pick.onchange = () => { this.startBack = null; this.app.saveLocalStorage('lore-start', pick.value); this.startGo(startSpot(pick.value), '.lh-start-tools select'); };
    const share = tools.createEl('button');
    this.drawIcon(share, 'share-2');
    share.createSpan({ text: tr('Share') });
    share.onclick = () => this.shareStart();
    const top = inner.createDiv({ cls: 'lh-top' });
    top.createEl('h1', { text: tr('Where to start'), attr: { tabindex: '-1' } });
    top.createEl('p', { text: tr('Begin with Wakfu or with Dofus. Press a title to open its note.') });
    const stage = this.startEl = inner.createDiv({ cls: `lh-start is-${view}` });
    const place = { trail: this.startTrail, sky: this.startSky, metro: this.startMetro, one: this.startOne, ask: this.startAsk }[view].call(this, stage, at);
    stage.querySelectorAll('.is-coming').forEach((el, i) => el.style.setProperty('--i', String(Math.min(i, 20))));
    if (place) { // the drawing follows the width of the page
      let last = stage.clientWidth;
      place();
      this.startEye = new stage.ownerDocument.defaultView.ResizeObserver(() => { if (stage.isConnected && stage.clientWidth && stage.clientWidth !== last) { last = stage.clientWidth; place(); } });
      this.startEye.observe(stage);
    }
    const light = id => { const near = id ? goesWith(id, true).map(l => l[0].id) : []; stage.querySelectorAll('[data-work]').forEach(el => el.toggleClass('is-lit', near.includes(el.dataset.work))); };
    stage.onmouseover = ev => { const el = ev.target.closest('[data-work]'); light(el && el.dataset.work); }; // what belongs to a work lights up
    stage.onmouseleave = () => light('');
  }

  /** Another view, work or answer. The address follows, and `focus` keeps the keyboard where it was. */
  startGo([view, at], focus = '') {
    this.shared = at ? `${view}:${at}` : view;
    this.app.workspace.trigger('lore-play', 'start', true);
    const top = this.main.scrollTop, same = this.startAt[0] === view;
    this.draw(same);
    if (same) this.main.scrollTop = top;
    const el = focus && this.main.querySelector(focus);
    if (el) (el.disabled ? el.parentElement.querySelector('button:not(:disabled)') : el).focus({ preventScroll: true });
  }

  shareStart() {
    const [view, at] = this.startAt, stage = this.startEl, spot = `home/start/${at ? `${view}:${at}` : view}`;
    let say = tr('What to watch and read first in the stories of Wakfu and Dofus.');
    if (view === 'one') {
      const way = Object.keys(STORIES).map(wayOf).find(all => all.some(w => spotIn(w) === at)), i = way.findIndex(w => spotIn(w) === at), one = way[i], next = way.slice(i + 1).find(w => !w.stop);
      say = one.stop ? stopLine(one.stop) : [`${tr(one.title)} (${tr(one.facts)}).`, ...goesWith(one.id, true).map(([w, why]) => `${tr('Goes with')}: ${tr(w.title)}. ${tr(why)}`), next ? tr('Next: {0}', tr(next.title)) + '.' : ''].filter(Boolean).join(' ');
    } else if (view === 'ask') { const list = myList(at); say = tr('My list: {0} works. It begins with {1}.', list.length, tr(list[0].work.title)); }
    this.plugin.share(spot, tr('Where to start'), { say, more: startText(view, at), paint: canvas => {
      const style = stage.ownerDocument.defaultView.getComputedStyle(stage);
      drawStartMap(canvas, view, at, name => style.getPropertyValue((name.startsWith('s-') ? '--' : '--lh-') + name).trim());
    } });
  }

  /* -- small parts of the five views -- */

  /** Words with works in them: "{0}" becomes the title, which leads to its place on this page. */
  startSay(parent, text, ids) {
    tr(text, ...ids.map(() => '\u0001')).split('\u0001').forEach((part, i) => { if (i) this.startLink(parent, ids[i - 1]); parent.appendText(part); });
    return parent;
  }
  startLink(parent, id, cls = 'lh-start-go', short = false) {
    const w = workAt(id), b = parent.createEl('button', { cls: cls === 'lh-start-go' ? cls : `${cls} of-${w.c}`, text: tr(short ? w.short : w.title) });
    b.onclick = () => this.startJump(id);
    return b;
  }
  /** Goes to a work on this page. In "One at a time" it opens there, with a way back. */
  startJump(id) {
    const [view, at] = this.startAt;
    if (view === 'one') { this.startBack = at; return this.startGo(['one', id], '.lh-start-back'); }
    const el = this.startEl.querySelector(`[data-work="${id}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: isCalm(el.ownerDocument) ? 'auto' : 'smooth' });
    (el.querySelector('.lh-name') || el).focus({ preventScroll: true });
    el.classList.remove('is-hit');
    void el.offsetWidth;
    el.classList.add('is-hit');
    window.setTimeout(() => el.classList.remove('is-hit'), 2000);
  }
  startNumber(parent, n, c = '') { return parent.createEl('b', { cls: ['lh-start-n', c && `of-${c}`].filter(Boolean).join(' '), text: String(n || '•') }); }
  /** The title opens the note. */
  startTitle(parent, w) { this.name(parent.createEl('h3'), tr(w.title), w.note); }
  startPills(parent, w, wanted = () => true) {
    const near = goesWith(w.id).filter(l => wanted(l[0]));
    if (!near.length) return;
    const row = parent.createDiv({ cls: 'lh-start-pills' });
    row.createSpan({ text: tr('Goes with') });
    for (const [one] of near) this.startLink(row, one.id, 'lh-start-pill', true);
  }
  startMark(parent, w) { const text = { s1: 'Start here', kerubim: 'Or start here' }[w.id]; if (text) parent.createSpan({ cls: 'lh-start-here', text: tr(text) }); }
  startWork(parent, w, wanted) {
    this.startMark(parent, w);
    this.startTitle(parent, w);
    parent.createSpan({ cls: 'lh-start-facts', text: tr(w.facts) });
    this.startPills(parent, w, wanted);
  }
  startArrow(list) { this.drawIcon(list.createEl('li', { cls: 'lh-start-arrow', attr: { 'aria-hidden': 'true' } }), 'arrow-right'); }
  startBoxes(parent, stories, wanted = () => true) {
    const row = parent.createDiv({ cls: 'lh-start-boxes' });
    for (const c of stories) {
      const all = storyOf(c).filter(wanted);
      if (!all.length) continue;
      const box = row.createDiv({ cls: `lh-start-box is-coming of-${c}` });
      box.createEl('h2', { text: tr(STORIES[c][0]) });
      box.createEl('p', { text: tr(STORIES[c][1]) });
      const list = box.createEl('ol');
      all.forEach((w, i) => {
        this.startWork(list.createEl('li', { attr: { 'data-work': w.id } }), w, wanted);
        if (i === all.length - 1) return;
        if (w.id === 'lance') list.createEl('li', { cls: 'lh-start-or', text: tr('before or after') }); else this.startArrow(list);
      });
    }
  }

  /* -- the trail: one path down the page -- */
  startTrail(stage) {
    const way = stage.createEl('ol', { cls: 'lh-start-way of-wakfu' });
    this.startBoxes(stage, ['dofus', 'lance', 'monster']);
    const svg = way.createSvg('svg', { attr: { 'aria-hidden': 'true' } }), path = svg.createSvg('path'), all = wayOf('wakfu');
    const items = all.map(w => {
      const li = way.createEl('li', { cls: 'is-coming' });
      if (w.stop) {
        this.startNumber(li, '!', 'dofus');
        const box = li.createDiv({ cls: 'lh-start-stop' });
        box.createEl('b', { text: tr(STOPS[w.stop][0]) });
        this.startSay(box.createDiv(), 'First {0}', STOPS[w.stop][2].slice(0, 1));
      } else { this.startNumber(li, w.n); this.startWork(li.createDiv({ attr: { 'data-work': w.id } }), w); }
      return li;
    });
    return () => {
      const w = way.clientWidth, slim = w < 560, wide = w * (slim ? .15 : .2), spots = all.map((_, i) => w / 2 + wide * [-1, 0, 1, 1, 0, -1][i % 6]);
      items.forEach((li, i) => { // the side with more room takes the words
        const right = spots[i] > w / 2;
        li.toggleClass('is-right', right);
        Object.assign(li.style, { left: right ? '' : `${spots[i] - 21}px`, right: right ? `${w - spots[i] - 21}px` : '', maxWidth: `${Math.min((right ? spots[i] : w - spots[i]) + 21, 420)}px` });
      });
      let y = 0, d = '', tips = '';
      const tall = items.map(li => li.offsetHeight);
      items.forEach((li, i) => { // each step is as high as its words need
        const from = y;
        y += i ? Math.max(slim ? 96 : 84, tall[i - 1] / 2 + tall[i] / 2 + 34) : tall[0] / 2 + 6;
        li.style.top = `${y}px`;
        if (!i) { d = `M${spots[0]} ${y}`; return; }
        const a = spots[i - 1], b = spots[i], way = Math.sign(b - a), m = y - tall[i] / 2 - 12 > from + 40 ? y - Math.max(tall[i] / 2 + 12, 46) : y - 46, r = 7;
        d += way ? `V${m - r}Q${a} ${m} ${a + way * r} ${m}H${b - way * r}Q${b} ${m} ${b} ${m + r}V${y - 36}M${b} ${y}` : `V${y - 36}M${b} ${y}`;
        tips += `M${b - 7} ${y - 35}h14l-7 9z`;
      });
      const high = y + tall[tall.length - 1] / 2 + 10;
      way.style.height = `${high}px`;
      svg.setAttribute('width', w);
      svg.setAttribute('height', high);
      path.setAttribute('d', d);
      const tip = svg.querySelector('.is-tip') || svg.createSvg('path', { cls: 'is-tip' });
      tip.setAttribute('d', tips);
    };
  }

  /* -- the night sky: each story is a constellation -- */
  startSky(stage) {
    const night = stage.createSvg('svg', { cls: 'lh-start-night', attr: { 'aria-hidden': 'true' } }), page = stage.createDiv({ cls: 'lh-start-page' }), maps = [];
    const story = (parent, c) => {
      const box = parent.createEl('section', { cls: `of-${c}` });
      box.createEl('h2', { text: tr(STORIES[c][0]) });
      box.createEl('p', { cls: 'lh-start-facts', text: tr(STORIES[c][1]) });
      const list = box.createEl('ol', { cls: 'lh-start-stars' }), svg = list.createSvg('svg', { attr: { 'aria-hidden': 'true' } }), all = wayOf(c);
      const items = all.map(w => {
        const li = list.createEl('li', { cls: 'is-coming' + (w.big ? ' is-big' : '') });
        if (w.stop) { this.startNumber(li, '!', 'dofus'); this.startSay(li.createDiv({ cls: 'lh-start-facts' }), 'First {0}', STOPS[w.stop][2].slice(0, 1)); } else { this.startNumber(li, w.n); this.startWork(li.createDiv({ attr: { 'data-work': w.id } }), w); }
        return li;
      });
      maps.push({ c, list, svg, all, items });
    };
    story(page, 'wakfu');
    const row = page.createDiv({ cls: 'lh-start-skies' });
    for (const c of ['dofus', 'lance', 'monster']) story(row, c);
    return () => {
      for (const { c, list, svg, all, items } of maps) {
        const w = list.clientWidth, many = c === 'wakfu' ? clamp(Math.floor(w / 150), 2, 7) : all.length, wide = Math.min(w / many, c === 'wakfu' ? 999 : 190), rows = Math.ceil(all.length / many);
        const room = Math.min(wide - (rows > 1 ? 32 : 8), 160);
        items.forEach(li => { li.style.width = `${room}px`; });
        const tops = [];
        let y = 34;
        for (let r = 0; r < rows; r++) { tops.push(y); y += Math.max(...items.slice(r * many, (r + 1) * many).map(li => li.offsetHeight)) + 26; }
        const spots = all.map((_, i) => { const r = Math.floor(i / many), q = r % 2 ? many - 1 - i % many : i % many; return [wide * (q + .5), tops[r]]; });
        items.forEach((li, i) => { li.style.left = `${spots[i][0]}px`; li.style.top = `${spots[i][1] - (all[i].big ? 23 : 17)}px`; });
        list.style.height = `${y - 20}px`;
        svg.setAttribute('width', w);
        svg.setAttribute('height', y - 20);
        svg.replaceChildren();
        spots.slice(1).forEach((b, i) => {
          const a = spots[i], free = all[i].id === 'lance';
          if (Math.abs(b[0] - a[0]) < 1) { // down to the next row, around the words
            const g = a[0] > w / 2 ? 1 : -1, o = a[0] + g * (wide / 2 - 3), r = 7;
            svg.createSvg('path', { attr: { d: `M${a[0] + g * 29} ${a[1]}H${o - g * r}Q${o} ${a[1]} ${o} ${a[1] + r}V${b[1] - r}Q${o} ${b[1]} ${o - g * r} ${b[1]}H${b[0] + g * 31}m${g * 8} -6l${-g * 8} 6l${g * 8} 6` } });
            return;
          }
          const g = Math.sign(b[0] - a[0]), x = b[0] - g * 31;
          svg.createSvg('path', { attr: { d: `M${a[0] + g * 29} ${a[1]}H${x}`, ...(free && { 'stroke-dasharray': '1 7' }) } });
          if (!free) svg.createSvg('path', { attr: { d: `M${x - g * 8} ${a[1] - 6}L${x} ${a[1]}L${x - g * 8} ${a[1] + 6}` } });
        });
      }
      const w = stage.clientWidth, h = stage.offsetHeight;
      night.replaceChildren();
      night.setAttribute('width', w);
      night.setAttribute('height', h);
      const groups = [0, 1, 2, 3].map(i => night.createSvg('g', i ? { cls: ['is-star', `is-star-${i}`] } : {}));
      for (const [tag, attr, group] of nightSky(w, h)) groups[group].createSvg(tag, { attr });
    };
  }

  /* -- the metro: a line for each story, like a timetable -- */
  startMetro(stage) {
    const cols = stage.createDiv({ cls: 'lh-start-cols' });
    for (const stories of [['wakfu'], ['dofus', 'lance', 'monster']]) {
      const col = cols.createDiv();
      for (const c of stories) {
        const line = col.createEl('section', { cls: `lh-start-line of-${c}` });
        const head = line.createDiv({ cls: 'lh-start-line-head' });
        head.createSpan({ cls: 'lh-start-badge', text: STORIES[c][2], attr: { 'aria-hidden': 'true' } });
        const words = head.createDiv();
        words.createEl('h2', { text: tr(STORIES[c][0]) });
        words.createEl('p', { text: tr(STORIES[c][1]) });
        const list = line.createEl('ol');
        for (const w of wayOf(c)) {
          if (w.stop) {
            const box = list.createEl('li', { cls: 'is-coming is-change', attr: { 'data-n': '⇄' } }).createDiv();
            box.createEl('b', { text: tr(STOPS[w.stop][3]) });
            this.startSay(box.createDiv(), STOPS[w.stop][1], STOPS[w.stop][2]);
            continue;
          }
          const li = list.createEl('li', { cls: 'is-coming' + (w.big ? ' is-big' : '') + (w.id === 'lance' ? ' is-free' : ''), attr: { 'data-n': w.n || '•' } }), box = li.createDiv({ attr: { 'data-work': w.id } }), row = box.createDiv({ cls: 'lh-start-row' });
          this.startTitle(row, w);
          this.startMark(row, w);
          row.createSpan({ cls: 'lh-start-facts', text: tr(w.facts) });
          this.startPills(box, w);
        }
      }
    }
  }

  /* -- one at a time: a big card, back and next -- */
  startOne(stage, at) {
    const story = Object.keys(STORIES).find(c => wayOf(c).some(w => spotIn(w) === at)), all = wayOf(story), i = all.findIndex(w => spotIn(w) === at), one = all[i], next = all[i + 1];
    const page = stage.createDiv({ cls: `lh-start-one of-${story}` }), pick = page.createDiv({ cls: 'lh-start-pick' });
    for (const c in STORIES) {
      const b = pick.createEl('button', { cls: `of-${c}`, text: tr(STORIES[c][0]), attr: { 'aria-pressed': String(c === story), 'data-story': c } });
      b.onclick = () => { this.startBack = null; this.startGo(['one', (this.startKept || {})[c] || spotIn(wayOf(c)[0])], `[data-story="${c}"]`); };
    }
    this.startKept = { ...this.startKept, [story]: at }; // each story stays where it was left
    const card = page.createDiv({ cls: 'lh-start-hero' + (one.stop ? ' is-stop' : ''), attr: { 'aria-live': 'polite' } });
    card.style.setProperty('--way', String(this.startWay || 1));
    if (one.stop) {
      card.createEl('h2', { text: tr(STOPS[one.stop][0]) });
      this.startSay(card.createEl('p'), STOPS[one.stop][1], STOPS[one.stop][2]);
    } else {
      if (one.n) this.startNumber(card, one.n);
      card.createEl('h2', { text: tr(one.title) });
      card.createSpan({ cls: 'lh-start-facts', text: tr(one.facts) });
      const near = goesWith(one.id, true);
      if (near.length) {
        const why = card.createDiv({ cls: 'lh-start-why' });
        why.createEl('b', { text: tr('Goes with') });
        for (const [w, text] of near) { const row = why.createDiv(); this.startLink(row, w.id, 'lh-start-pill', true); row.createSpan({ text: tr(text) }); }
      }
      const file = this.app.metadataCache.getFirstLinkpathDest(one.note, '');
      if (file) card.createEl('button', { cls: 'lh-start-note', text: tr('Open the note'), attr: { 'data-lore': file.path } }).onclick = () => this.openNote(file.path);
    }
    if (all.length > 1) {
      const dots = page.createDiv({ cls: 'lh-start-dots', attr: { role: 'img', 'aria-label': tr('{0} of {1}', i + 1, all.length) } });
      all.forEach((_, n) => dots.createEl('i', { cls: n < i ? 'is-done' : n === i ? 'is-now' : '' }));
      const nav = page.createDiv({ cls: 'lh-start-nav' });
      for (const [text, by] of [['Back', -1], ['Next', 1]]) {
        const b = nav.createEl('button', { text: tr(text), attr: { 'data-by': by } });
        b.disabled = !all[i + by];
        b.onclick = () => { this.startWay = by; this.startBack = null; this.startGo(['one', spotIn(all[i + by])], `[data-by="${by}"]`); };
      }
    }
    page.createEl('p', { cls: 'lh-start-next', text: next ? tr('Next: {0}', next.stop ? tr('a hint about Dofus') : tr(next.title)) : all.length > 1 ? tr('This is the end of this story.') : tr(STORIES[story][1]) });
    if (this.startBack && this.startBack !== at) {
      const from = this.startBack, was = workAt(from);
      page.createEl('button', { cls: 'lh-start-back', text: tr('Return to: {0}', was ? tr(was.title) : tr('a hint about Dofus')) }).onclick = () => { this.startBack = null; this.startWay = -1; this.startGo(['one', from], '[data-by="1"], .lh-start-pick [aria-pressed="true"]'); };
    }
  }

  /* -- two questions, and an own list -- */
  startAsk(stage, at) {
    const [first, kind] = at.split('.'), page = stage.createDiv({ cls: 'lh-start-ask' });
    const ask = (title, now, make, ways) => {
      const set = page.createEl('fieldset');
      set.createEl('legend', { text: tr(title) });
      const row = set.createDiv({ cls: 'lh-start-answers' });
      for (const [id, name, text] of ways) {
        const b = row.createEl('button', { attr: { 'aria-pressed': String(id === now), 'data-answer': id } });
        b.createEl('b', { text: tr(name) });
        b.createSpan({ text: tr(text) });
        b.onclick = () => this.startGo(['ask', make(id)], `[data-answer="${id}"]`);
      }
    };
    ask('Where do you want to begin?', first, id => `${id}.${kind}`, [['w', 'Wakfu', 'Yugo and his friends'], ['d', 'Dofus', 'Kerubim and his shop of treasures']]);
    ask('What do you like?', kind, id => `${first}.${id}`, [['all', 'Watching and reading', 'Series, films, comics and manga'], ['see', 'Only watching', 'No comics, no manga']]);
    const wanted = w => kind === 'all' || w.kind === 'w', mine = myList(at), box = page.createDiv({ cls: 'lh-start-mine' });
    box.createEl('h2', { text: tr('Your list: {0} works', mine.length) });
    const list = box.createEl('ol');
    mine.forEach(({ work, why }, i) => {
      if (i) this.startArrow(list);
      const li = list.createEl('li', { cls: `is-coming of-${work.c}`, attr: { 'data-work': work.id } });
      this.startNumber(li, i + 1);
      const words = li.createDiv();
      this.startTitle(words, work);
      words.createSpan({ cls: 'lh-start-facts', text: tr(work.facts) });
      if (why) words.createSpan({ cls: 'lh-start-because', text: tr(why) });
      this.startPills(words, work, wanted);
    });
    stage.createEl('h2', { cls: 'lh-start-side', text: tr('On the side, whenever you like') });
    this.startBoxes(stage, ['lance', 'monster'], wanted);
  }

  drawSubjects(inner) {
    inner.createEl('h2', { text: tr('Look something up') });
    const tiles = inner.createDiv({ cls: 'lh-tiles' });
    for (const [type, name, icon] of SUBJECTS) {
      if (!this.data.count[type]) continue;
      const b = tiles.createEl('button', { cls: 'lh-tile' });
      this.drawIcon(b, icon);
      b.createSpan({ text: tr(name) });
      b.createSpan({ cls: 'lh-count', text: String(this.data.count[type]) });
      b.onclick = () => { this.subject = type; this.draw(); this.main.querySelector('h2').focus(); };
    }
  }

  drawGames(inner, game) {
    const box = inner.createDiv({ cls: 'lh-games lore-joined', attr: { role: 'group', 'aria-label': tr('Which game') } });
    for (const one of ['', ...GAMES]) {
      const b = box.createEl('button', { attr: { 'aria-pressed': String(one === game) } });
      if (one) this.drawMark(b, one);
      b.createSpan({ text: one || tr('All games') });
      b.onclick = () => { this.gameAsked = Date.now(); this.plugin.setGame(one); const now = this.main.querySelector('.lh-games [aria-pressed="true"]'); if (now) now.focus(); };
      if (one === game && Date.now() - (this.gameAsked || 0) < 3000) { this.gameAsked = 0; window.setTimeout(() => { if (b.isConnected) b.focus({ preventScroll: true }); }); } // the page was drawn again after the choice: the keyboard stays on it
    }
  }

  drawMark(parent, game) {
    const svg = parent.createSvg('svg', { cls: 'lh-game-mark', attr: { viewBox: '-10 -10 20 20', 'aria-hidden': 'true' } });
    svg.createSvg('path', { attr: { d: WORLDS[game].mark } });
  }

  /** The page of one game. Everything on it is about that game only. */
  drawWorld(inner, game) {
    const { what, start } = WORLDS[game];
    const top = inner.createDiv({ cls: 'lh-top lh-world' });
    this.drawMark(top, game);
    const text = top.createDiv();
    text.createEl('h1', { text: game });
    const send = top.createEl('button', { cls: 'lh-send' });
    this.drawIcon(send, 'share-2');
    send.appendText(tr('Share'));
    send.onclick = () => this.plugin.share('home/' + game, game);
    text.createEl('p', { text: tr(what) });
    text.createEl('p', { cls: 'lh-soft', text: tr('Only notes that belong to {0} are shown now, in all our plugins. The very beginning of the world belongs to every game.', game) });
    if (this.data.notes.length < 200) text.createEl('p', { cls: 'lh-thin', text: tr('We are only at the start here: {0} notes so far. Most of what we read in the games comes from WAKFU.', this.data.notes.length) });

    this.drawMarks(inner.createDiv({ cls: 'lh-box lh-marks' }));
    inner.createEl('h2', { text: tr('Good to start with') });
    const first = inner.createDiv({ cls: 'lh-first' });
    for (const name of start) {
      const file = this.app.metadataCache.getFirstLinkpathDest(name, '');
      if (!file) continue;
      const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter || {};
      const b = first.createEl('button', { cls: 'lh-row', attr: { 'data-lore': file.path } });
      b.createSpan({ cls: 'lh-row-name', text: localName(fm) || baseName(file.path) });
      b.createSpan({ cls: 'lh-soft', text: plainText(fm.summary) });
      b.onclick = () => this.openNote(file.path);
    }
    this.drawFaces(inner.createDiv({ cls: 'lh-faces' }), game);
    this.drawReading(inner);
    this.drawPlugins(inner);
    this.drawPlay(inner);
    this.drawAsk(inner);
    this.drawChanges(inner);
    this.drawSubjects(inner);
    this.drawChance(inner.createDiv({ cls: 'lh-box lh-chance' }));
    this.drawFoot(inner);
  }

  /** The best known people of the game who have a picture, each with its credit. */
  async drawFaces(box) {
    const { vault, metadataCache: mc } = this.app;
    if (!vault.getResourcePath) return box.remove();
    const links = mc.resolvedLinks || {}, known = {};
    for (const from in links) for (const to in links[from]) known[to] = (known[to] || 0) + 1;
    const people = this.data.notes.filter(n => n.type === 'character' && ((mc.getFileCache(vault.getFileByPath(n.path)) || {}).embeds || []).length).sort((a, b) => (known[b.path] || 0) - (known[a.path] || 0));
    const faces = [];
    for (const note of people) {
      const picture = pictureOf(await vault.cachedRead(vault.getFileByPath(note.path)), chosenGame(this.app));
      if (picture) faces.push([note, picture]);
      if (faces.length === 12) break;
      if (!box.isConnected) return; // the reader has gone on
    }
    if (faces.length < 3) return box.remove();
    box.createEl('h2', { text: tr('Faces') });
    const row = box.createDiv({ cls: 'lh-face-row' });
    for (const [note, picture] of faces) {
      const b = row.createEl('button', { cls: 'lh-face', attr: { 'data-lore': note.path } });
      const file = mc.getFirstLinkpathDest(picture.file, note.path);
      if (file) b.createEl('img', { attr: { src: vault.getResourcePath(file), alt: '', loading: 'lazy' } });
      b.createEl('strong', { text: localName(note.fm) || note.name });
      b.createSpan({ cls: 'lh-soft', text: picture.credit });
      b.onclick = () => this.openNote(note.path);
    }
    box.createEl('p', { cls: 'lh-soft', text: tr('Pictures from the game clients, © Ankama. They are not under the license of this vault. Each note says where its picture comes from.') });
  }

  /** What this reader has marked. The list is only on this computer. */
  drawMarks(box) {
    box.createEl('h2', { text: tr('Your bookmarks') });
    box.toggleClass('is-none', !this.plugin.marks.length);
    if (!this.plugin.marks.length) {
      box.createEl('p', { text: tr('No bookmarks yet.') });
      return box.createEl('p', { cls: 'lh-soft', text: tr('Press Bookmark on a card, or right-click a note. Only you can see your bookmarks.') });
    }
    this.parts(box, this.plugin.marks, 5, (el, mark) => { // five, so that the rest of the page stays near
      const note = this.plugin.known().find(n => n.path === mark.path); // all notes: a bookmark of another game is not gone
      const p = el.createEl('div', { cls: 'lh-mark' });
      const text = p.createDiv();
      if (note) text.createEl('button', { cls: 'lh-name', text: this.call(note.name), attr: { 'data-lore': note.path } }).onclick = () => this.openNote(note.path);
      else text.createEl('strong', { text: mark.name.replace(/ \(quest\)$/, '') });
      text.createSpan({ cls: 'lh-soft', text: note ? plainText(note.fm.summary) : tr('This note is gone or has a new name.') });
      const off = p.createEl('button', { cls: 'lh-off', attr: { 'aria-label': `${tr('Remove the bookmark')}: ${mark.name}` } });
      this.drawIcon(off, 'x');
      off.onclick = () => { this.plugin.toggleMark(mark.path); const next = this.main.querySelector('.lh-off') || this.main.querySelector('.lh-marks h2'); if (next) { next.tabIndex = 0; next.focus(); } };
    });
  }

  links(parent, title, all) {
    const box = parent.createDiv({ cls: 'lh-box' });
    box.createEl('h2', { text: title });
    for (const [name, what, path] of all) {
      const p = box.createEl('p');
      p.createEl('button', { cls: 'lh-name', text: name, attr: { 'data-lore': path } }).onclick = () => this.openNote(path);
      if (what) p.createSpan({ cls: 'lh-soft', text: what });
    }
  }

  drawChance(box) {
    const all = this.data.notes.filter(n => CHANCE.includes(n.type) && asText(n.fm.summary));
    if (!all.length) return box.remove();
    const note = all.find(n => n.path === this.chance) || all[Math.floor(Math.random() * all.length)];
    this.chance = note.path;
    box.empty();
    box.createEl('h2', { text: tr('By chance') });
    const p = box.createEl('p');
    p.createEl('strong', { text: localName(note.fm) || note.name });
    p.createSpan({ cls: 'lh-soft', text: plainText(note.fm.summary) });
    const go = box.createDiv({ cls: 'lh-actions' });
    go.createEl('button', { cls: 'lh-main', text: tr('Open the note') }).onclick = () => this.openNote(note.path);
    this.seeIn(box, note.path, note.path, tr('Home'));
    const next = go.createEl('button', { cls: 'lh-next', text: tr('Another one') });
    next.onclick = () => { this.chance = null; this.drawChance(box); this.move(box.querySelector('p'), 'is-later'); box.querySelector('.lh-next').focus(); };
  }

  /** A list of notes: what the search found, or all notes of one subject. */
  results(inner, title, notes, text = '') {
    const back = inner.createEl('button', { cls: 'lh-to-home' });
    this.drawIcon(back, 'arrow-left');
    back.appendText(tr('Back to the home page'));
    back.onclick = () => { this.subject = ''; this.query = this.field.value = ''; this.draw(); this.field.focus(); };
    inner.createEl('h2', { text: title, attr: { tabindex: '-1' } });
    if (text) inner.createEl('p', { cls: 'lh-soft', text });
    const game = chosenGame(this.app);
    if (!notes.length) inner.createEl('p', { cls: 'lh-soft', text: game ? tr('Nothing found in {0}.', game) : tr('Nothing found.') });
    if (!notes.length && game) inner.createEl('button', { cls: 'lh-main', text: tr('All games') }).onclick = () => this.plugin.setGame('');
    this.parts(inner.createDiv({ cls: 'lh-results' }), notes, 60, (el, n) => {
      const b = el.createEl('button', { cls: 'lh-row' });
      b.createSpan({ cls: 'lh-row-name', text: localName(n.fm) || n.name.replace(/ \(quest\)$/, '') });
      b.createSpan({ cls: 'lh-soft', text: plainText(n.fm.summary) });
      b.onclick = () => this.openNote(n.path);
    });
  }

  start(id, name) {
    const { commands } = this.app;
    if (!commands || !commands.executeCommandById(id + ':open')) new Notice(tr('{0} is switched off. Switch it on in Settings > Community plugins.', name));
  }

  tourSteps($) {
    const own = !this.query && !this.subject && this.ownTour($);
    if (own) return own;
    const home = [this.subject, this.query, this.play];
    this.play = this.subject = this.query = this.field.value = '';
    this.draw();
    return {
      steps: [
        [null, $('.lh-cards'), tr('Six ways into the story'), tr('Each card opens one of our plugins. The same buttons are on the left side, always in this order.')],
        [null, () => this.field, tr('You know the name?'), tr('Type it here. French and Russian names work too.')],
        [null, $('.lh-ask'), tr('Not a name, but a question?'), tr('Here you search the words of every fact. Each one says how sure it is and opens in its note.')],
        [null, $('.lh-games'), tr('Only one game?'), tr('Pick WAKFU, DOFUS or Waven here. Every plugin then shows only that game. "All games" brings everything back.')],
        [null, $('.lh-tiles'), tr('Just looking around?'), tr('Pick a subject to see all its notes.')],
      ],
      back: () => { [this.subject, this.query, this.play] = home; this.field.value = this.query; },
    };
  }
}

class HomeSettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }

  display() {
    this.containerEl.empty();
    const row = (key, name, text) => new Setting(this.containerEl).setName(tr(name)).setDesc(tr(text))
      .addToggle(t => t.setValue(this.plugin.settings[key]).onChange(on => this.plugin.change(key, on)));
    row('open', 'Open Home at the start and after the last tab', 'The start page of this vault, with links to everything.');
    row('side', 'Facts beside a note', 'A card with the main facts, and every note that speaks of this one.');
    row('tree', 'Groups and icons in the file list', 'Puts the folders on the left in clear groups. No file is moved. The folders with our scripts and our website are left out.');
    row('tidy', 'Keep the buttons on the left short', 'Shows the lore plugins and the command palette. Buttons of other plugins you add stay too.');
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
/** The card beside a note. It belongs to Lore Home and is drawn next to the text, so it never touches the note itself. */
class NoteSide {
  constructor(plugin) { this.plugin = plugin; this.app = plugin.app; }

  /** Every open note gets its card, every other page loses it. */
  dress(on = true) {
    const { workspace } = this.app;
    for (const leaf of workspace.getLeavesOfType(NOTE)) {
      const { view } = leaf, el = view && view.contentEl;
      if (!el) continue;
      const file = view.file, inMain = !leaf.getRoot || !workspace.rootSplit || leaf.getRoot() !== workspace.leftSplit && leaf.getRoot() !== workspace.rightSplit;
      const note = on && inMain && file && this.plugin.known().find(n => n.path === this.plugin.englishOf(file.path));
      const old = el.querySelector(':scope > .lore-side');
      el.toggleClass('lore-noted', !!note);
      if (!note) { if (old) old.remove(); el.removeClass('lore-slim', 'lore-shut', 'lore-props'); continue; }
      const mark = JSON.stringify([note.path, file.path, note.fm, lang, chosenGame(this.app), note.used, this.plugin.guard.watched, !!this.plugin.facts_, this.plugin.lifeOf(note.path)]);
      if (!old || old.dataset.mark !== mark) {
        if (old) old.remove();
        if (!old || old.dataset.path !== note.path) el.removeClass('lore-props');
        this.draw(el, note, mark, file.path);
      }
      this.size(el);
    }
    this.plugin.nameTour();
  }

  /** Beside the text when there is room, else one line above it that opens. */
  size(el) {
    const slim = el.clientWidth < 780, was = el.classList.contains('lore-slim');
    el.toggleClass('lore-slim', slim);
    const box = el.querySelector(':scope > .lore-side');
    if (box && (slim !== was || !box.dataset.sized)) { box.dataset.sized = '1'; this.fold(el, box, slim ? false : this.plugin.settings.side); }
  }

  fold(el, box, open) {
    el.toggleClass('lore-shut', !open);
    const b = box.querySelector('.lore-side-fold');
    b.setAttr('aria-expanded', String(open));
    b.setAttr('aria-label', tr(open ? 'Hide the facts' : 'Show the facts'));
    b.empty();
    setIcon(b.createSpan(), open ? 'panel-right-close' : 'info');
    if (!open) b.createSpan({ cls: 'lore-side-word', text: tr('Facts') });
  }

  draw(el, note, mark, open = note.path) {
    const { plugin } = this, { fm } = note;
    const box = el.createEl('aside', { cls: 'lore-side', attr: { 'aria-label': tr('Facts'), 'data-mark': mark, 'data-path': note.path } });
    const fold = box.createEl('button', { cls: 'lore-side-fold' });
    fold.onclick = () => {
      const open = el.classList.contains('lore-shut');
      this.fold(el, box, open);
      if (!el.classList.contains('lore-slim')) { plugin.change('side', open); this.dress(); }
    };
    const body = box.createDiv({ cls: 'lore-side-body' });
    const [, kind, icon] = KIND.find(k => k[0] === note.type) || ['', '', 'file-text'];
    const photo = body.createDiv({ cls: 'lore-side-photo' });
    body.createEl('h2', { text: localName(fm) || note.names[0] });
    const line = body.createEl('p', { cls: 'lore-side-kind' });
    setIcon(line.createSpan(), icon);
    line.appendText(tr(kind));
    for (const m of listOf(fm.mark).map(asText)) body.createEl('p', { cls: 'lore-side-mark', text: tr(m === 'not canon' ? 'Not canon' : m === 'alternative story' ? 'Alternative story' : 'Removed from the game') });
    const table = body.createEl('dl');
    for (const [name, text] of factsOf(note.name, fm)) {
      table.createEl('dt', { text: tr(name) });
      const dd = table.createEl('dd'), stage = name === 'State' && note.type === 'character' ? plugin.guard.last(note.path) : 0;
      if (stage) dd.dataset.stage = stage; // dead or alive
      this.rich(dd, text, note.path);
    }
    plugin.drawRow({ el: body, path: note.path, key: note.path, label: localName(fm) || note.names[0], view: NOTE });
    const events = note.type === 'character' ? plugin.lifeOf(note.path) : 0;
    if (events) {
      const b = body.createEl('button', { cls: 'lore-side-life' });
      setIcon(b.createSpan(), 'play');
      b.createSpan({ text: tr('Play this life ({0} events)', events) });
      b.onclick = () => plugin.jump('lore-timeline', 'play:' + note.path, { view: NOTE, key: note.path, label: localName(fm) || note.names[0] });
    }
    const splits = plugin.splitsOf(note.path);
    if (splits.length) {
      const part = body.createDiv({ cls: 'lore-side-said lore-side-splits' });
      part.createEl('h3', { text: tr('Sources disagree: {0}', splits.length) });
      for (const one of splits) {
        const row = part.createEl('details');
        row.createEl('summary', { text: localName(one.fm) || one.name });
        row.addEventListener('toggle', () => { if (row.open && !row.querySelector('.lore-split')) plugin.drawSplit(row, one); });
      }
    }
    this.speakers(body.createDiv({ cls: 'lore-side-said' }), note);
    const all = body.createEl('button', { cls: 'lore-side-props', text: tr('Show the properties of the note') });
    all.onclick = () => { const on = !el.classList.contains('lore-props'); el.toggleClass('lore-props', on); all.setText(tr(on ? 'Hide the properties of the note' : 'Show the properties of the note')); };
    if (!this.app.website) this.tongue(body, note, open); // the website says it above the text
    this.photo(photo, note);
  }

  /** The same note in another language, the way back to the English, or the way to help. */
  tongue(body, note, open) {
    const all = this.plugin.tongues().get(note.path) || {}, go = path => () => this.app.workspace.openLinkText(path, '', false);
    const button = (icon, text, run) => { const b = body.createEl('button', { cls: 'lore-side-tongue' }); setIcon(b.createSpan(), icon); b.createSpan({ text }); b.onclick = run; };
    if (open !== note.path) return button('languages', tr('English original'), go(note.path));
    for (const code of Object.keys(all).sort((a, b) => (b === lang) - (a === lang))) button('languages', tr('Read this note: {0}', LANGS[code] || code.toUpperCase()), () => this.app.workspace.openLinkText(all[code], '', false, { state: { mode: 'preview' } })); // the reading view hides the lines for the builder
    if (lang === 'en' || all[lang]) return;
    body.createEl('p', { cls: 'lore-side-soft', text: tr('This note is not in your language yet.') });
    button('message-square-plus', tr('Help to translate'), () => this.plugin.jump('lore-report', 'whole/' + note.path));
  }

  /** The tour of a note: the same light and bubble as on the home page, over the card. */
  startTour(view) {
    const el = view.contentEl, box = el.querySelector(':scope > .lore-side');
    if (!box || el.querySelector(':scope > .lore-side-tour')) return;
    const shut = el.classList.contains('lore-shut');
    if (shut) this.fold(el, box, true);
    const over = el.createDiv({ cls: 'lore-home lore-side-tour' });
    const guide = Object.create(LoreView.prototype);
    const find = sel => () => box.querySelector(sel);
    Object.assign(guide, {
      app: this.app, contentEl: el, main: box, bar: {}, tourEl: over.createDiv({ cls: 'lh-tour' }),
      tour: { at: 0, steps: [
        [null, find('dl'), tr('This note in short'), tr('The main facts, as far as we know them. The buttons show the same thing in the other plugins.')],
        [null, find('.lore-side-said'), tr('Who speaks of it'), tr('Every note that names this one, with its own words. Rest the pointer on a name to see who or what it is.')],
        [null, find('.lore-side-fold'), tr('Too much on the page?'), tr('This button folds the card away. It stays folded for every note until you open it again.')],
      ] },
      endTour: () => { over.remove(); this.touring = null; this.app.workspace.trigger('lore-tour'); box.inert = false; box.scrollTop = 0; if (shut) this.fold(el, box, false); this.plugin.tourBtn.focus(); },
    });
    this.touring = { el, over, stop: guide.endTour };
    box.inert = true;
    over.onkeydown = ev => { if (ev.key === 'Escape') guide.endTour(); };
    guide.showStep();
  }

  /** The picture that stands in the note, always with the credit that stands under it there. */
  async photo(box, note) {
    const found = pictureOf(await this.plugin.textOf(note.path), chosenGame(this.app));
    const file = found && this.app.metadataCache.getFirstLinkpathDest(found.file, note.path);
    if (!file || !this.app.vault.getResourcePath) return box.remove();
    box.createEl('img', { attr: { src: this.app.vault.getResourcePath(file), alt: note.names[0] } });
    box.createDiv({ cls: 'lore-side-soft', text: found.credit });
    this.plugin.flight.land(box.closest('.lore-noted') || box);
  }

  rich(el, text, from) {
    for (const t of tokens(text)) {
      const file = t.t === 'note' && this.app.metadataCache.getFirstLinkpathDest(t.to, from);
      if (!file) { el.appendText(t.text); continue; }
      const fm = (this.app.metadataCache.getFileCache(file) || {}).frontmatter || {};
      this.name(el, t.text === t.to ? localName(fm) || t.text : t.text, file.path);
    }
  }

  name(el, text, path) {
    const b = el.createEl('button', { cls: 'lore-side-name', text, attr: { 'data-lore': path } });
    b.onclick = ev => this.app.workspace.openLinkText(path, '', ev.ctrlKey || ev.metaKey ? 'tab' : false);
    return b;
  }

  /** The number of a fact, which leads to its row in the note. */
  number(el, path, fact) {
    const b = el.createEl('button', { cls: 'lore-side-fact', text: '#' + fact.n, attr: { 'aria-label': `${tr('Show this fact in its note')}: ${fact.n}` } });
    b.onclick = () => this.plugin.showFact(path, fact.n);
    return b;
  }

  /** "Mentioned in": each note that links here, with its own words about this one. They are read when a group is opened. */
  speakers(box, note) {
    const { plugin } = this, links = this.app.metadataCache.resolvedLinks;
    const groups = speakersOf(note.path, plugin.known(), links);
    const count = groups.reduce((n, g) => n + g.notes.length, 0);
    box.createEl('h3', { text: tr('Mentioned in: {0}', count) });
    if (!count) return box.createEl('p', { cls: 'lore-side-soft', text: tr('No other note speaks of this yet.') });
    const find = (link, from) => { const f = this.app.metadataCache.getFirstLinkpathDest(link, from); return f ? f.path : ''; };
    groups.forEach(({ type, notes }, i) => {
      const [, kind, icon] = KIND.find(k => k[0] === type) || ['', 'Other notes', 'file-text'];
      const part = box.createEl('details');
      const head = part.createEl('summary');
      setIcon(head.createSpan({ cls: 'lore-side-icon' }), icon);
      head.appendText(`${tr(kind)} `);
      head.createSpan({ cls: 'lore-side-soft', text: String(notes.length) });
      const list = part.createEl('ul');
      let at = 0;
      const more = async () => {
        const some = notes.slice(at, at + 6), first = at;
        at += 6;
        const texts = await Promise.all(some.map(n => plugin.textOf(n.path)));
        const old = part.querySelector('.lore-side-more');
        if (old) old.remove();
        some.forEach((n, k) => {
          const li = list.createEl('li');
          this.name(li, localName(n.fm) || n.names[0], n.path);
          const said = saidAbout(texts[k], link => find(link, n.path) === note.path)[0];
          const names = [n, note].map(x => plainKey(x.names[0]));
          // A bare name in a list says nothing, so the summary of that note is better.
          const good = said && said.rank < 4 && !/^[^:]{1,40}: *$/.test(said.text) && !names.includes(plainKey(said.text.replace(/^[^:]*: /, '')));
          const p = li.createEl('p', { text: good ? said.text : plainText(n.fm.summary) });
          if (good && said.reported) p.createSpan({ cls: 'lore-side-told', text: tr('Reported'), attr: { title: tr('Told by a wiki or the press') } });
          // Every fact there that names this note: the one above gets its number, the others wait behind a button.
          const own = factRows(texts[k]).filter(f => linksOf(`${f.what} ${f.who} ${f.why}`).some(link => find(link, n.path) === note.path));
          const same = good && own.find(f => short(bare(f.what)) === said.text);
          if (same) this.number(p, n.path, same);
          const rest = own.filter(f => f !== same);
          if (!rest.length) return;
          const all = li.createEl('button', { cls: 'lore-side-rest', text: tr('More facts: {0}', rest.length) });
          all.onclick = () => {
            const added = rest.map(f => {
              const q = li.createEl('p', { text: bare(f.what) });
              if (f.status === 'reported') q.createSpan({ cls: 'lore-side-told', text: tr('Reported'), attr: { title: tr('Told by a wiki or the press') } });
              return this.number(q, n.path, f);
            });
            all.remove();
            added[0].focus();
          };
        });
        if (first) { const b = list.children[first]; if (b) b.querySelector('button').focus(); }
        if (at < notes.length) part.createEl('button', { cls: 'lore-side-more', text: `${tr('Show more')} (${notes.length - at})` }).onclick = more;
      };
      part.addEventListener('toggle', () => { if (part.open && !at) more(); });
      if (i === 0) { part.open = true; if (!at) more(); }
    });
  }
}

/** A small card while the pointer rests on a name in a lore plugin or beside a note. Names carry their note in "data-lore". */
class Peek {
  constructor(plugin) { this.plugin = plugin; this.app = plugin.app; }

  over(ev) {
    const el = ev.target && ev.target.closest && ev.target.closest('[data-lore]');
    if (el === this.on) return;
    this.close();
    if (!el || ev.pointerType === 'touch') return;
    this.on = el;
    this.wait = window.setTimeout(() => this.open(el), 380);
  }

  async open(el) {
    const { plugin } = this, link = el.dataset.lore;
    const file = this.app.vault.getFileByPath(link) || this.app.metadataCache.getFirstLinkpathDest(link, '');
    const note = file && plugin.known().find(n => n.path === file.path);
    if (!note) return;
    const found = pictureOf(await plugin.textOf(note.path), chosenGame(this.app));
    if (this.on !== el || !el.isConnected) return; // the pointer has moved on
    const doc = el.ownerDocument, { fm } = note;
    const box = this.box = doc.body.createDiv({ cls: 'lore-peek', attr: { 'aria-hidden': 'true' } });
    const image = found && this.app.metadataCache.getFirstLinkpathDest(found.file, note.path);
    if (image && this.app.vault.getResourcePath) {
      const pic = box.createDiv({ cls: 'lore-peek-photo' });
      pic.createEl('img', { attr: { src: this.app.vault.getResourcePath(image), alt: '' } });
      pic.createDiv({ text: found.credit });
    }
    const text = box.createDiv({ cls: 'lore-peek-text' });
    text.createEl('strong', { text: localName(fm) || note.names[0] });
    const [, kind, icon] = KIND.find(k => k[0] === note.type) || ['', '', 'file-text'];
    const line = text.createDiv({ cls: 'lore-side-kind' });
    setIcon(line.createSpan(), icon);
    line.appendText([tr(kind), saySo(fm.era), plainText(saySo(fm.when))].filter(Boolean).slice(0, 2).join(' · '));
    if (asText(fm.summary)) text.createDiv({ text: plainText(fm.summary) });
    if (el.title) { this.title = el.title; el.title = ''; text.createDiv({ cls: 'lore-side-soft', text: this.title }); } // not two hints at once
    const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, win = doc.defaultView || window;
    box.style.left = `${clamp(r.left, 8, Math.max(8, win.innerWidth - w - 8))}px`;
    box.style.top = `${r.bottom + h + 14 > win.innerHeight && r.top > h + 14 ? r.top - h - 8 : r.bottom + 8}px`;
  }

  close() {
    window.clearTimeout(this.wait);
    if (this.on && this.title) this.on.title = this.title;
    if (this.box) this.box.remove();
    this.on = this.box = null;
    this.title = '';
  }
}

/** Groups and icons in Obsidian's file list. Only the look and the order: no file is moved or renamed. */
class LoreTree {
  constructor(plugin) { this.app = plugin.app; this.views = new Set(); }

  dress(on = true) {
    for (const leaf of this.app.workspace.getLeavesOfType(TREE)) {
      const { view } = leaf;
      if (!view || !view.fileItems || typeof view.getSortedFolderItems !== 'function' || !view.containerEl) continue; // not open yet, or an Obsidian that works in another way
      if (on && !this.views.has(view)) this.join(view);
      if (!on && this.views.has(view)) this.leave(view);
    }
    if (on) for (const view of this.views) if (!view.containerEl.isConnected) this.views.delete(view);
  }

  /** The words change with the language. */
  speak() { for (const view of this.views) this.sort(view); }

  sort(view) { if (view.requestSort) view.requestSort(); else if (view.sort) view.sort(); }

  join(view) {
    const own = view.getSortedFolderItems; // it sorts one folder, and the top of the vault is ours
    view.getSortedFolderItems = folder => {
      const items = own.call(view, folder);
      try { return folder && folder.isRoot && folder.isRoot() ? this.order(items) : items; }
      catch (error) { console.error('Lore Home: the file list keeps the order of Obsidian', error); return items; }
    };
    this.views.add(view);
    view.containerEl.addClass('lore-tree');
    this.sort(view);
  }

  leave(view) {
    this.views.delete(view);
    delete view.getSortedFolderItems; // the one of Obsidian is behind it
    view.containerEl.removeClass('lore-tree');
    for (const item of Object.values(view.fileItems)) this.clear(item);
    this.sort(view);
  }

  order(items) {
    const by = new Map(items.map(i => [i.file.name, i]));
    return shelve([...by.keys()]).map(at => {
      const item = by.get(at.name);
      this.clear(item);
      if (at.head) item.el.setAttribute('data-lore-head', tr(at.head));
      if (!item.selfEl || !item.innerEl) return item;
      item.selfEl.classList.add('lore-tree-top');
      if (at.icon) {
        const mark = createSpan({ cls: `lore-tree-icon is-${at.kind}`, attr: { 'aria-hidden': 'true' } });
        setIcon(mark, at.icon);
        item.innerEl.before(mark);
      }
      if (lang !== 'en' && at.label) item.innerEl.after(createSpan({ cls: 'lore-tree-word', text: tr(at.label), attr: { title: tr(at.label) } }));
      return item;
    });
  }

  clear(item) {
    if (item.el) item.el.removeAttribute('data-lore-head');
    if (!item.selfEl) return;
    item.selfEl.classList.remove('lore-tree-top');
    for (const el of item.selfEl.querySelectorAll('.lore-tree-icon, .lore-tree-word')) el.remove();
  }
}

/* ---- The doors in front of spoilers. One guard looks after all pages, so that no plugin can forget it. Notes are never changed. ---- */

const PAGES = '.lore-home, .lore-timeline, .lore-map, .lore-mysteries, .lore-calendar, .lore-connections, .lore-side, .lore-peek, .lore-find, .markdown-reading-view';
/** Here somebody types, or it is about the works and the vault itself. The editing view of Obsidian must never be touched,
    and it takes its box of properties along from the reading view. */
const LEAVE = '.lore-door, .cm-editor, .metadata-container, [contenteditable="true"], .lh-reading, .lh-news, .lh-start, .lt-tour, .lh-tour, input, textarea, select, script, style';
const INLINE = new Set(['A', 'STRONG', 'EM', 'B', 'I', 'MARK', 'SMALL', 'SPAN', 'CODE', 'SUP']);
const hasWords = el => [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim());

class Guard {
  constructor(plugin) { this.plugin = plugin; this.app = plugin.app; this.open = new Set(); this.shut = new Map(); this.tags = []; this.lasts = new Map(); }

  /** Starts, stops or begins again after the reader said how far they are. */
  set(on = true) {
    const doc = this.app.workspace.containerEl.ownerDocument;
    this.lift(() => true);
    if (this.eye) this.eye.disconnect();
    this.eye = this.all = null;
    this.watched = on ? watchedOf(this.app) : NOW;
    if (this.watched === NOW) { this.open.clear(); return; }
    this.doc = doc;
    this.eye = new MutationObserver(list => {
      const seen = new Set();
      for (const m of list) for (const n of m.type === 'childList' ? m.addedNodes : [m.target]) if (n.isConnected) seen.add(n);
      for (const n of seen) this.look(n);
    });
    this.eye.observe(doc.body, { childList: true, subtree: true, characterData: true });
    this.learn();
  }

  /** Names and summaries are known at once. The facts of all notes follow when they are read. */
  learn() {
    if (!this.eye) return;
    this.lasts.clear();
    this.all = spoilersIn(this.plugin.known(), this.plugin.facts_ || []);
    this.look(this.doc.body);
    if (!this.plugin.facts_ && this.asked !== this.plugin.all_) {
      this.asked = this.plugin.all_;
      this.plugin.readFacts().then(() => this.learn(), () => {});
    }
  }

  look(node) {
    if (!this.all) return;
    for (const el of this.shut.keys()) if (!el.isConnected) this.shut.delete(el);
    this.tags = this.tags.filter(t => t.el.isConnected);
    const blocks = new Set(), walk = this.doc.createTreeWalker(node, 4);
    for (let t = node.nodeType === 3 ? node : walk.nextNode(); t; t = node.nodeType === 3 ? null : walk.nextNode()) {
      if (t.data.trim().length < 4 || !t.parentElement) continue;
      let el = t.parentElement;
      if (!el.closest(PAGES) || el.closest(LEAVE)) continue;
      while (INLINE.has(el.tagName) && el.parentElement && (el.tagName === 'MARK' || hasWords(el.parentElement))) el = el.parentElement;
      blocks.add(el.closest('.markdown-reading-view tbody tr') || el);
    }
    if (node.nodeType === 1) this.hush(node);
    for (const el of blocks) if (!this.shut.has(el) && el.isConnected && !el.closest('.lore-door')) this.weigh(el);
  }

  /** Titles and names for screen readers can hold the name of an event too. */
  hush(node) {
    for (const el of [node, ...node.querySelectorAll('[title], [aria-label]')]) for (const name of ['title', 'aria-label']) {
      const said = el.getAttribute(name);
      if (!said || said.length < 8 || !el.closest(PAGES) || el.closest(LEAVE)) continue;
      const key = ` ${plainKey(said)} `, [, thing] = this.all.events.find(([event, one]) => key.includes(event) && one.stage > this.watched && !this.open.has(one.id)) || [];
      if (!thing) continue;
      el.setAttribute(name, this.words(thing));
      this.tags.push({ el, name, said, thing });
    }
  }

  /** What a text gives away that the reader has not watched yet, or null. For words that are not on the page, such as those in a drawing. */
  hides(text, years = false) {
    const found = this.eye && this.all && spoilerOf(this.all, text, years);
    return found && found.stage > this.watched && !this.open.has(found.id) ? found : null;
  }

  words(thing) { return thing.stage === 3 ? tr('Hidden: the specials after season 2') : tr('Hidden: season {0}', STAGE_OF_SEASON.indexOf(thing.stage)); }

  /** The note a text stands in: null outside of notes. */
  noteAt(el) {
    if (!el.closest('.markdown-reading-view')) return null;
    const leaf = this.app.workspace.getLeavesOfType(NOTE).find(l => l.view && l.view.contentEl && l.view.contentEl.contains(el));
    const file = leaf && leaf.view.file, note = file && this.plugin.known().find(n => n.path === this.plugin.englishOf(file.path));
    return note || { type: 'doc' };
  }

  /** Words in another language cannot be compared. A fact is known by its number, and all else waits with the note. */
  foreign(el, note, most) {
    if (!/^(TR|P|LI)$/.test(el.tagName)) return null;
    const n = el.tagName === 'TR' ? el.children[0].textContent.trim() : '';
    const fact = /^\d+$/.test(n) && (this.plugin.facts_ || []).find(f => f.path === note.path && String(f.n) === n);
    if (fact) return spoilerOf(this.all, plainText(fact.what)) || spoilerOf(this.all, [fact.what, fact.who, fact.why, fact.when].map(plainText).join(' . '), true);
    return most ? { stage: most, id: `${note.path}|${el.textContent}` } : null;
  }

  /** Is this part of a note written in another language? The website names the language of each part, Obsidian has a file for it. */
  isForeign(el) {
    const part = el.closest('.site-note [lang]');
    if (part) return part.lang !== 'en';
    const leaf = this.app.workspace.getLeavesOfType(NOTE).find(l => l.view && l.view.contentEl && l.view.contentEl.contains(el));
    return !!leaf && !!leaf.view.file && leaf.view.file.path.startsWith('Translations/');
  }

  weigh(el) {
    const row = el.tagName === 'TR', note = this.noteAt(el);
    if (note && NO_STORY.has(note.type)) return;
    const most = note && note.type !== 'event' ? this.last(note.path) : 0; // the note goes on after the point the reader has reached
    let found;
    if (note && this.isForeign(el)) found = this.foreign(el, note, most);
    else if (row) {
      const head = [...el.closest('table').querySelectorAll('th')].map(th => th.textContent.trim()), what = head.indexOf('What');
      const cells = [...el.children].filter((_, i) => head[i] !== 'Source');
      const text = cells.map(c => c.textContent.trim()).join(' . ');
      if (/^(Appears in|First seen)/.test(text)) return;
      found = what >= 0 && el.children[what] && spoilerOf(this.all, el.children[what].textContent) || spoilerOf(this.all, text, what >= 0 || head.includes('When')) || null;
      if (what < 0 && most && (!found || found.stage < most) && /^(Family|Kind|Groups|Died) /.test(text)) found = { stage: most, id: `${note.path}|${text}` };
    } else {
      found = spoilerOf(this.all, el.textContent, !!note);
      // The story of a character is told to its end, without a season at each sentence.
      if (most && (!found || found.stage < most) && el.tagName === 'P' && el.textContent.length > 60) found = { stage: most, id: `${note.path}|${el.textContent}` };
    }
    const told = el.dataset && Number(el.dataset.stage); // the page itself knows it, such as "Dead" in the card
    if (told) found = { stage: told, id: 'told:' + el.textContent };
    if (!found || found.stage <= this.watched || this.open.has(found.id)) return;
    this.close(el, found, row);
  }

  close(el, thing, row) {
    const words = this.words(thing);
    const old = [...el.childNodes], kept = this.doc.createDocumentFragment(), marks = [];
    // A name on a button, in a drawing or in a title only loses its words: the door stands where the text begins.
    const plain = thing.name || el.closest('button, a, summary, label, svg, h1, h2, h3, [role="option"], .lore-peek');
    for (let up = el, i = 0; plain && up && i < 3; up = up.parentElement, i++) for (const name of ['title', 'aria-label']) {
      const said = up.getAttribute && up.getAttribute(name);
      if (said && plainKey(said).includes(plainKey(el.textContent))) { marks.push([up, name, said]); up.setAttribute(name, words); }
    }
    kept.append(...old);
    this.shut.set(el, { thing, back: () => { el.replaceChildren(kept); for (const [at, name, said] of marks) at.setAttribute(name, said); el.classList.remove('lore-hidden'); } });
    if (plain) { el.append(words); el.classList.add('lore-hidden'); return; }
    const home = row ? el.createEl('td', { attr: { colspan: String(old.length) } }) : el;
    const b = home.createEl('button', { cls: 'lore-door', attr: { type: 'button' } });
    b.createSpan({ text: words });
    b.createEl('strong', { text: tr('Show') });
    b.onclick = () => {
      this.open.add(thing.id);
      this.lift(one => one.id === thing.id);
      if (!el.isConnected) return;
      el.classList.add('lore-opened');
      el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    };
  }

  lift(which) { for (const [el, one] of [...this.shut]) if (which(one.thing)) { this.shut.delete(el); one.back(); } this.tags = this.tags.filter(t => { if (which(t.thing)) t.el.setAttribute(t.name, t.said); return !which(t.thing); }); }

  /** The latest part of the series that a note tells about, or 0 when the reader has seen all of it. */
  last(path) {
    if (!this.eye || !this.all || !path) return 0;
    if (!this.lasts.has(path)) {
      const note = this.plugin.known().find(n => n.path === path), own = (this.plugin.facts_ || []).filter(f => f.path === path);
      const facts = own.reduce((most, f) => Math.max(most, stageOfText(`${f.what} ${f.when}`, true), stageNamed(this.all, plainKey(plainText(f.what)))), 0);
      this.lasts.set(path, note && !NO_STORY.has(note.type) ? Math.max(facts, stageOfNote(note.name, note.fm)) : 0);
    }
    const stage = this.lasts.get(path);
    return stage > this.watched ? stage : 0;
  }
}

/* ---- The picture that travels from a list into its note ---- */

/** Where the picture itself stands inside its box, without the empty edges. */
function pictureBox(img) {
  const r = img.getBoundingClientRect(), k = Math.min(r.width / (img.naturalWidth || 1), r.height / (img.naturalHeight || 1));
  const width = (img.naturalWidth || 1) * k, height = (img.naturalHeight || 1) * k;
  return { left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height };
}

class Flight {
  constructor(plugin) { this.plugin = plugin; }

  /** Remembers the picture the reader just pressed. */
  start(img) { if (img && img.naturalWidth && !isCalm(img.ownerDocument)) this.from = { src: img.src, box: pictureBox(img), at: Date.now() }; }

  /** The note is open: the same picture flies to its place there, once. */
  async land(root) {
    const { from } = this;
    if (!from || Date.now() - from.at > 3000) return;
    const doc = root.ownerDocument, win = doc.defaultView;
    for (let i = 0; i < 20; i++) {
      if (this.from !== from || !root.isConnected) return;
      // A note can show the picture twice: the one in the card comes first, and one below the edge of the window does not count.
      const seen = [...root.querySelectorAll('.lore-side-photo img'), ...root.querySelectorAll('img')].filter(p => p.src === from.src && p.complete && p.naturalWidth && p.getClientRects().length);
      const img = seen.find(p => { const b = pictureBox(p); return b.width && b.top < win.innerHeight - 40 && b.top + b.height > 40; });
      if (!img) { await new Promise(done => win.setTimeout(done, 50)); continue; }
      const to = pictureBox(img);
      this.from = null;
      const copy = doc.body.createEl('img', { cls: 'lore-flight', attr: { src: from.src, alt: '' } });
      Object.assign(copy.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
      img.style.visibility = 'hidden';
      const end = () => { copy.remove(); img.style.visibility = ''; };
      const move = copy.animate([{ transform: `translate(${from.box.left - to.left}px, ${from.box.top - to.top}px) scale(${from.box.width / to.width})` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2, .7, .2, 1)' });
      move.onfinish = move.oncancel = end;
      win.setTimeout(end, 700); // a hidden window does not move, and the picture must not stay away
      return;
    }
  }
}


/* ---- The window behind every Share button. Nothing is sent by this plugin: it copies, saves, or opens the phone's own window ---- */

/** The line at the bottom of every shared picture. */
function cardFoot(g, W, H, PAD, hue, credit = '') {
  const inner = H - 92, plain = '"Segoe UI", system-ui, Roboto, sans-serif', proud = lang === 'ru' ? plain : `"Trebuchet MS", ${plain}`;
  g.fillStyle = hue('line');
  g.fillRect(PAD, inner, W - PAD * 2, 2);
  g.font = `700 28px ${proud}`;
  g.fillStyle = hue('accent');
  g.fillText('KrosmozLorePoint', PAD, inner + 54);
  const after = PAD + g.measureText('KrosmozLorePoint').width + 24;
  const small = [tr('Fan project'), tr('Text: CC BY-SA 4.0'), credit && tr('Picture: {0}', credit)].filter(Boolean).join('  ·  ');
  let size = 22;
  do g.font = `400 ${size}px ${plain}`; while (g.measureText(small).width > W - PAD - after && --size > 12);
  g.fillStyle = hue('soft');
  g.textAlign = 'right';
  g.fillText(small, W - PAD, inner + 53);
  g.textAlign = 'left';
}

/** Draws the card. `card`: { title, tag, say, summary, fact, photo, credit }; `hue`: name of a colour -> colour. */
function drawCard(canvas, card, hue) {
  const W = 1200, PAD = 60, FOOT = 92, g = canvas.getContext('2d');
  const plain = '"Segoe UI", system-ui, Roboto, sans-serif', proud = lang === 'ru' ? plain : `"Trebuchet MS", ${plain}`;
  const { photo } = card, wide = photo ? (photo.width > photo.height * 1.1 ? 420 : 320) : 0;
  const left = PAD + (wide && wide + 50), room = W - PAD - left, parts = [];
  let y = 0;
  const put = (text, font, size, colour, inset = 0) => {
    g.font = font;
    for (const line of wrapWords(text, room - inset * 2, t => g.measureText(t).width)) { parts.push({ line, font, colour, x: left + inset, y: y + size }); y += Math.round(size * 1.36); }
  };
  if (card.tag) { put(card.tag, `600 26px ${plain}`, 26, 'accent'); y += 6; }
  put(card.title, `700 62px ${proud}`, 62, 'ink');
  if (card.say) { y += 16; put(card.say, `400 38px ${plain}`, 38, 'ink'); }
  if (card.summary) { y += 14; put(card.summary, `400 32px ${plain}`, 32, 'ink'); }
  let box = null;
  if (card.fact) {
    y += 28;
    box = { top: y };
    y += 22;
    put(plainText(card.fact.what), `400 30px ${plain}`, 30, 'ink', 28);
    y += 8;
    put(sureOf(card.fact), `600 24px ${plain}`, 24, 'accent', 28);
    box.high = (y += 20) - box.top;
  }
  const H = Math.max(630, y + PAD * 2 + FOOT), inner = H - FOOT;
  const top = Math.max(PAD, Math.round((inner - y) / 2));
  Object.assign(canvas, { width: W, height: H });
  g.fillStyle = hue('panel');
  g.fillRect(0, 0, W, H);
  if (box) {
    g.fillStyle = hue('on');
    g.beginPath();
    if (g.roundRect) g.roundRect(left, top + box.top, room, box.high, 16); else g.rect(left, top + box.top, room, box.high);
    g.fill();
  }
  if (photo) {
    const k = Math.min(wide / photo.width, (inner - PAD * 1.4) / photo.height, 2.5), w = photo.width * k, h = photo.height * k;
    g.imageSmoothingQuality = 'high';
    g.drawImage(photo, PAD + (wide - w) / 2, (inner - h) / 2, w, h);
  }
  for (const p of parts) { g.font = p.font; g.fillStyle = hue(p.colour); g.fillText(p.line, p.x, top + p.y); }
  cardFoot(g, W, H, PAD, hue, card.credit);
}

class ShareBox extends Modal {
  /** `path`: the note it is about; `say`: a sentence of a game, shown in place of summary and facts; `more`: a long list that only "Copy text" takes; `paint`: draws a picture of its own, such as the map of "Where to start"; `n`: the number of the fact to begin with. */
  constructor(plugin, spot, title, { path = '', say = '', more = '', paint = null, n = '' } = {}) {
    super(plugin.app);
    Object.assign(this, { plugin, spot, title, path, say, more, paint, n: String(n), facts: [], summary: '', tag: '', figure: null, photo: null, opened: new Set() });
    this.with = { photo: true, summary: !n };
  }

  /** Reads the note before the window opens. Without it, the name and the link can still be shared. */
  async load() {
    const { vault, metadataCache: mc } = this.app, file = this.path && vault.getFileByPath(this.path);
    if (!file) return;
    const fm = (mc.getFileCache(file) || {}).frontmatter || {};
    let text = '';
    try { text = await vault.cachedRead(file); } catch { /* no internet */ }
    this.figure = figureOf(text);
    if (this.say) return;
    this.summary = plainText(fm.summary);
    this.facts = factRows(text);
    if (asText(fm.type) === 'community') this.tag = tr('Not official');
  }

  /** The picture as a file of our own: a picture from another address would lock the drawing. */
  async fetchPhoto() {
    const { vault, metadataCache: mc } = this.app, file = this.figure && vault.readBinary && mc.getFirstLinkpathDest(this.figure.file, this.path);
    if (!file) return;
    try {
      this.photo = await createImageBitmap(new Blob([await vault.readBinary(file)]));
    } catch { return; }
    if (this.isUp) this.drawAll();
  }

  onOpen() {
    this.isUp = true;
    if (this.modalEl) this.modalEl.addClass('lore-share-window');
    this.contentEl.addClass('lore-share');
    this.drawAll();
    this.fetchPhoto();
  }

  onClose() { this.isUp = false; this.contentEl.empty(); }

  fact() { return this.facts.find(f => f.n === this.n); }
  card() { const fact = this.fact(), photo = this.with.photo && this.photo; return { title: this.title, tag: this.tag, say: this.say, summary: this.with.summary && this.summary, fact, photo, credit: photo && this.figure.credit }; }
  link() { return this.plugin.linkTo(this.n && this.path ? factSpot({ path: this.path, n: this.n }) : this.spot); }

  /** What the reader has not watched yet, or null. */
  secret(text, years) { const found = this.plugin.guard.hides(text, years); return found && !this.opened.has(found.id) ? found : null; }
  secretFact(f) { return this.plugin.guard.open.has(`${this.path}#${f.n}`) ? null : this.secret(plainText(f.what)) || this.secret([f.what, f.who, f.why, f.when].map(plainText).join(' . '), true); }

  drawAll() {
    const { contentEl: el } = this, doc = el.ownerDocument, held = el.contains(doc.activeElement) && doc.activeElement.dataset.do;
    const button = (parent, id, icon, text, run, cls = '') => {
      const b = parent.createEl('button', { cls, attr: { type: 'button', 'data-do': id } });
      setIcon(b.createSpan({ cls: 'lore-share-icon', attr: { 'aria-hidden': 'true' } }), icon);
      b.createSpan({ text: tr(text) });
      b.onclick = run;
      return b;
    };
    el.empty();
    el.createEl('h2', { text: this.secret(this.title) ? tr('Share') : tr('Share: {0}', this.title), attr: { tabindex: '-1' } });

    const card = this.card(), fact = card.fact;
    const secrets = () => [this.secret(this.title), card.summary && this.secret(card.summary), fact && this.secretFact(fact)].filter(Boolean);
    const shut = secrets()[0], show = el.createDiv({ cls: 'lore-share-show' });
    this.made = null;
    if (shut) {
      const door = show.createEl('button', { cls: 'lore-door', attr: { type: 'button', 'data-do': 'door' } });
      door.createSpan({ text: this.plugin.guard.words(shut) });
      door.createEl('strong', { text: tr('Show') });
      door.onclick = () => { for (let i = 0, all; i < 9 && (all = secrets()).length; i++) for (const one of all) this.opened.add(one.id); this.drawAll(); this.focus('picture'); };
    } else {
      const canvas = show.createEl('canvas', { attr: { role: 'img', 'aria-label': shareText(card, this.link()) } }), style = doc.defaultView.getComputedStyle(el);
      if (this.paint) this.paint(canvas); else drawCard(canvas, card, name => style.getPropertyValue('--f-' + name).trim());
      this.made = new Promise((done, no) => canvas.toBlob(blob => blob ? done(blob) : no(new Error('No picture')), 'image/png'));
      this.made.catch(() => {});
    }

    if (this.figure || this.summary || this.facts.length) {
      const pick = el.createEl('fieldset', { cls: 'lore-share-pick' });
      pick.createEl('legend', { text: tr('What should be in it?') });
      const tick = (id, text) => {
        const label = pick.createEl('label'), box = label.createEl('input', { attr: { type: 'checkbox', 'data-do': id } });
        box.checked = this.with[id];
        label.createSpan({ text: tr(text) });
        box.onchange = () => { this.with[id] = box.checked; this.drawAll(); };
      };
      if (this.figure) tick('photo', 'Picture');
      if (this.summary) tick('summary', 'Summary');
      if (this.facts.length) {
        const label = pick.createEl('label', { cls: 'lore-share-fact' });
        label.createSpan({ text: tr('Fact') });
        const list = label.createEl('select', { attr: { 'data-do': 'fact' } });
        list.createEl('option', { text: tr('No fact'), value: '' });
        for (const f of this.facts) { const secret = this.secretFact(f), what = plainText(f.what); list.createEl('option', { text: `${f.n}. ${secret ? this.plugin.guard.words(secret) : what.length > 90 ? what.slice(0, 88) + '…' : what}`, value: f.n }); }
        list.value = this.n;
        list.onchange = () => { this.n = list.value; this.drawAll(); };
      }
    }

    // A phone sends it on in one step, so that comes first there. The four ways to copy or keep it always stand together.
    const view = doc.defaultView, nav = view.navigator, rest = [], phone = nav.share && view.matchMedia('(pointer: coarse)').matches;
    if (phone) rest.push(button(el, 'send', 'share-2', 'Send with an app', () => this.send(nav, card), 'lore-share-send is-main'));
    const go = el.createDiv({ cls: 'lore-share-do' });
    button(go, 'link', 'link', 'Copy link', () => this.plugin.copy(this.link(), text => this.did('link', text), tr('The link is copied. It opens this page in a browser.')), phone ? '' : 'is-main');
    rest.push(button(go, 'picture', 'image', 'Copy picture', () => this.copyPicture(view)));
    rest.push(button(go, 'text', 'copy', 'Copy text', () => this.plugin.copy(shareText({ ...card, more: this.more }, this.link()), text => this.did('text', text), tr('The text is copied, with the link.'))));
    rest.push(button(go, 'save', 'download', 'Save picture', () => this.save(doc)));
    for (const b of rest) b.disabled = !!shut;
    this.sayEl = el.createEl('p', { cls: 'lore-share-say', attr: { role: 'status' } });
    this.focus(held || (phone ? 'send' : 'link'));
  }

  focus(id) { const at = this.contentEl.querySelector(`[data-do="${id}"]:not(:disabled)`) || this.contentEl.querySelector('h2'); if (at) at.focus({ preventScroll: true }); }
  say_(text) { if (this.sayEl) this.sayEl.setText(text); }
  /** It worked: the words below say so, and the button shows a check mark for a moment. */
  did(id, text) {
    this.say_(text);
    const icon = this.contentEl.querySelector(`[data-do="${id}"] .lore-share-icon`);
    if (!icon) return;
    const own = { link: 'link', picture: 'image', text: 'copy' }[id];
    setIcon(icon, 'check');
    icon.removeClass('is-done');
    void icon.offsetWidth; // so that a second press moves it again
    icon.addClass('is-done');
    window.clearTimeout(icon.lore);
    icon.lore = window.setTimeout(() => { setIcon(icon, own); icon.removeClass('is-done'); }, 1600);
  }

  fileName() { return `${this.title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()} - KrosmozLorePoint.png`; }

  async copyPicture(view) {
    try {
      await view.navigator.clipboard.write([new view.ClipboardItem({ 'image/png': this.made })]);
      this.did('picture', tr('The picture is copied. You can paste it into a chat.'));
    } catch { this.say_(tr('Copying a picture does not work here. Please save it instead.')); }
  }

  async save(doc) {
    const url = URL.createObjectURL(await this.made), a = doc.body.createEl('a', { href: url, attr: { download: this.fileName() } });
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /** The phone's own window: with the picture where the phone takes files, else only the words and the link. */
  async send(nav, card) {
    const text = shareText(card, this.link()), files = [new File([await this.made], this.fileName(), { type: 'image/png' })];
    try { await nav.share(nav.canShare && nav.canShare({ files }) ? { files, text } : { title: this.title, text }); } catch (e) { if (e.name !== 'AbortError') this.say_(tr('This did not work. Please copy the link instead.')); }
  }
}

/** One search for everything, on top of any page. A row opens the note; its small buttons show the same thing in a lore plugin. */
class SearchBox extends Modal {
  constructor(plugin) { super(plugin.app); this.plugin = plugin; this.typed = ''; }

  onOpen() {
    const { contentEl, modalEl, plugin } = this;
    if (modalEl) modalEl.addClass('lore-find-window');
    contentEl.addClass('lore-find');
    this.notes = plugin.known();
    const field = this.field = contentEl.createEl('input', { cls: 'lore-find-field', attr: { type: 'search', placeholder: tr('A person, a place, an event, a quest…'), 'aria-label': tr('Search the lore'), role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'lore-find-list', 'aria-autocomplete': 'list', spellcheck: 'false' } });
    this.sayEl = contentEl.createEl('p', { cls: 'lore-find-say', attr: { role: 'status' } });
    this.listEl = contentEl.createDiv({ cls: 'lore-find-list', attr: { id: 'lore-find-list', role: 'listbox', 'aria-label': tr('Search the lore') } });
    field.oninput = () => { this.typed = field.value; this.draw(); };
    field.onkeydown = ev => {
      if (ev.isComposing || !this.rows.length) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') this.point((this.at + (ev.key === 'ArrowDown' ? 1 : this.rows.length - 1)) % this.rows.length);
      else if (ev.key === 'Enter') this.rows[this.at].run(ev.ctrlKey || ev.metaKey);
      else return;
      ev.preventDefault();
    };
    this.draw();
    field.focus();
    if (!plugin.facts_) plugin.readFacts().then(() => { if (this.contentEl.isConnected && plainKey(this.typed)) this.draw(); }, () => {}); // names work without them
  }

  onClose() { this.contentEl.empty(); }

  draw() {
    const { listEl, plugin, notes } = this;
    const by = new Map(notes.map(n => [n.path, n]));
    listEl.empty();
    this.rows = [];
    this.at = 0;
    if (!plainKey(this.typed)) {
      this.sayEl.setText(tr('Type a name in English, French or Russian, or an English word to look for in the facts. A small mistake is fine.'));
      const { workspace } = this.app;
      const seen = new Set();
      const group = (title, paths) => {
        const mine = paths.map(p => by.get(p)).filter(n => n && searchable(n) && !seen.has(n.path) && seen.add(n.path)).slice(0, 5);
        if (!mine.length) return;
        listEl.createDiv({ cls: 'lore-find-head', text: title });
        for (const n of mine) this.row(n);
      };
      group(tr('Your bookmarks'), plugin.marks.map(m => m.path));
      group(tr('Where you were'), (workspace.getLastOpenFiles && workspace.getLastOpenFiles()) || []);
    } else {
      const hits = search(notes, this.typed);
      const told = plugin.facts_ ? searchFacts(plugin.facts_, this.typed) : { hits: [], words: [] };
      const few = window.innerWidth < 600 ? 3 : 6;
      const sure = told.hits.length && !told.instead; // the words stand in a fact, so a name with a slip in it is a worse guess
      if (sure && hits.length && hits[0].loose) hits.length = 0;
      const some = hits.slice(0, told.hits.length ? few : 40);
      this.sayEl.setText(told.hits.length ? hits.length ? `${tr('Names: {0}', hits.length)} · ${tr('Facts with these words: {0}', told.hits.length)}` : told.instead ? tr('No fact is written like this. These have: {0}', told.instead) : tr('No note has a name like this, but these facts have the words.')
        : !hits.length ? tr(plugin.facts_ ? 'Nothing has this name or these words.' : 'No note has a name like this.') : hits[0].loose ? tr('No name is written like this. These are the nearest ones.') : hits.length > 40 ? tr('The first {0} of {1}. Type more of the name to find fewer.', 40, hits.length) : tr('Found: {0}', hits.length));
      for (const { item, as, loose } of some) this.row(item, loose || fitNames([localName(item.fm) || item.names[0]], this.typed) || as === item.name ? '' : as);
      if (told.hits.length) {
        listEl.createDiv({ cls: 'lore-find-head', text: tr('Facts with these words: {0}', told.hits.length) });
        for (const f of told.hits.slice(0, 8)) this.factRow(f, told.words);
        if (hits.length > few || told.hits.length > 8) {
          const b = listEl.createEl('button', { cls: 'lore-find-inside', text: tr('Show everything that was found') });
          b.onclick = async () => { this.close(); const view = await plugin.stand(VIEW); if (!view) return; if (hits.length) { view.setPlay('', false); view.subject = ''; view.query = view.field.value = this.typed; if (view.data) view.draw(); } else view.openFacts(this.typed); };
        }
      }
      this.inside();
    }
    if (this.rows.length) this.point(0, false);
    else this.field.removeAttribute('aria-activedescendant');
  }

  row(note, as = '') {
    const { listEl, plugin } = this;
    const [, kind, icon] = KIND.find(k => k[0] === note.type) || ['', '', 'file-text'];
    const i = this.rows.length;
    const el = listEl.createDiv({ cls: 'lore-find-row', attr: { id: 'lore-find-' + i, role: 'option' } });
    setIcon(el.createSpan({ cls: 'lore-find-kind', attr: { title: tr(kind) } }), icon);
    const text = el.createDiv({ cls: 'lore-find-text' });
    const line = text.createDiv();
    line.createSpan({ cls: 'lore-find-name', text: localName(note.fm) || note.names[0] });
    line.createSpan({ cls: 'lore-find-soft', text: as ? tr('also called {0}', as) : tr(kind) });
    const about = plainText(note.fm.summary);
    if (about) text.createDiv({ cls: 'lore-find-about lore-find-soft', text: about });
    const box = el.createDiv({ cls: 'lore-find-places' });
    for (const [id, count] of plugin.placesOf(note.path)) {
      const label = tr('Show in {0}', tr(SHORT[id])) + (count ? ` (${count})` : '');
      const b = box.createEl('button', { attr: { 'aria-label': label } });
      setIcon(b, LORE.find(p => p[0] === id)[1]);
      b.onclick = ev => { ev.stopPropagation(); this.close(); plugin.jump(id, note.path); };
    }
    el.onclick = ev => this.openRow(note.path, ev.ctrlKey || ev.metaKey);
    el.onmousemove = () => { if (this.at !== i) this.point(i, false); };
    this.rows.push({ el, run: split => this.openRow(note.path, split) });
  }

  /** A fact: whose it is, its words, and how sure it is. It opens at its place in the note. */
  factRow(fact, words) {
    const { listEl, plugin } = this, i = this.rows.length;
    const el = listEl.createDiv({ cls: 'lore-find-row is-fact', attr: { id: 'lore-find-' + i, role: 'option' } });
    const [, kind, icon] = KIND.find(k => k[0] === fact.note.type) || ['', '', 'file-text'];
    setIcon(el.createSpan({ cls: 'lore-find-kind', attr: { title: tr(kind) } }), icon);
    const text = el.createDiv({ cls: 'lore-find-text' });
    text.createSpan({ cls: 'lore-find-name', text: localName(fact.note.fm) || fact.note.names[0] });
    plugin.mark(text.createSpan(), plainText(fact.what), words);
    plugin.factLine(text.createDiv({ cls: 'lore-find-soft' }), fact);
    const run = () => { this.close(); plugin.showFact(fact.path, fact.n); };
    el.onclick = run;
    el.onmousemove = () => { if (this.at !== i) this.point(i, false); };
    this.rows.push({ el, run });
  }

  /** Obsidian's own search looks inside the notes. It is offered when a name is not enough. */
  inside() {
    const core = this.app.internalPlugins && this.app.internalPlugins.getPluginById && this.app.internalPlugins.getPluginById('global-search');
    if (!core || !core.instance || !core.instance.openGlobalSearch) return;
    const b = this.listEl.createEl('button', { cls: 'lore-find-inside', text: tr('Look for this word inside the notes') });
    b.onclick = () => { this.close(); core.instance.openGlobalSearch(this.typed.trim()); };
  }

  point(i, scroll = true) {
    this.at = i;
    this.rows.forEach(({ el }, k) => { el.toggleClass('is-on', k === i); el.setAttr('aria-selected', String(k === i)); });
    this.field.setAttr('aria-activedescendant', 'lore-find-' + i);
    if (scroll) this.rows[i].el.scrollIntoView({ block: 'nearest' });
  }

  openRow(path, split) {
    this.close();
    this.app.workspace.openLinkText(path, '', split ? 'split' : 'tab');
  }
}

/** The link or the words to copy by hand, where the browser does not let us do it. */
class LinkBox extends Modal {
  constructor(app, link) { super(app); this.link = link; }
  onOpen() {
    const long = /\s/.test(this.link), name = tr(long ? 'Copy this text' : 'Copy this link');
    this.contentEl.createEl('p', { text: name });
    const field = this.contentEl.createEl(long ? 'textarea' : 'input', { cls: 'lore-link', attr: { type: long ? null : 'text', readonly: 'true', 'aria-label': name } });
    field.value = this.link;
    field.focus();
    field.select();
  }
  onClose() { this.contentEl.empty(); }
}

class LoreHome extends LorePlugin {
  async onload() {
    this.settings = readSettings(this.app);
    this.marks = readMarks(await this.loadData());
    this.trail = []; // the jumps so far: { view, key, label, to }
    this.rows = new Map(); // row -> what it is about
    this.now = {}; // what each plugin shows
    await super.onload(); // after these: a home page that is open already is drawn at once and needs them
    const { workspace, metadataCache, vault } = this.app;
    this.registerEvent(workspace.on('lore-places', at => this.drawRow(at)));
    this.registerEvent(metadataCache.on('resolved', debounce(() => { this.seen = this.tongues_ = this.all_ = this.facts_ = this.reading = this.lives_ = null; this.refresh(); this.side.dress(); }, 1500, true)));
    this.registerEvent(vault.on('rename', (file, old) => {
      const mark = this.marks.find(m => m.path === old);
      if (mark) { Object.assign(mark, { path: file.path, name: baseName(file.path) }); this.keepMarks(); }
    }));
    this.registerEvent(workspace.on('file-menu', (menu, file) => {
      const places = this.placesOf(file.path);
      if (!places.length) return;
      menu.addItem(i => i.setTitle(tr(this.isMarked(file.path) ? 'Remove the bookmark' : 'Bookmark')).setIcon('bookmark').onClick(() => this.toggleMark(file.path)));
      for (const [id] of places) menu.addItem(i => i.setTitle(tr('Show in {0}', tr(SHORT[id]))).setIcon(LORE.find(p => p[0] === id)[1]).onClick(() => this.jump(id, file.path)));
      menu.addItem(i => i.setTitle(tr('Share')).setIcon('share-2').onClick(() => this.share('note/' + file.path, this.callFile(file.path), { path: file.path })));
    }));
    this.addCommand({ id: 'bookmark', name: tr('Bookmark or remove the bookmark'), checkCallback: asking => {
      const file = workspace.getActiveFile();
      if (!file || !this.placesOf(file.path).length) return false;
      if (!asking) this.toggleMark(file.path);
      return true;
    } });
    for (const [id, name] of [['guide', 'Open the guide'], ['start', 'Open "Where to start"'], ['games', 'Open the mini-games'], ['who', 'Who am I?'], ['guess', 'One fact at a time'], ['choose', 'Choose one']]) this.addCommand({ id, name: tr(name), callback: () => this.goPlay(id) });
    this.ownButtons = new Map(OWN.map(([play, icon, , text]) => [this.addRibbonIcon(icon, tr(text), () => this.goPlay(play)), ownPlace(play)]));
    for (const what of ['lore-play', 'lore-tour']) this.registerEvent(workspace.on(what, () => this.nameTour()));
    this.addCommand({ id: 'search', name: tr('Search the lore'), callback: () => this.search() });
    if (Platform.isMobile) this.addRibbonIcon('search', tr('Search the lore'), () => this.search()); // no row of tabs on a phone
    this.side = new NoteSide(this);
    this.tree = new LoreTree(this);
    this.peek = new Peek(this);
    this.guard = new Guard(this);
    this.flight = new Flight(this);
    this.texts = new Map(); // path -> the words of a note, until it changes
    if (this.registerMarkdownPostProcessor) this.registerMarkdownPostProcessor((el, { sourcePath }) => this.dressFacts(el, sourcePath)); // the website calls it by itself
    const dress = debounce(() => this.side.dress(), 60, true);
    for (const what of ['layout-change', 'active-leaf-change', 'file-open']) this.registerEvent(workspace.on(what, dress));
    this.registerEvent(workspace.on('resize', () => { for (const leaf of workspace.getLeavesOfType(NOTE)) if (leaf.view && leaf.view.contentEl && leaf.view.contentEl.classList.contains('lore-noted')) this.side.size(leaf.view.contentEl); }));
    this.registerEvent(metadataCache.on('changed', file => this.texts.delete(file.path)));
    this.registerDomEvent(document, 'pointerover', ev => this.peek.over(ev));
    this.registerDomEvent(document, 'pointerdown', ev => { if (this.peek.box && this.peek.on && this.peek.on.contains(ev.target)) this.flight.start(this.peek.box.querySelector('img')); }, { capture: true }); // the picture in the small window
    this.registerDomEvent(document, 'click', ev => { const b = ev.target.closest && ev.target.closest('button, a'); if (b) this.flight.start(b.querySelector('img')); }, { capture: true });
    for (const what of ['pointerdown', 'keydown', 'wheel']) this.registerDomEvent(document, what, () => this.peek.close(), { passive: true });
    this.addSettingTab(new HomeSettings(this.app, this));
    this.wearGame();
    this.wearFont();
    this.wearLight();
    this.registerEvent(workspace.on('lore-pick-font', () => {
      this.app.saveLocalStorage('lore-easy', this.app.loadLocalStorage('lore-easy') ? null : true);
      this.wearFont();
    }));
    this.registerEvent(workspace.on('lore-pick-game', game => this.setGame(game)));
    this.registerEvent(this.app.workspace.on('layout-change', () => { this.tidy(); this.crown(); this.tree.dress(this.settings.tree); this.offer(); this.comeHome(); }));
    this.registerEvent(workspace.on('active-leaf-change', () => this.nameTour()));
    this.registerEvent(workspace.on('resize', () => this.sizeTop()));
    this.app.workspace.onLayoutReady(() => {
      this.tidy();
      this.crown();
      this.side.dress();
      this.tree.dress(this.settings.tree);
      this.offer();
      waitForNotes({ app: this.app, contentEl: this.app.workspace.containerEl, lineEl: null }, 0).then(() => this.guard.set());
      window.setTimeout(() => this.tidy(), 1500); // plugins that load after this one
      if (this.settings.open) this.open();
    });
  }

  /** The guide, the mini-games or one of them. '' is the home page itself. */
  async goPlay(play) {
    const view = await this.stand(VIEW);
    if (view) view.setPlay(play);
    return view;
  }

  /** The button Home always leads to the home page, also when the guide or a game was open there. */
  async open() {
    await super.open();
    const leaf = this.app.workspace.getLeavesOfType(VIEW)[0];
    if (leaf && leaf.view && leaf.view.setPlay && (!leaf.view.play || ownOf(leaf.view.play))) leaf.view.setPlay(''); // also out of a list or a search on the home page
  }

  /** Opens another plugin and starts its tour as soon as it has read the notes. */
  async tourOf(id) {
    const view = await this.stand(id);
    if (!view || !view.startTour) return;
    const ready = () => (view.data || view.index || view.cal || view.all || (view.events && view.events.length)) && !(view.aroundBtn && view.aroundBtn.disabled);
    for (let i = 0; !ready() && i < 60; i++) await new Promise(done => window.setTimeout(done, 100));
    const now = this.app.workspace.getMostRecentLeaf();
    if (ready() && !view.tour && now && now.view === view) view.startTour(); // not when the reader has gone on meanwhile
  }

  /** A new tab offers our own pages and the search, in place of the list of Obsidian (new note, new base and so on). */
  offer(on = true) {
    const { workspace, plugins } = this.app;
    const ready = [['lore-home', ICON], ...LORE].filter(([id]) => id === VIEW || !plugins || !plugins.enabledPlugins || plugins.enabledPlugins.has(id));
    const key = [lang, ...ready.map(p => p[0])].join();
    for (const leaf of workspace.getLeavesOfType('empty')) {
      const el = leaf.view && leaf.view.contentEl;
      if (!el) continue;
      const old = el.querySelector('.lh-fresh');
      if (on && old && old.dataset.key === key) continue;
      if (old) old.remove();
      el.toggleClass('lore-fresh', on);
      if (!on) continue;
      const box = el.createDiv({ cls: 'lore-home lh-fresh' });
      box.dataset.key = key;
      const list = box.createDiv({ cls: 'lh-fresh-list' });
      list.createEl('h2', { text: tr('What do you want to open?') });
      const button = (icon, text, run, cls = '') => {
        const b = list.createEl('button', { cls });
        setIcon(b.createSpan({ cls: 'lh-icon' }), icon);
        b.createSpan({ text });
        b.onclick = run;
      };
      button('search', tr('Search the lore'), () => this.search(), 'lh-fresh-search');
      for (const [id, icon] of ready) {
        button(icon, tr(SHORT[id]), () => this.openHere(id, leaf));
        if (id === VIEW) for (const [play, icon, name] of OWN.slice(0, 2)) button(icon, tr(name), () => this.openHere(VIEW, leaf, play));
      }
      button('gamepad-2', tr('Mini-games'), () => this.openHere(VIEW, leaf, 'games'));
    }
  }

  /** Opens a page in this new tab. If it is open already, goes there and closes the new tab. */
  async openHere(id, leaf, play = '') {
    const { workspace } = this.app;
    const there = workspace.getLeavesOfType(id)[0];
    if (there) {
      await workspace.revealLeaf(there);
      if (workspace.setActiveLeaf) workspace.setActiveLeaf(there, { focus: true }); // to show a tab is not yet to work in it
      leaf.detach();
    } else await leaf.setViewState({ type: id, active: true });
    const { view } = there || leaf;
    if (id === VIEW && view.setPlay) view.setPlay(play);
  }

  /** After the last tab is closed Obsidian leaves one empty tab. Home takes its place. */
  comeHome() {
    window.clearTimeout(this.homeTimer);
    const { workspace } = this.app;
    if (!this.settings.open || !workspace.layoutReady || !workspace.iterateAllLeaves) return; // the website has no tabs
    this.homeTimer = window.setTimeout(() => { // a moment later, so that a tab on its way to a note is left alone
      const tabs = [];
      workspace.iterateAllLeaves(leaf => { if (leaf.getRoot() === workspace.rootSplit) tabs.push(leaf); });
      if (tabs.length && tabs.every(leaf => leaf.view.getViewType() === 'empty')) tabs[0].setViewState({ type: VIEW, active: true });
    }, 50);
  }

  onunload() {
    window.clearTimeout(this.homeTimer);
    this.offer(false);
    this.tidy(false);
    this.crown(false);
    this.wearGame(false);
    this.wearFont(false);
    this.wearLight(false);
    this.guard.set(false);
    this.side.dress(false);
    this.tree.dress(false);
    this.peek.close();
    for (const row of this.rows.keys()) row.remove();
    for (const b of this.app.workspace.containerEl.ownerDocument.querySelectorAll('.lore-fact-do, .lore-split')) b.remove();
  }

  speak(code) {
    super.speak(code);
    this.refresh();
    if (this.topEl) this.topEl.remove();
    this.crown();
    this.side.dress();
    this.tree.speak();
    this.offer();
    this.guard.set(); // the doors over spoilers say their words in the new language
    const doc = this.app.workspace.containerEl.ownerDocument;
    for (const old of [...doc.querySelectorAll('li .lore-split')]) { // and so do the two versions under a disagreement in a note
      const li = old.closest('li');
      old.remove();
      if (li && li.parentElement) this.dressSplits(li.parentElement, '');
    }
    for (const b of this.app.workspace.containerEl.ownerDocument.querySelectorAll('.lore-fact-do')) b.setAttribute('aria-label', tr('Fact {0}: copy or correct', b.dataset.fact));
  }

  /** The notes in other languages, in Obsidian: { the path of the English note: { ru: the path of the Russian one } }. */
  tongues() {
    if (!this.tongues_) {
      const { metadataCache: mc, vault } = this.app, all = this.tongues_ = new Map();
      for (const f of vault.getMarkdownFiles()) {
        if (!f.path.startsWith('Translations/')) continue;
        const fm = (mc.getFileCache(f) || {}).frontmatter || {}, to = mc.getFirstLinkpathDest(linksIn(asText(fm.of))[0] || '', f.path);
        if (to) all.set(to.path, { ...all.get(to.path), [asText(fm.lang)]: f.path });
      }
    }
    return this.tongues_;
  }

  /** The English note behind a path: a translation stands for it. */
  englishOf(path) {
    if (!path.startsWith('Translations/')) return path;
    for (const [english, all] of this.tongues()) if (Object.values(all).includes(path)) return english;
    return path;
  }

  async textOf(path) {
    if (!this.texts.has(path)) { const file = this.app.vault.getFileByPath(path); this.texts.set(path, file ? await this.app.vault.cachedRead(file) : ''); }
    return this.texts.get(path);
  }

  /** How many events the life of a character has on the timeline (of the chosen game), when that is enough to play it. Else 0. */
  lifeOf(path) {
    if (!this.lives_) {
      const { metadataCache: mc } = this.app, count = this.lives_ = new Map();
      const shown = new Set(ofGame(this.app, this.app.vault.getMarkdownFiles().filter(f => /^Events\//.test(f.path))).map(f => f.path));
      for (const n of this.known()) {
        if (n.type !== 'event' || !shown.has(n.path) || asText(n.fm.sort_year) === '') continue;
        for (const to of new Set(linksIn(asText(n.fm.who)).map(link => mc.getFirstLinkpathDest(link, n.path)).filter(Boolean).map(f => f.path))) count.set(to, (count.get(to) || 0) + 1);
      }
    }
    const events = this.lives_.get(path) || 0;
    return events >= 2 ? events : 0;
  }

  /** The notes about a disagreement of the sources on this one. The open ones come first. */
  splitsOf(path) {
    const { metadataCache: mc } = this.app;
    const about = n => linksIn(asText(n.fm.about)).some(link => { const f = mc.getFirstLinkpathDest(link, n.path); return f && f.path === path; });
    return this.known().filter(n => n.type === 'conflict' && about(n)).sort((a, b) => (asText(b.fm.ruling) === 'open') - (asText(a.fm.ruling) === 'open') || (asText(b.fm.severity) === 'major') - (asText(a.fm.severity) === 'major') || byName(a.name, b.name));
  }

  /** One question that splits into two versions, side by side where there is room. */
  drawSplit(parent, note) {
    const { fm } = note, box = parent.createDiv({ cls: 'lore-split' });
    const ways = box.createDiv({ cls: 'lore-split-ways' });
    for (const [name, text, source] of [[tr('Version A'), fm.version_a, fm.source_a], [tr('Version B'), fm.version_b, fm.source_b]]) {
      const way = ways.createDiv({ cls: 'lore-split-way' });
      way.createEl('strong', { text: name });
      way.createDiv({ text: plainText(text) });
      const work = workOf(source) || (/wiki|fandom/i.test(asText(source)) ? tr('Told by a wiki or the press') : '');
      if (work) way.createDiv({ cls: 'lore-split-from', text: work });
    }
    const answer = plainText(fm.official_answer);
    if (answer && !/^none\b/i.test(answer)) box.createEl('p', { text: tr('Official answer: {0}', answer) });
    if (asText(fm.ruling) === 'open') box.createEl('button', { cls: 'lore-split-go', text: tr('Compare them in Lore Mysteries') }).onclick = () => this.jump('lore-mysteries', note.path);
    else box.createEl('p', { text: tr('We know why they differ. The note of this question explains it.') });
    return box;
  }

  /** In a note, a list of such disagreements shows both versions under each name. */
  dressSplits(el, path) {
    if (/^Conflicts\//.test(path)) return;
    for (const li of el.querySelectorAll('li')) {
      const a = li.querySelector('a.internal-link');
      if (!a || a.parentElement !== li || !li.textContent.trim().startsWith(a.textContent.trim()) || li.querySelector('.lore-split')) continue;
      const file = this.app.metadataCache.getFirstLinkpathDest(a.dataset.lore || a.dataset.href || '', path);
      const note = file && /^Conflicts\//.test(file.path) && this.known().find(n => n.path === file.path);
      if (note && asText(note.fm.version_a) && asText(note.fm.version_b)) this.drawSplit(li, note);
    }
  }

  /* ---- the facts: found by their words, copied with a link, corrected with a form ---- */

  /** Reads all facts once. The website has them in one small file; in Obsidian they come from the notes. */
  readFacts() {
    if (this.facts_) return Promise.resolve(this.facts_);
    if (!this.reading) {
      const run = this.reading = (async () => {
        const { website, metadataCache: mc } = this.app, notes = this.known();
        const texts = website && website.facts ? await website.facts() : await Promise.all(notes.filter(searchable).map(async n => [n.path, await this.textOf(n.path)]));
        const all = indexFacts(notes, texts, (link, from) => { const f = mc.getFirstLinkpathDest(link, from); return f ? f.path : ''; });
        if (this.reading === run) { this.facts_ = all; this.reading = null; }
        return all;
      })();
      run.catch(() => { if (this.reading === run) this.reading = null; });
    }
    return this.reading;
  }

  /** A text with the looked-for words made stronger. */
  mark(el, text, words) {
    for (const [part, on] of marked(text, words)) if (on) el.createEl('mark', { cls: 'lore-hit', text: part }); else el.appendText(part);
  }

  /** When, how sure, and from which work. */
  factLine(el, fact) {
    const work = workOf(fact.source), when = plainText(saySo(fact.when));
    el.createSpan({ cls: 'lore-sure is-' + fact.status, text: tr(fact.status === 'official' ? 'Official' : fact.status === 'staff' ? 'Said by the staff' : 'Reported') });
    for (const text of [when, work]) if (text) el.createSpan({ cls: 'lore-fact-bit', text: text.length > 90 ? text.slice(0, 88) + '…' : text });
  }

  /** The reader knows what a fact is missing: Lore Report takes it up with the note and the fact chosen, and asks where we can check it. Without that plugin our form opens. */
  async reportFact(path, fact, gap = '') {
    const plugins = this.app.plugins, on = !plugins || !plugins.enabledPlugins || plugins.enabledPlugins.has('lore-report');
    const view = on ? await this.stand('lore-report') : null;
    if (!view) return void window.open(factUrl(this.callFile(path), fact, gap), '_blank', 'noopener');
    view.show(`fact/${fact.n}/${gap}/${path}`);
    this.refresh();
  }

  /** The small button of a fact: copy it, or tell us that it is wrong or that you know what is missing. */
  factButton(el, path, fact) {
    const b = el.createEl('button', { cls: 'lore-fact-do', attr: { 'aria-label': tr('Fact {0}: copy or correct', fact.n), 'data-fact': fact.n } });
    setIcon(b, 'ellipsis');
    b.onclick = ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const name = this.callFile(path), menu = new Menu();
      const send = gap => () => gap ? this.reportFact(path, fact, gap) : window.open(factUrl(name, fact, ''), '_blank', 'noopener'); // a mistake stays one click; something new needs a place to check
      menu.addItem(i => i.setTitle(tr('Copy this fact')).setIcon('copy').onClick(() => this.copyFact(path, fact)));
      menu.addItem(i => i.setTitle(tr('Share this fact')).setIcon('share-2').onClick(() => this.share(factSpot({ ...fact, path }), name, { path, n: fact.n })));
      menu.addItem(i => i.setTitle(tr('Report a mistake')).setIcon('flag').onClick(send('')));
      for (const [gap, title] of [['why', 'I know the reason'], ['when', 'I know the date'], ['who', 'I know the person']]) if (isGap(fact[gap])) menu.addItem(i => i.setTitle(tr(title)).setIcon('message-circle').onClick(send(gap)));
      const r = b.getBoundingClientRect();
      menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
    };
    return b;
  }

  /** The words, whose fact it is, how sure it is, the work and a link to it. */
  copyFact(path, fact) {
    return this.copy(`${plainText(fact.what)} (${tr('{0}, fact {1}', this.callFile(path), fact.n)}. ${sureOf(fact)}) ${this.linkTo(factSpot({ ...fact, path }))}`, text => new Notice(text), tr('The fact is copied, with a link to it.'));
  }

  /** Puts the small button into each row of a table of facts. The note itself is not changed. */
  dressFacts(el, path) {
    this.dressSplits(el, path);
    for (const [row, fact, cell] of this.factCells(el, path)) if (!row.querySelector('.lore-fact-do')) { cell.append(' '); this.factButton(cell, path, fact); }
  }

  /** The rows of the tables of facts on the screen: [row, fact, the cell with its words]. */
  factCells(el) {
    const out = [];
    for (const table of el.querySelectorAll('table')) {
      const said = el => el.dataset && el.dataset.said || el.textContent.trim(); // in a translated note: the English behind it
      const head = [...table.querySelectorAll('thead th')].map(said);
      const at = ['#', 'What', 'Who', 'Why', 'When', 'Status', 'Source'].map(name => head.indexOf(name));
      if (at.includes(-1)) continue;
      for (const row of table.querySelectorAll('tbody tr')) {
        const cells = [...row.children], fact = Object.fromEntries(FACT.map((name, i) => [name, cells[at[i]] ? name === 'what' ? cells[at[i]].textContent.trim() : said(cells[at[i]]) : '']));
        const cell = cells[at[1]], own = cell && cell.children.length === 1 && cell.firstElementChild.tagName === 'SPAN' ? cell.firstElementChild : cell;
        if (own && /^\d+$/.test(fact.n)) out.push([row, fact, own]);
      }
    }
    return out;
  }

  /** Opens the note and shows where this fact stands. Obsidian draws a long note bit by bit, so it may take a moment. */
  async showFact(path, n) {
    const { workspace } = this.app;
    await workspace.openLinkText(path + '#Facts', '', 'tab');
    for (let i = 0; i < 40; i++) {
      const leaf = workspace.getMostRecentLeaf(), { view } = leaf || {};
      if (view && view.file && view.file.path === path && view.contentEl) {
        const seek = () => this.factCells(view.contentEl).find(([row, fact]) => fact.n === String(n) && row.getClientRects().length); // Obsidian keeps a hidden second copy of the note
        const found = seek();
        if (found) {
          for (const old of view.contentEl.querySelectorAll('.lore-fact-here')) old.classList.remove('lore-fact-here');
          this.hold(found[0], seek);
          return true;
        }
      }
      await new Promise(done => window.setTimeout(done, 75));
    }
    return false;
  }

  /** Keeps a row in the middle while the pictures above it are loading, until the reader moves the page. */
  hold(row, seek) {
    const doc = row.ownerDocument, ways = ['wheel', 'pointerdown', 'keydown', 'touchstart'];
    let free = false, turns = 16;
    const let_go = () => { free = true; for (const way of ways) doc.removeEventListener(way, let_go, true); };
    for (const way of ways) doc.addEventListener(way, let_go, { capture: true, passive: true });
    let last = null;
    row.classList.add('lore-fact-here');
    const step = () => {
      if (free) return;
      if (!turns--) return let_go();
      if (!row.isConnected) { // Obsidian has drawn this part again
        const again = seek();
        if (!again) { window.setTimeout(step, 125); return; }
        row = again[0];
        row.classList.add('lore-fact-here');
        last = null;
      }
      const { top } = row.getBoundingClientRect();
      if (last === null || Math.abs(top - last) > 4) { row.scrollIntoView({ block: 'center' }); last = row.getBoundingClientRect().top; }
      window.setTimeout(step, 125);
    };
    step();
  }

  /* ---- one search for everything ---- */

  search() { new SearchBox(this).open(); }

  /** All notes with their names. Kept until something changes. */
  known() {
    if (!this.all_) {
      const { metadataCache: mc, vault } = this.app;
      this.all_ = toFind(vault.getMarkdownFiles().filter(f => !/^(Templates|docs|Translations)\//.test(f.path)).map(f => ({ path: f.path, name: baseName(f.path), fm: (mc.getFileCache(f) || {}).frontmatter || {} })), mc.resolvedLinks);
    }
    return this.all_;
  }

  /* ---- the buttons at the top of the window: the search, the tour of the open page, and light or dark ---- */

  /**
   * Puts them at the right end of the row of tabs, and styles.css hides the ones inside the pages. Where there is no such
   * row, as on a phone or in a window of its own, nothing happens and the pages keep their buttons.
   */
  crown(on = true) {
    const { containerEl } = this.app.workspace;
    const bars = on && !Platform.isMobile ? containerEl.querySelectorAll('.mod-root .workspace-tabs.mod-top .workspace-tab-header-container') : [];
    const bar = bars[bars.length - 1]; // with a split screen the one on the right
    containerEl.ownerDocument.body.classList.toggle('lore-top', !!bar);
    if (!bar) { if (this.topEl) this.topEl.remove(); this.topEl = null; return; }
    if (!this.topEl || !this.topEl.isConnected || this.topEl.parentElement !== bar) {
      if (this.topEl) this.topEl.remove();
      const box = this.topEl = bar.createDiv({ cls: 'lore-topbar' });
      const look = box.createEl('button', { cls: 'lore-top-search', attr: { 'aria-label': tr('Search the lore') } });
      setIcon(look.createSpan({ cls: 'lore-top-icon' }), 'search');
      look.createSpan({ cls: 'lore-top-text', text: tr('Search the lore') });
      look.onclick = () => this.search();
      const games = this.gameEl = box.createEl('select', { cls: 'lore-top-game', attr: { 'aria-label': tr('Which game') } });
      for (const one of ['', ...GAMES]) games.createEl('option', { value: one, text: one || tr('All games') });
      games.value = chosenGame(this.app);
      games.onchange = () => this.setGame(games.value);
      box.prepend(games);
      const around = this.tourBtn = box.createEl('button', { cls: 'lore-top-tour' });
      setIcon(around.createSpan({ cls: 'lore-top-icon' }), 'help-circle');
      around.createSpan({ cls: 'lore-top-text', text: tr('Show me around') });
      around.onclick = () => { const stop = this.runningTour(); if (stop) stop(); else this.tourHere(); };
      themeButton(box, this.app, 'lore-top-theme');
      const list = bar.querySelector('.workspace-tab-header-tab-list');
      if (list) list.before(box);
    }
    this.nameTour();
    this.sizeTop();
  }

  /** The page the reader looks at, if it has a tour. */
  pageWithTour() {
    const leaf = this.app.workspace.getMostRecentLeaf();
    return leaf && leaf.view && leaf.view.startTour ? leaf.view : null;
  }

  /** The way to stop the tour that runs on the page in front, or null. */
  runningTour() {
    const leaf = this.app.workspace.getMostRecentLeaf(), view = leaf && leaf.view, { touring } = this.side;
    if (view && view.tour && view.endTour) return () => view.endTour();
    return view && touring && touring.el === view.contentEl && touring.over.isConnected ? touring.stop : null;
  }

  /** The button starts the tour of the page, and stops it while it runs. */
  nameTour() {
    if (!this.topEl) return;
    const runs = !!this.runningTour();
    if (this.tourBtn.classList.contains('is-running') !== runs) {
      this.tourBtn.toggleClass('is-running', runs);
      setIcon(this.tourBtn.querySelector('.lore-top-icon'), runs ? 'x' : 'help-circle');
      this.tourBtn.querySelector('.lore-top-text').setText(tr(runs ? 'Stop the tour' : 'Show me around'));
    }
    if (runs) return this.tourBtn.setAttr('aria-label', tr('Stop the tour'));
    const view = this.pageWithTour();
    const leaf = this.app.workspace.getMostRecentLeaf(), file = leaf && leaf.view && leaf.view.contentEl && leaf.view.contentEl.classList.contains('lore-noted') && leaf.view.file;
    this.tourBtn.setAttr('aria-label', tr('A short tour of {0}', view ? view.getDisplayText() : file ? file.basename : tr('Home')));
  }

  /** Little room: the tabs matter more than the words on the button. */
  sizeTop() { if (this.topEl) this.topEl.toggleClass('is-tight', this.topEl.parentElement.clientWidth < 760); }

  /** The tour of the open page: a lore page, a note with its card, or else the home page. */
  async tourHere() {
    const leaf = this.app.workspace.getMostRecentLeaf();
    if (leaf && leaf.view && leaf.view.contentEl && leaf.view.contentEl.classList.contains('lore-noted')) return this.side.startTour(leaf.view);
    let view = this.pageWithTour();
    if (!view) {
      view = await this.stand(VIEW);
      for (let i = 0; view && !view.data && i < 60; i++) await new Promise(done => window.setTimeout(done, 100));
    }
    if (view && !view.tour && !(view.aroundBtn && view.aroundBtn.disabled)) view.startTour();
  }

  /* ---- bookmarks: only in data.json of this plugin, on this computer ---- */

  isMarked(path) { return this.marks.some(m => m.path === path); }

  toggleMark(path) {
    this.marks = this.isMarked(path) ? this.marks.filter(m => m.path !== path) : [{ path, name: baseName(path) }, ...this.marks];
    this.keepMarks();
  }

  async keepMarks() {
    this.showMarks();
    await this.saveData({ bookmarks: this.marks });
  }

  /** The file was changed from outside, for example by a sync. */
  async onExternalSettingsChange() {
    this.marks = readMarks(await this.loadData());
    this.showMarks();
  }

  showMarks() {
    this.refresh();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view.data && !leaf.view.tour) leaf.view.draw(true);
  }

  /** The address of a spot in the online version. */
  linkTo(spot) { return ((this.app.website && this.app.website.base) || SITE) + '#' + spot.split('/').map(encodeURIComponent).join('/').replaceAll('%3A', ':'); }

  /** Opens the window to share a link, a picture or a text. `about`: see ShareBox. */
  async share(spot, title, about) {
    const box = new ShareBox(this, spot, title.replace(/ \(quest\)$/, ''), about);
    await box.load();
    box.open();
  }

  /** Copies words, or shows them to copy by hand. `told` says that it worked. */
  async copy(text, told, done) {
    try { await navigator.clipboard.writeText(text); told(done); } catch { new LinkBox(this.app, text).open(); } // copying is not allowed here
  }

  /* ---- jumps between the lore plugins ---- */

  placesOf(path) {
    if (!this.seen) {
      const { metadataCache: mc, vault } = this.app;
      const notes = vault.getMarkdownFiles().filter(f => !/^(Templates|docs|Translations)\//.test(f.path)).map(f => ({ path: f.path, fm: (mc.getFileCache(f) || {}).frontmatter || {} })).filter(n => n.fm.type);
      this.seen = buildPlaces(notes, mc.resolvedLinks, name => { const f = mc.getFirstLinkpathDest(name, ''); return f ? f.path : ''; });
    }
    return this.seen(path);
  }

  /** A card of a lore plugin asks for its row. `only`: a small row in a list, without the way back and the bookmark. */
  drawRow(at) {
    for (const row of this.rows.keys()) if (!row.isConnected) this.rows.delete(row);
    const row = at.el.createDiv({ cls: 'lore-row' });
    if (!at.only) this.now[at.view] = at.key;
    this.rows.set(row, at);
    this.fillRow(row, at);
  }

  fillRow(row, at) {
    row.empty();
    const button = (icon, text, act, cls = '') => {
      const b = row.createEl('button', { cls });
      setIcon(b.createSpan({ cls: 'lore-row-icon', attr: { 'aria-hidden': 'true' } }), icon);
      b.createSpan({ text });
      b.onclick = act;
      return b;
    };
    const last = this.trail[this.trail.length - 1];
    if (!at.only && last && last.to === at.view) button('undo-2', last.view === VIEW ? tr('Back to the home page') : last.view === NOTE ? tr('Back to {0}', this.nameOf(last)) : tr('Back to {0} ({1})', this.nameOf(last), tr(SHORT[last.view])), () => this.goBack(), 'lore-row-back');
    const places = this.placesOf(at.path).filter(([id]) => id !== at.view && (!at.only || at.only.includes(id)));
    if (places.length) row.createSpan({ cls: 'lore-row-name', text: tr('See it in') });
    for (const [id, count] of places) button(LORE.find(p => p[0] === id)[1], tr(SHORT[id]) + (count ? ` (${count})` : ''), () => this.jump(id, at.path, at));
    if (!at.only && at.path && places.length) {
      const on = this.isMarked(at.path);
      button('bookmark', tr(on ? 'Bookmarked' : 'Bookmark'), () => { this.toggleMark(at.path); const b = row.querySelector('.lore-row-mark'); if (b) b.focus(); }, 'lore-row-mark' + (on ? ' is-on' : '')).setAttr('aria-pressed', String(on));
    }
    const spot = at.only ? '' : spotOf(at);
    if (spot) button('share-2', tr('Share'), () => this.share(spot, at.path ? this.callFile(at.path) : at.label || tr(SHORT[at.view]), { path: at.path }));
    const plugins = this.app.plugins;
    if (!at.only && at.path && at.view !== 'lore-report' && (!plugins || !plugins.enabledPlugins || plugins.enabledPlugins.has('lore-report'))) button('message-square-plus', tr('Report'), () => this.jump('lore-report', at.path, at), 'lore-row-report');
    row.toggleClass('is-empty', !row.children.length);
  }

  /** The name in the language of now: the reader may have changed it since the jump. */
  nameOf({ key, label }) {
    const file = this.app.vault.getFileByPath(key);
    return file && localName((this.app.metadataCache.getFileCache(file) || {}).frontmatter || {}) || label;
  }

  refresh() {
    for (const [row, at] of this.rows) row.isConnected ? this.fillRow(row, at) : this.rows.delete(row);
  }

  /** Opens a plugin and waits until it stands there. Nothing is left behind when it is switched off. */
  async stand(id) {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(id)[0];
    const fresh = !leaf;
    if (fresh) {
      leaf = workspace.getLeaf('tab');
      await leaf.setViewState({ type: id, active: true });
    }
    if (leaf.loadIfDeferred) await leaf.loadIfDeferred(); // a tab in the background is only built when it is needed
    if (!leaf.view || !leaf.view.show) {
      if (fresh) leaf.detach();
      new Notice(tr('{0} is switched off. Switch it on in Settings > Community plugins.', LORE.find(p => p[0] === id) ? tr(LORE.find(p => p[0] === id)[2]) : tr('Home')));
      return null;
    }
    await workspace.revealLeaf(leaf);
    if (workspace.setActiveLeaf) workspace.setActiveLeaf(leaf, { focus: true }); // to show a tab is not yet to work in it
    return leaf.view;
  }

  /** Goes to the same thing in another plugin and remembers where the reader was. */
  /* ---- one game, or all of them: every lore plugin listens ---- */

  setGame(game) {
    if (game === chosenGame(this.app) && game === this.worn) return;
    this.app.saveLocalStorage('lore-game', game || null);
    this.lives_ = null; // the timeline shows only the events of this game
    this.wearGame();
    this.side.dress();
    this.app.workspace.trigger('lore-game', game);
  }

  /** How far the reader has watched the series: 0 to 5, or NOW for everything. */
  setWatched(at) {
    this.app.saveLocalStorage('lore-watched', at === NOW ? null : { at }); // in a box: Obsidian forgets a plain 0, and "Not started" would show everything
    this.guard.open.clear();
    this.guard.set();
    this.side.dress();
    this.sayReading();
  }

  setLight(on) {
    this.app.saveLocalStorage('lore-light', on ? true : null);
    this.wearLight();
  }

  /** The light mode: styles.css takes the movements away, and the plugins ask isCalm before they move something themselves. */
  wearLight(on = true) {
    const { workspace } = this.app;
    workspace.containerEl.ownerDocument.body.classList.toggle('lore-light', on && !!this.app.loadLocalStorage('lore-light'));
    this.sayReading();
    workspace.trigger('lore-light');
  }

  sayReading() { for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) if (leaf.view && leaf.view.sayReading) leaf.view.sayReading(); }

  /** The look of the game. Without a game nothing is changed. */
  wearGame(on = true) {
    const { classList } = this.app.workspace.containerEl.ownerDocument.body;
    const game = this.worn = on ? chosenGame(this.app) : '';
    for (const one of GAMES) classList.toggle('lore-game-' + one.toLowerCase(), one === game);
    if (this.gameEl) this.gameEl.value = game;
  }

  /**
   * OpenDyslexic for every text of the window. The files are read only when somebody wants them. Its Russian letters
   * differ in size and weight inside one word, and its © is too small for our credits. Russian gets Andika, made for people who learn to read, and © the next font in the list.
   */
  async wearFont(on = true) {
    const { workspace, vault } = this.app;
    const doc = workspace.containerEl.ownerDocument;
    const easy = on && !!this.app.loadLocalStorage('lore-easy');
    doc.body.classList.toggle('lore-can-easy', on);
    for (const b of doc.querySelectorAll('.lore-easy-button')) b.setAttribute('aria-pressed', String(easy));
    try {
      if (easy && !this.fontEl) {
        const urls = [];
        for (const one of ['OpenDyslexic-Regular', 'OpenDyslexic-Bold', 'andika-cyrillic-400-normal', 'andika-cyrillic-700-normal']) urls.push(URL.createObjectURL(new Blob([await vault.adapter.readBinary(`${this.manifest.dir}/fonts/${one}.woff2`)], { type: 'font/woff2' })));
        if (!this.fontEl) this.fontEl = doc.head.createEl('style', { text: [0, 1].map(i => {
          const face = `font-family: "Lore Easy"; font-weight: ${i ? '600 900' : '100 599'}; font-display: swap;`;
          return `@font-face { ${face} src: url(${urls[i]}) format("woff2"); size-adjust: 88%; ascent-override: 104%; descent-override: 28%; line-gap-override: 0%; unicode-range: U+0-A8, U+AA-3FF, U+530-10FFFF; }
@font-face { ${face} src: url(${urls[i + 2]}) format("woff2"); size-adjust: 104%; ascent-override: 88%; descent-override: 24%; line-gap-override: 0%; unicode-range: U+400-52F; }`;
        }).join('\n') });
        await Promise.all(['16px', '700 16px'].map(size => doc.fonts.load(`${size} "Lore Easy"`, 'aж')));
      }
    } catch (e) {
      console.error('Lore Home: the font could not be read', e);
      if (easy) { new Notice(tr('The font could not be loaded.')); this.app.saveLocalStorage('lore-easy', null); return this.wearFont(); }
    }
    doc.body.classList.toggle('lore-easy', on && !!this.app.loadLocalStorage('lore-easy')); // it may have been switched back while loading
    if (!on) { if (this.fontEl) this.fontEl.remove(); this.fontEl = null; return; }
    if (this.topEl) this.sizeTop();
    workspace.trigger('lore-font');
  }

  /** A way to a note of another game must not end at an empty page. */
  allFor(key) {
    const game = chosenGame(this.app);
    if (!game || !this.app.vault.getFileByPath) return;
    for (const path of String(key).replace(/^[a-z]+:/, '').split('\n')) { // "way:" and "play:" stand before a path, and a way has two of them
      const file = this.app.vault.getFileByPath(path);
      if (!file || gamesOf(this.app, file).includes(game)) continue;
      this.setGame('');
      new Notice(tr('All games are shown again, because {0} does not belong to {1}.', this.callFile(path), game));
      return;
    }
  }

  callFile(path) { const file = this.app.vault.getFileByPath(path); return file && localName((this.app.metadataCache.getFileCache(file) || {}).frontmatter || {}) || baseName(path); }

  async jump(id, path, from = null) {
    const view = await this.stand(id);
    if (!view) return;
    this.allFor(path);
    if (from) this.trail = [...this.trail, { view: from.view, key: from.key, label: from.label || baseName(path), to: id }].slice(-30);
    view.show(path);
    this.refresh();
  }

  async goBack() {
    const last = this.trail.pop();
    if (!last) return;
    if (last.view === NOTE) { // the tab where the note still stands, or a new one
      const leaf = this.app.workspace.getLeavesOfType(NOTE).find(l => l.view && l.view.file && l.view.file.path === last.key);
      if (leaf) { this.app.workspace.revealLeaf(leaf); if (this.app.workspace.setActiveLeaf) this.app.workspace.setActiveLeaf(leaf, { focus: true }); }
      else this.app.workspace.openLinkText(last.key, '', 'tab');
      return this.refresh();
    }
    const view = await this.stand(last.view);
    this.allFor(last.key);
    if (view && this.now[last.view] !== last.key) view.show(last.key); // otherwise the screen is still as the reader left it
    this.refresh();
  }

  change(key, on) {
    this.settings[key] = on;
    if (this.app.saveLocalStorage) this.app.saveLocalStorage('lore-home-settings', this.settings);
    this.tidy();
    this.tree.dress(this.settings.tree);
  }

  /** Puts a sign on each button, and styles.css hides them. The own list of Obsidian is left alone. */
  tidy(on = this.settings.tidy) {
    const ribbon = this.app.workspace.leftRibbon;
    for (const { id, buttonEl } of (ribbon && ribbon.items) || []) {
      if (!buttonEl) continue;
      const place = this.ownButtons.get(buttonEl) || placeOf(id);
      buttonEl.classList.toggle('lore-spare', on && place === null);
      buttonEl.style.order = on && place !== null ? String(place) : '';
      buttonEl.classList.toggle('lore-apart', on && place === placeOf(LAST)); // the command palette, a little apart from the lore pages
      buttonEl.classList.toggle('lore-corner', on && place === APART); // Lore Report, down in the corner
      buttonEl.classList.toggle('lore-warn', place === APART);
      buttonEl.classList.toggle('lore-first', place === 1); // the way home is green
    }
  }
}

module.exports = LoreHome;
module.exports.logic = logic;

});
