loreSite.plugin('lore-report', (require, module) => {
'use strict';
/*
 * Lore Report for the KrosmozLorePoint vault.
 *
 * Leads a reader step by step to a good report for the project on GitHub: what is wrong, what is new, a question, or a
 * translation. The reader picks from lists that are read live from the notes. This plugin sends nothing and never goes
 * online: its last button opens the project's own form on GitHub with the text filled in, and the reader sends it there.
 * Without a GitHub account the reader makes a file of the report and sends it in a chat.
 * It never changes a note. What was typed is kept on this device only, until the report is sent.
 */
const obsidian = require('obsidian');
const { Plugin, ItemView, debounce, setIcon } = obsidian;

const VIEW = 'lore-report';
const ICON = 'message-square-plus';
const OPEN = 'Open lore report';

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
  'Open lore report': ['Ouvrir « Nous écrire »', 'Открыть «Написать нам»'],
  'Lore report': ['Nous écrire', 'Написать нам'],
  'Find a way to help': ['Chercher une façon d\'aider', 'Чем вы хотите помочь?'],
  'Start again': ['Recommencer', 'Начать заново'],
  'What do you want to tell us?': ['Que voulez-vous nous dire ?', 'О чём вы хотите рассказать?'],
  'Pick the card that fits best. Nothing is sent until you press the button on GitHub yourself.': ['Choisissez la carte qui convient le mieux. Rien n\'est envoyé tant que vous n\'appuyez pas vous-même sur le bouton sur GitHub.', 'Выберите подходящую карточку. Ничего не отправится, пока вы сами не нажмёте кнопку на GitHub.'],
  'For example:': ['Par exemple :', 'Например:'],
  'No way to help fits these words.': ['Aucune façon d\'aider ne correspond à ces mots.', 'По этим словам ничего не нашлось.'],
  'Show all thirteen': ['Afficher les treize', 'Показать все тринадцать'],
  'Throw it away': ['Le jeter', 'Удалить черновик'],
  'This note could not be read. Check the internet connection.': ['Cette note n\'a pas pu être lue. Vérifiez la connexion internet.', 'Не удалось прочитать эту заметку. Проверьте подключение к интернету.'],
  'No line is chosen to send. Tick a section, or go back and translate a line.': ['Aucune ligne à envoyer. Cochez une section, ou revenez traduire une ligne.', 'Нет строк для отправки. Отметьте раздел или вернитесь и переведите строку.'],
  'This device does not keep what you type here. Copy your text before you leave the page.': ['Cet appareil ne garde pas ce que vous tapez ici. Copiez votre texte avant de quitter la page.', 'Это устройство не сохраняет набранный здесь текст. Скопируйте его, прежде чем уйти со страницы.'],
  'Go on with {0}': ['Continuer : {0}', 'Продолжить: {0}'],
  'You started this and did not send it yet.': ['Vous avez commencé ceci sans l\'envoyer.', 'Вы начали это обращение и ещё не отправили его.'],
  'Something is wrong': ['Quelque chose ne va pas', 'Что-то не так'],
  'I know something new': ['Je sais quelque chose de nouveau', 'Я знаю что-то новое'],
  'A question': ['Une question', 'Вопрос'],
  'A translation': ['Une traduction', 'Перевод'],
  'A fact is wrong': ['Un fait est faux', 'В факте ошибка'],
  'A note says something that a game, an episode or a book tells differently.': ['Une note dit une chose qu\'un jeu, un épisode ou un livre raconte autrement.', 'В заметке сказано одно, а в игре, серии или книге — другое.'],
  'Nox, fact 5 says he was born about 750. Episode X gives another age.': ['Nox, fait 5 : la note dit qu\'il est né vers 750. L\'épisode X donne un autre âge.', 'Нокс, факт 5: в заметке сказано, что он родился около 750 года. В серии X возраст другой.'],
  'A source is weak': ['Une source est peu fiable', 'Ненадёжный источник'],
  'A source is unreliable, or does not say what the note claims.': ['Une source n\'est pas fiable, ou ne dit pas ce que la note affirme.', 'Источнику нельзя доверять, или в нём нет того, что сказано в заметке.'],
  'This page says it happened in season 2, but gives no episode. The episode I watched shows something else.': ['Cette page dit que cela se passe dans la saison 2, sans citer d\'épisode. L\'épisode que j\'ai vu montre autre chose.', 'На этой странице сказано, что это было во втором сезоне, но серия не указана. В самой серии показано другое.'],
  'Which source?': ['Quelle source ?', 'Какой источник?'],
  'Its name or a link.': ['Son nom ou un lien.', 'Название или ссылка.'],
  'Leave empty if it is about this source everywhere.': ['Laissez vide si cela concerne cette source partout.', 'Оставьте пустым, если речь об этом источнике в целом.'],
  'What is wrong with it?': ['Quel est le problème ?', 'Что с ним не так?'],
  'It is not believable': ['Elle n\'est pas crédible', 'Он не вызывает доверия'],
  'It does not say this': ['Elle ne dit pas cela', 'В нём этого нет'],
  'It gives no source of its own': ['Elle ne cite aucune source', 'Он сам не указывает источников'],
  'It has many mistakes': ['Elle contient beaucoup d\'erreurs', 'В нём много ошибок'],
  'It copies another site': ['Elle copie un autre site', 'Он копирует другой сайт'],
  'It shows a fan theory as a fact': ['Elle présente une théorie de fan comme un fait', 'Теория фанатов выдана за факт'],
  'It was made by AI without checking': ['Elle a été écrite par une IA sans vérification', 'Текст создан ИИ, и его никто не проверил'],
  'Something else': ['Autre chose', 'Другое'],
  'Show us an example': ['Donnez-nous un exemple', 'Приведите пример'],
  'What does the source say, and what shows that it is wrong? Judge the information, not the people behind it.': ['Que dit la source, et qu\'est-ce qui montre que c\'est faux ? Jugez l\'information, pas les personnes.', 'Что сказано в источнике и почему это неверно? Оценивайте сведения, а не людей.'],
  'What should we do?': ['Que devons-nous faire ?', 'Что нам сделать?'],
  'Find a better source': ['Trouver une meilleure source', 'Найти источник получше'],
  'Remove it from this fact': ['La retirer de ce fait', 'Убрать его из этого факта'],
  'Stop using it from now on': ['Ne plus l\'utiliser à l\'avenir', 'Больше на него не ссылаться'],
  'Remove everything that comes from it': ['Retirer tout ce qui vient d\'elle', 'Удалить всё, что взято из него'],
  'Do you know a better source?': ['Connaissez-vous une meilleure source ?', 'Знаете источник получше?'],
  'This is a request, not a vote. We check the source first and then decide. A fact can stay if a better source is found.': ['C\'est une demande, pas un vote. Nous vérifions d\'abord la source, puis nous décidons. Un fait peut rester si une meilleure source est trouvée.', 'Это просьба, а не голосование. Сначала мы проверим источник, потом решим. Если найдётся источник получше, факт может остаться.'],
  'Source': ['Source', 'Источник'],
  'What is wrong with it': ['Le problème', 'Что с ним не так'],
  'What we should do': ['Ce qu\'il faut faire', 'Что сделать'],
  'Example': ['Exemple', 'Пример'],
  'A better source': ['Une meilleure source', 'Источник получше'],
  'Weak source: {0}': ['Source peu fiable : {0}', 'Ненадёжный источник: {0}'],
  'A typo or a dead link': ['Une faute ou un lien mort', 'Опечатка или нерабочая ссылка'],
  'A word is misspelled, or a link does not open.': ['Un mot est mal écrit, ou un lien ne s\'ouvre pas.', 'Слово написано с ошибкой, или ссылка не открывается.'],
  'In this note the link to the official page does not open.': ['Dans cette note, le lien vers la page officielle ne s\'ouvre pas.', 'В этой заметке не открывается ссылка на официальную страницу.'],
  'A picture is wrong': ['Une image ne va pas', 'Не та картинка'],
  'A picture shows someone else, or its credit is missing.': ['Une image montre quelqu\'un d\'autre, ou son crédit manque.', 'На картинке кто-то другой, или не указан её автор.'],
  'The picture in this note shows another character.': ['L\'image de cette note montre un autre personnage.', 'На картинке в этой заметке другой персонаж.'],
  'A plugin or the website does not work': ['Un plugin ou le site ne marche pas', 'Плагин или сайт не работает'],
  'A button does nothing, a page stays empty, or something looks broken.': ['Un bouton ne fait rien, une page reste vide, ou quelque chose semble cassé.', 'Кнопка не нажимается, страница пустая или что-то выглядит сломанным.'],
  'On my phone the map does not move when I drag it.': ['Sur mon téléphone, la carte ne bouge pas quand je la fais glisser.', 'На телефоне карта не двигается, когда я её тяну.'],
  'A fact has a hole': ['Il manque quelque chose à un fait', 'В факте чего-то не хватает'],
  'The reason, the date or the person is missing, and you know it.': ['La raison, la date ou la personne manque, et vous la connaissez.', 'Не указана причина, дата или участник, а вы это знаете.'],
  'The note does not say why. The book gives the reason on page 14.': ['La note ne dit pas pourquoi. Le livre donne la raison à la page 14.', 'В заметке не сказано почему. В книге причина названа на странице 14.'],
  'A new fact': ['Un nouveau fait', 'Новый факт'],
  'Something about a note we have, that the note does not say yet.': ['Quelque chose sur une note existante, que la note ne dit pas encore.', 'То, чего ещё нет в существующей заметке.'],
  'The game names her home town. The note does not.': ['Le jeu nomme sa ville natale. La note, non.', 'В игре назван её родной город, а в заметке его нет.'],
  'A new source': ['Une nouvelle source', 'Новый источник'],
  'A book, an interview or an episode that the vault does not use yet.': ['Un livre, une interview ou un épisode que la base n\'utilise pas encore.', 'Книга, интервью или серия, которых ещё нет в базе.'],
  'An art book has two pages about this town.': ['Un artbook consacre deux pages à cette ville.', 'В артбуке этому городу посвящены две страницы.'],
  'A note is missing': ['Il manque une note', 'Нет заметки'],
  'Someone or something has no page yet.': ['Quelqu\'un ou quelque chose n\'a pas encore de page.', 'О ком-то или о чём-то ещё нет страницы.'],
  'The shopkeeper of this village has no note.': ['Le marchand de ce village n\'a pas de note.', 'О торговце из этой деревни нет заметки.'],
  'Two sources disagree': ['Deux sources se contredisent', 'Источники расходятся'],
  'A game says one thing, and a book or the series says another.': ['Un jeu dit une chose, un livre ou la série en dit une autre.', 'В игре сказано одно, а в книге или сериале — другое.'],
  'The game gives one year, the comic gives another.': ['Le jeu donne une année, la BD en donne une autre.', 'В игре указан один год, в комиксе — другой.'],
  'An open question': ['Une question ouverte', 'Открытый вопрос'],
  'Something nobody has looked into yet.': ['Quelque chose que personne n\'a encore étudié.', 'То, в чём ещё никто не разбирался.'],
  'Who built this tower? No note says it.': ['Qui a bâti cette tour ? Aucune note ne le dit.', 'Кто построил эту башню? Ни в одной заметке об этом не сказано.'],
  'A name in another language': ['Un nom dans une autre langue', 'Имя на другом языке'],
  'A note has no name in your language, or the name is wrong.': ['Une note n\'a pas de nom dans votre langue, ou le nom est faux.', 'У заметки нет названия на вашем языке, или оно неверное.'],
  'This character has no Russian name. The Russian dub gives one.': ['Ce personnage n\'a pas de nom russe. Le doublage russe en donne un.', 'У этого персонажа нет русского имени, а в русском дубляже оно есть.'],
  'A phrase or a line': ['Une phrase ou une réplique', 'Фраза или реплика'],
  'How something is said in another language, or where two languages differ.': ['Comment une chose se dit dans une autre langue, ou là où deux langues diffèrent.', 'Как это звучит на другом языке, или где два языка расходятся.'],
  'The French text speaks of a goddess. The English text does not say she is a woman.': ['Le texte français parle d\'une déesse. Le texte anglais ne dit pas que c\'est une femme.', 'Во французском тексте это богиня. Из английского не видно, что это женщина.'],
  'A whole note': ['Une note entière', 'Заметка целиком'],
  'Translate a note line by line. A part is welcome.': ['Traduisez une note ligne par ligne. Une partie suffit.', 'Переведите заметку строка за строкой. Можно и только часть.'],
  'The facts of one note, in Russian.': ['Les faits d\'une note, en russe.', 'Факты одной заметки на русском.'],
  'Step {0} of 3': ['Étape {0} sur 3', 'Шаг {0} из 3'],
  'Choose': ['Choisir', 'Выбор'],
  'Fill in': ['Remplir', 'Заполнение'],
  'Send': ['Envoyer', 'Отправка'],
  'Where can we check it?': ['Où peut-on le vérifier ?', 'Где это можно проверить?'],
  'Needed': ['Obligatoire', 'Обязательно'],
  'New lore needs a place where we can check it. No source yet? Choose the card "{0}" instead.': ['Une nouvelle information a besoin d\'un endroit où la vérifier. Pas encore de source ? Choisissez plutôt la carte « {0} ».', 'Новым сведениям нужен источник, по которому их можно проверить. Источника пока нет? Выберите карточку «{0}».'],
  'Say it in your own words below.': ['Dites-le avec vos mots ci-dessous.', 'Расскажите об этом своими словами ниже.'],
  'Leave empty if you do not know.': ['Laissez vide si vous ne savez pas.', 'Если не знаете, оставьте пустым.'],
  'Choose…': ['Choisir…', 'Выберите…'],
  'Which note?': ['Quelle note ?', 'Какая заметка?'],
  'Type a name': ['Tapez un nom', 'Введите название'],
  'French and Russian names work too.': ['Les noms français et russes marchent aussi.', 'Русские и французские названия тоже подойдут.'],
  'Change': ['Changer', 'Изменить'],
  'No note has this name. Try fewer letters.': ['Aucune note ne porte ce nom. Essayez avec moins de lettres.', 'Заметки с таким названием нет. Попробуйте ввести меньше букв.'],
  'Surprise me': ['Surprends-moi', 'Удиви меня'],
  'Notes without a name in this language: {0}': ['Notes sans nom dans cette langue : {0}', 'Заметок без названия на этом языке: {0}'],
  'Which fact?': ['Quel fait ?', 'Какой факт?'],
  'This note has no table of facts.': ['Cette note n\'a pas de tableau de faits.', 'В этой заметке нет таблицы фактов.'],
  'Choose the note first.': ['Choisissez d\'abord la note.', 'Сначала выберите заметку.'],
  'Which part of the fact?': ['Quelle partie du fait ?', 'Какая часть факта?'],
  'What is missing?': ['Que manque-t-il ?', 'Чего не хватает?'],
  'What it says': ['Ce qu\'il dit', 'Что произошло'],
  'The person': ['La personne', 'Участник'],
  'The reason': ['La raison', 'Причина'],
  'The date': ['La date', 'Дата'],
  'The source': ['La source', 'Источник'],
  'Which picture?': ['Quelle image ?', 'Какая картинка?'],
  'This note has no picture.': ['Cette note n\'a pas d\'image.', 'В этой заметке нет картинок.'],
  'Which work does it come from?': ['De quelle œuvre cela vient-il ?', 'Из какого это произведения?'],
  'Type the name of a game, a series, a comic or a book': ['Tapez le nom d\'un jeu, d\'une série, d\'une BD ou d\'un livre', 'Введите название игры, сериала, комикса или книги'],
  'No work has this name. You can write it in the next field.': ['Aucune œuvre ne porte ce nom. Vous pouvez l\'écrire dans le champ suivant.', 'Произведения с таким названием нет. Можно написать его в следующем поле.'],
  'Where exactly?': ['Où exactement ?', 'Где именно?'],
  'Season and episode, chapter, page or quest. A link is fine too.': ['Saison et épisode, chapitre, page ou quête. Un lien convient aussi.', 'Сезон и серия, глава, страница или квест. Можно и ссылку.'],
  'What kind of source is it?': ['Quel genre de source est-ce ?', 'Что это за источник?'],
  'Official: something Ankama published': ['Officiel : publié par Ankama', 'Официально: опубликовано Ankama'],
  'Staff: said by someone who works or worked at Ankama': ['Équipe : dit par quelqu\'un qui travaille ou a travaillé chez Ankama', 'Сотрудник Ankama: сказал тот, кто работает или работал в Ankama'],
  'Reported: a wiki or the press': ['Rapporté : un wiki ou la presse', 'С чужих слов: вики или пресса'],
  'Community: a fan theory or opinion': ['Communauté : théories ou avis de fans', 'Сообщество: теории или мнения фанатов'],
  'I am not sure': ['Je ne suis pas sûr', 'Не знаю'],
  'Did you see the original yourself?': ['Avez-vous vu l\'original vous-même ?', 'Вы сами видели оригинал?'],
  'Yes': ['Oui', 'Да'],
  'No, I read about it somewhere else': ['Non, je l\'ai lu ailleurs', 'Нет, знаю с чужих слов'],
  'Which language?': ['Quelle langue ?', 'Какой язык?'],
  'French': ['Français', 'Французский'],
  'Russian': ['Russe', 'Русский'],
  'Another language': ['Une autre langue', 'Другой язык'],
  'Which one?': ['Laquelle ?', 'Какой именно?'],
  'The name in that language': ['Le nom dans cette langue', 'Название на этом языке'],
  'Where does the name come from?': ['D\'où vient ce nom ?', 'Откуда это название?'],
  'The game text': ['Le texte du jeu', 'Текст игры'],
  'The dub of the series': ['Le doublage de la série', 'Дубляж сериала'],
  'A book or comic': ['Un livre ou une BD', 'Книга или комикс'],
  'My own suggestion': ['Ma propre proposition', 'Мой вариант'],
  'The line, as it is said': ['La réplique, telle qu\'elle est dite', 'Реплика, как она звучит'],
  '{0} of 15 words': ['{0} mots sur 15', 'Слов: {0} из 15'],
  'Keep the quote under 15 words. Say the rest in your own words.': ['Gardez la citation sous 15 mots. Dites le reste avec vos propres mots.', 'Цитата должна быть короче 15 слов. Остальное перескажите своими словами.'],
  'What differs?': ['Qu\'est-ce qui diffère ?', 'В чём разница?'],
  'Where is the problem?': ['Où est le problème ?', 'Где возникла проблема?'],
  'Where do you use it?': ['Où l\'utilisez-vous ?', 'Где вы этим пользуетесь?'],
  'Guide': ['Guide', 'Путеводитель'],
  'Mini-games': ['Mini-jeux', 'Мини-игры'],
  'The website': ['Le site', 'Сайт'],
  'The animated guide': ['Le guide animé', 'Анимированный путеводитель'],
  'Obsidian on a computer': ['Obsidian sur ordinateur', 'Obsidian на компьютере'],
  'Obsidian on a phone': ['Obsidian sur téléphone', 'Obsidian на телефоне'],
  'The website on a computer': ['Le site sur ordinateur', 'Сайт на компьютере'],
  'The website on a phone': ['Le site sur téléphone', 'Сайт на телефоне'],
  'A name': ['Un nom', 'Имя или название'],
  'A whole note or a part of one': ['Une note entière ou une partie', 'Заметка целиком или её часть'],
  'What do you want to say?': ['Que voulez-vous dire ?', 'Что вы хотите рассказать?'],
  'In your own words. Short is fine.': ['Avec vos propres mots. Court, c\'est très bien.', 'Своими словами. Можно совсем коротко.'],
  'Next: check and send': ['Suite : vérifier et envoyer', 'Дальше: проверить и отправить'],
  'Still needed: {0}': ['Il manque encore : {0}', 'Осталось заполнить: {0}'],
  'What you typed is kept on this device only.': ['Ce que vous tapez reste sur cet appareil.', 'Набранный текст хранится только на этом устройстве.'],
  'Check and send': ['Vérifier et envoyer', 'Проверить и отправить'],
  'This is what will stand on GitHub. Nothing is sent yet.': ['Voici ce qui figurera sur GitHub. Rien n\'est encore envoyé.', 'Так обращение будет выглядеть на GitHub. Пока ничего не отправлено.'],
  'View all reports': ['Voir tous les signalements', 'Все обращения'],
  'View all reports on GitHub': ['Voir tous les signalements sur GitHub', 'Все обращения на GitHub'],
  'Open on GitHub': ['Ouvrir sur GitHub', 'Открыть на GitHub'],
  'Send in a chat': ['Envoyer dans un chat', 'Отправить в чат'],
  'No GitHub account? "Send in a chat" makes a file with the whole report. Whoever gets it can create the issue with one link.': ['Pas de compte GitHub ? « Envoyer dans un chat » crée un fichier avec tout le signalement. La personne qui le reçoit peut créer l\'issue grâce à un lien.', 'Нет учётной записи GitHub? Кнопка «Отправить в чат» создаст файл со всем обращением. Тот, кто его получит, сможет создать обращение на GitHub по ссылке из файла.'],
  'The file is saved. Drag it into a chat with someone who can pass it on.': ['Le fichier est enregistré. Glissez-le dans un chat avec quelqu\'un qui peut le transmettre.', 'Файл сохранён. Перетащите его в чат с тем, кто сможет передать обращение нам.'],
  'A file cannot be saved here, so the text is copied. Paste it into the chat.': ['Impossible d\'enregistrer un fichier ici, le texte est donc copié. Collez-le dans le chat.', 'Сохранить файл здесь нельзя, поэтому текст скопирован. Вставьте его в чат.'],
  'As a file for a chat it can stay whole.': ['Dans un fichier pour un chat, il peut rester entier.', 'В файле для чата его можно оставить целиком.'],
  'A report for KrosmozLorePoint': ['Un signalement pour KrosmozLorePoint', 'Обращение для KrosmozLorePoint'],
  'Pass it on': ['À transmettre', 'Как передать обращение'],
  'Do you have a GitHub account? This link opens our form with everything filled in. Read it once more and press the button at the bottom.': ['Vous avez un compte GitHub ? Ce lien ouvre notre formulaire déjà rempli. Relisez une fois et appuyez sur le bouton du bas.', 'У вас есть учётная запись GitHub? Эта ссылка откроет нашу форму, где всё уже заполнено. Перечитайте текст и нажмите кнопку внизу.'],
  'Create the issue on GitHub': ['Créer l\'issue sur GitHub', 'Создать обращение на GitHub'],
  'This report is too long for the link. Open the form, then paste the text above into the big box, or drag this file into it.': ['Ce signalement est trop long pour le lien. Ouvrez le formulaire, puis collez le texte ci-dessus dans la grande zone, ou glissez-y ce fichier.', 'Это обращение слишком длинное для ссылки. Откройте форму и вставьте текст выше в большое поле или перетащите туда этот файл.'],
  'Open the form on GitHub': ['Ouvrir le formulaire sur GitHub', 'Открыть форму на GitHub'],
  'Copy the text': ['Copier le texte', 'Скопировать текст'],
  'The text is copied.': ['Le texte est copié.', 'Текст скопирован.'],
  'See what is already reported': ['Voir ce qui est déjà signalé', 'Посмотреть, о чём уже сообщили'],
  'You need a free GitHub account. On GitHub, read it once more and press the button at the bottom to send.': ['Il faut un compte GitHub gratuit. Sur GitHub, relisez une fois et appuyez sur le bouton du bas pour envoyer.', 'Нужна бесплатная учётная запись GitHub. На GitHub перечитайте текст и нажмите кнопку внизу, чтобы отправить.'],
  'A picture? Drag or paste it into the big box on GitHub, or send it in the chat beside the file.': ['Une image ? Glissez-la ou collez-la dans la grande zone sur GitHub, ou envoyez-la dans le chat avec le fichier.', 'Есть картинка? Перетащите или вставьте её в большое поле на GitHub либо отправьте в чат вместе с файлом.'],
  'A screenshot from a game is fine, without player names or chat. Scans of books and comics and pieces of episodes are not.': ['Une capture d\'écran d\'un jeu convient, sans noms de joueurs ni chat. Les scans de livres et de BD et les extraits d\'épisodes, non.', 'Снимок экрана из игры подойдёт, если на нём нет имён игроков и чата. Сканы книг и комиксов и фрагменты серий присылать нельзя.'],
  'Your text is too long for the link. The button copies it. Paste it into the big box on GitHub.': ['Votre texte est trop long pour le lien. Le bouton le copie. Collez-le dans la grande zone sur GitHub.', 'Текст слишком длинный для ссылки. Кнопка скопирует его. Вставьте его в большое поле на GitHub.'],
  'Copying did not work. Select this text and copy it yourself.': ['La copie n\'a pas marché. Sélectionnez ce texte et copiez-le vous-même.', 'Скопировать не получилось. Выделите этот текст и скопируйте его сами.'],
  'GitHub needs the internet. You can copy the text now and send it later.': ['GitHub a besoin d\'internet. Vous pouvez copier le texte maintenant et l\'envoyer plus tard.', 'Для GitHub нужен интернет. Можно скопировать текст сейчас и отправить позже.'],
  'Did you send it?': ['L\'avez-vous envoyé ?', 'Вы отправили обращение?'],
  'Yes, clear it': ['Oui, effacer', 'Да, очистить'],
  'Not yet, keep it': ['Pas encore, garder', 'Ещё нет, сохранить'],
  'Paste your text here.': ['Collez votre texte ici.', 'Вставьте сюда ваш текст.'],
  'Note': ['Note', 'Заметка'],
  'The note says: {0}': ['La note dit : {0}', 'В заметке сказано: {0}'],
  'Still missing:': ['Il manque encore :', 'Не хватает:'],
  'What I know:': ['Ce que je sais :', 'Что я знаю:'],
  'What should change:': ['Ce qu\'il faut changer :', 'Что нужно исправить:'],
  'Fact {0}': ['Fait {0}', 'Факт {0}'],
  '{0}, fact {1}': ['{0}, fait {1}', '{0}, факт {1}'],
  'Part': ['Partie', 'Часть'],
  'Still missing': ['Il manque encore', 'Не хватает'],
  'Picture': ['Image', 'Картинка'],
  'Where is the problem': ['Où est le problème', 'Где проблема'],
  'Used on': ['Utilisé sur', 'Где используется'],
  'Language': ['Langue', 'Язык'],
  'Name': ['Nom', 'Название'],
  'The name comes from': ['Le nom vient de', 'Откуда название'],
  'Line': ['Réplique', 'Реплика'],
  'What differs': ['Ce qui diffère', 'В чём разница'],
  'Kind of source': ['Genre de source', 'Вид источника'],
  'Saw the original': ['A vu l\'original', 'Оригинал проверен лично'],
  'Where to check': ['Où vérifier', 'Где проверить'],
  'On the website': ['Sur le site', 'На сайте'],
  'On GitHub': ['Sur GitHub', 'На GitHub'],
  'Name and summary': ['Nom et résumé', 'Название и краткое описание'],
  'Summary': ['Résumé', 'Краткое описание'],
  'Heading': ['Titre', 'Заголовок'],
  'Translation': ['Traduction', 'Перевод'],
  'A second person reads your translation first. Then it stands beside the English note, with your name if you like.': ['Une deuxième personne relit d\'abord votre traduction. Ensuite, elle se trouve à côté de la note anglaise, avec votre nom si vous le voulez.', 'Сначала перевод проверит ещё один человек. Потом он появится рядом с английской заметкой, а с ним и ваше имя, если хотите.'],
  'Your text falls under the licence of the vault (CC BY-SA).': ['Votre texte relève de la licence de la base (CC BY-SA).', 'На ваш текст распространяется лицензия базы (CC BY-SA).'],
  'Choose the language and the note first.': ['Choisissez d\'abord la langue et la note.', 'Сначала выберите язык и заметку.'],
  '{0} of {1} done': ['{0} sur {1} traduits', 'Готово: {0} из {1}'],
  'This note has no text to translate yet. You can still give its name.': ['Cette note n\'a pas encore de texte à traduire. Vous pouvez tout de même donner son nom.', 'В этой заметке пока нет текста для перевода. Но можно перевести её название.'],
  'The English of these lines has changed': ['L\'anglais de ces lignes a changé', 'Английский текст этих строк изменился'],
  'They are kept here for you to copy, and are not sent.': ['Elles sont gardées ici pour que vous puissiez les copier, et ne sont pas envoyées.', 'Они сохранены здесь, чтобы вы могли их скопировать. В обращение они не попадут.'],
  'This is too long for one issue. Send fewer sections at a time.': ['C\'est trop long pour une seule issue. Envoyez moins de sections à la fois.', 'Для одного обращения это слишком много. Отправляйте меньше разделов за раз.'],
  'This is too long for one issue. Please shorten it.': ['C\'est trop long pour une seule issue. Merci de raccourcir.', 'Для одного обращения это слишком много. Пожалуйста, сократите текст.'],
  'Send this section: {0}': ['Envoyer cette section : {0}', 'Отправить раздел: {0}'],
  'Pick what fits': ['Choisissez ce qui convient', 'Выберите подходящее'],
  'Fourteen ways to help, in four groups. Each card shows an example.': ['Quatorze façons d\'aider, en quatre groupes. Chaque carte montre un exemple.', 'Четырнадцать способов помочь в четырёх группах. На каждой карточке есть пример.'],
  'Not sure which one?': ['Vous hésitez ?', 'Не знаете, что выбрать?'],
  'Type a word, such as "typo" or "name". Only the cards that fit stay.': ['Tapez un mot, comme « faute » ou « nom ». Seules les cartes qui conviennent restent.', 'Введите слово, например «опечатка» или «имя». Останутся только подходящие карточки.'],
  'Choose from lists': ['Choisissez dans des listes', 'Выбирайте из списков'],
  'The note, the fact and the work are lists. You only type what you want to say.': ['La note, le fait et l\'œuvre sont des listes. Vous ne tapez que ce que vous voulez dire.', 'Заметку, факт и произведение можно выбрать из списка. Писать нужно только то, что вы хотите рассказать.'],
  'You send it yourself': ['C\'est vous qui envoyez', 'Отправляете вы сами'],
  'One button opens GitHub with everything filled in. Without an account, send the report as a file in a chat. Nothing leaves this page before that.': ['Un bouton ouvre GitHub avec tout déjà rempli. Sans compte, envoyez le signalement comme fichier dans un chat. Rien ne quitte cette page avant cela.', 'Одна кнопка открывает GitHub с уже заполненной формой. Если учётной записи нет, отправьте обращение файлом в чат. До этого с этой страницы ничего не уходит.'],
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
/* ---- A note in pieces, so that it can be translated line by line and each line checked against its English ---- */

/** Sections that are never offered, and columns of a table that hold no sentence. */
const LEFT_OUT = ['Sources'];
const NO_COLUMN = /^(#|n|no\.?|status|source|sources)$/i;
/** Is there anything to translate? Not in a number, a link alone, or "Unknown". */
function worth(text) {
  const bare = asText(text).replace(/!?\[\[[^\]]*\]\]|!?\[[^\]]*\]\((?:<[^>]*>|[^)]*)\)|https?:\S+/g, '') // a file name in <…> may hold a bracket
   .replace(/[*_`]/g, '').trim();
  return /\p{L}/u.test(bare) && !/^(unknown|none|yes|no|n\/a)\.?$/i.test(bare);
}

/** A line without its links to websites: the words of a link stay, the address goes. Inside a plugin no website is shown as a source. */
const noWeb = text => asText(text).replace(/\[([^\]]*)\]\(<?https?:[^)]*\)/g, '$1').replace(/<https?:[^>]*>|https?:\/\/\S+/g, '').replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:!?)])/g, '$1').trim();

/** A short mark of a piece: its section and its English. A changed sentence gets another mark, so an old translation is never put under new words. */
function keyOf(section, text) {
  let mark = 5381;
  for (const ch of `${section}\n${asText(text)}`) mark = (mark * 33 ^ ch.codePointAt(0)) >>> 0;
  return `${section}|${mark.toString(36)}`;
}

/**
 * Everything a reader reads in a note: [{ key, section, label, text }]. First the name and the summary line, then each section:
 * a paragraph, a line of a list, a cell of a table. The properties, pictures and their credits, and the section Sources are left out.
 */
function piecesOf(name, text) {
  const out = [], seen = new Map();
  const add = (section, label, words, always = false) => {
    words = asText(words);
    if (!always && !worth(words)) return;
    const key = keyOf(section, words), times = (seen.get(key) || 0) + 1;
    seen.set(key, times);
    out.push({ key: times > 1 ? `${key}~${times}` : key, section, label, text: words });
  };
  add('', 'Name', name, true);
  let section = '', head = null, para = [], summed = false, fence = false;
  const flush = () => { if (para.length) add(section, '', para.join(' ')); para = []; };
  for (const raw of asText(text).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (/^(```|~~~)/.test(line)) { flush(); fence = !fence; continue; }
    if (fence) continue;
    if (!line.startsWith('|')) head = null;
    const title = line.match(/^(#{1,6})\s+(.*)$/);
    if (title) {
      flush();
      if (title[1].length === 2) section = title[2].trim();
      else if (title[1].length > 2 && !LEFT_OUT.includes(section)) add(section, 'Heading', title[2]);
      continue;
    }
    if (LEFT_OUT.includes(section)) continue;
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) { flush(); continue; }
    if (/^!\[/.test(line) || /^[*_(]*Pictures?:/i.test(line) || line.includes('©') || /^\*Read in: /.test(line) || /^<!--/.test(line)) { flush(); continue; }
    if (line.startsWith('|')) {
      flush();
      const cells = line.replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim());
      if (/^\|[\s:|-]+$/.test(line) && line.includes('-')) continue;
      if (!head) { head = cells.map(c => plainText(c)); continue; }
      cells.forEach((cell, i) => { if (!NO_COLUMN.test(head[i] || '')) add(section, head[i] || '', cell.replace(/\\\|/g, '|')); });
      continue;
    }
    const item = line.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (item) { flush(); add(section, '', item[1]); continue; }
    if (line.startsWith('>')) {
      flush();
      const words = line.replace(/^>\s?/, '');
      if (/^\[![a-z]+\]/i.test(words) && !words.replace(/^\[![a-z]+\][+-]?\s*/i, '')) continue;
      if (!section && !summed) { summed = true; add('', 'Summary', words); } else add(section, '', words);
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

const doneOf = (pieces, filled) => ({ done: pieces.filter(p => asText(filled[p.key])).length, total: pieces.length });

/** What was filled in, in two heaps: `live` belongs to a piece of the note as it is now, `lost` to words that have changed since. */
function splitFilled(pieces, filled) {
  const keys = new Set(pieces.map(p => p.key)), live = {}, lost = {};
  for (const key in filled) if (asText(filled[key])) (keys.has(key) ? live : lost)[key] = filled[key];
  return { live, lost };
}

/** The translation as it goes into the report: each section under its heading, each English line before its translation. */
function translationText(pieces, filled) {
  const parts = [];
  for (const section of [...new Set(pieces.map(p => p.section))]) {
    const lines = pieces.filter(p => p.section === section && asText(filled[p.key]))
      .map(p => `> ${p.section && p.label && p.label !== 'Heading' ? `**${p.label}:** ` : ''}${p.text}\n\n${asText(filled[p.key])}`);
    if (lines.length) parts.push(`### ${section || tr('Name and summary')}\n\n${lines.join('\n\n')}`);
  }
  return parts.join('\n\n');
}
/* ---- What a reader can tell us, and the report that comes of it. Nothing here sends anything: it only writes a text and a link. ---- */

const SITE = 'https://toru8p.github.io/KrosmozLorePoint/explore/';
/** The longest address GitHub takes for sure, the longest text of one issue, and the longest quote the rules allow, in words. */
const LIMIT = 7000, MOST = 60000, QUOTE = 15;

const GROUPS = [['wrong', 'Something is wrong'], ['new', 'I know something new'], ['question', 'A question'], ['translation', 'A translation']];
/**
 * Every way to help: its form on GitHub, its fields in the order they are asked, and those that must be filled.
 * `proof`: new lore must say where it can be checked (the work or the place in it), as the form on GitHub insists. Without a source it is a question.
 */
const CASES = [
  { id: 'wrong', group: 'wrong', form: '1-mistake', icon: 'ban', name: 'A fact is wrong', what: 'A note says something that a game, an episode or a book tells differently.',
    example: 'Nox, fact 5 says he was born about 750. Episode X gives another age.', fields: ['note', 'fact', 'part', 'says', 'work', 'where'], needed: ['note', 'says'] },
  { id: 'weak', group: 'wrong', form: '1-mistake', icon: 'library', name: 'A source is weak', what: 'A source is unreliable, or does not say what the note claims.',
    example: 'This page says it happened in season 2, but gives no episode. The episode I watched shows something else.', fields: ['weak', 'note', 'fact', 'flaw', 'says', 'ask', 'better'], needed: ['weak', 'flaw', 'says', 'ask'] },
  { id: 'typo', group: 'wrong', form: '1-mistake', icon: 'type', name: 'A typo or a dead link', what: 'A word is misspelled, or a link does not open.',
    example: 'In this note the link to the official page does not open.', fields: ['note', 'says'], needed: ['note', 'says'] },
  { id: 'picture', group: 'wrong', form: '1-mistake', icon: 'image', name: 'A picture is wrong', what: 'A picture shows someone else, or its credit is missing.',
    example: 'The picture in this note shows another character.', fields: ['note', 'picture', 'says'], needed: ['note', 'says'] },
  { id: 'tool', group: 'wrong', form: '7-tool-problem', icon: 'settings', name: 'A plugin or the website does not work', what: 'A button does nothing, a page stays empty, or something looks broken.',
    example: 'On my phone the map does not move when I drag it.', fields: ['tool', 'device', 'says'], needed: ['tool', 'device', 'says'] },
  { id: 'hole', group: 'new', form: '2-new-lore', icon: 'circle', name: 'A fact has a hole', what: 'The reason, the date or the person is missing, and you know it.',
    example: 'The note does not say why. The book gives the reason on page 14.', fields: ['note', 'fact', 'gap', 'says', 'work', 'where', 'sourceKind', 'seen'], needed: ['note', 'fact', 'gap', 'says', 'sourceKind', 'seen'], proof: true },
  { id: 'fact', group: 'new', form: '2-new-lore', icon: 'plus', name: 'A new fact', what: 'Something about a note we have, that the note does not say yet.',
    example: 'The game names her home town. The note does not.', fields: ['note', 'says', 'work', 'where', 'sourceKind', 'seen'], needed: ['note', 'says', 'sourceKind', 'seen'], proof: true },
  { id: 'source', group: 'new', form: '2-new-lore', icon: 'book-open', name: 'A new source', what: 'A book, an interview or an episode that the vault does not use yet.',
    example: 'An art book has two pages about this town.', fields: ['says', 'where', 'sourceKind', 'seen'], needed: ['says', 'sourceKind', 'seen'], proof: true },
  { id: 'missing', group: 'new', form: '3-research', icon: 'file-text', name: 'A note is missing', what: 'Someone or something has no page yet.',
    example: 'The shopkeeper of this village has no note.', fields: ['says', 'work', 'where'], needed: ['says'] },
  { id: 'disagree', group: 'question', form: '3-research', icon: 'scale', name: 'Two sources disagree', what: 'A game says one thing, and a book or the series says another.',
    example: 'The game gives one year, the comic gives another.', fields: ['note', 'says', 'work', 'where'], needed: ['says'] },
  { id: 'question', group: 'question', form: '3-research', icon: 'help-circle', name: 'An open question', what: 'Something nobody has looked into yet.',
    example: 'Who built this tower? No note says it.', fields: ['note', 'says', 'where'], needed: ['says'] },
  { id: 'name', group: 'translation', form: '6-translation', icon: 'languages', name: 'A name in another language', what: 'A note has no name in your language, or the name is wrong.',
    example: 'This character has no Russian name. The Russian dub gives one.', fields: ['language', 'note', 'name', 'nameFrom', 'where'], needed: ['language', 'note', 'name', 'nameFrom'] },
  { id: 'line', group: 'translation', form: '6-translation', icon: 'quote', name: 'A phrase or a line', what: 'How something is said in another language, or where two languages differ.',
    example: 'The French text speaks of a goddess. The English text does not say she is a woman.', fields: ['note', 'language', 'line', 'differs', 'work', 'where'], needed: ['note', 'language', 'line'] },
  { id: 'whole', group: 'translation', form: '6-translation', icon: 'scroll-text', name: 'A whole note', what: 'Translate a note line by line. A part is welcome.',
    example: 'The facts of one note, in Russian.', fields: ['language', 'note', 'pieces'], needed: ['language', 'note', 'pieces'] },
];
const caseOf = id => CASES.find(c => c.id === id);

/** The lists a reader chooses from: [what is kept, what is shown]. The words shown stand in the forms on GitHub too; a test compares them. */
const PARTS = [['what', 'What it says'], ['who', 'The person'], ['why', 'The reason'], ['when', 'The date'], ['source', 'The source']];
const SOURCE_KINDS = [['official', 'Official: something Ankama published'], ['staff', 'Staff: said by someone who works or worked at Ankama'], ['reported', 'Reported: a wiki or the press'], ['community', 'Community: a fan theory or opinion'], ['unsure', 'I am not sure']];
const SEEN = [['yes', 'Yes'], ['no', 'No, I read about it somewhere else']];
/** What can be wrong with a source, and what a reader can ask for. `drop` needs a chosen fact. */
const FLAWS = [['trust', 'It is not believable'], ['notsaid', 'It does not say this'], ['nosource', 'It gives no source of its own'], ['mistakes', 'It has many mistakes'], ['copy', 'It copies another site'], ['theory', 'It shows a fan theory as a fact'], ['ai', 'It was made by AI without checking'], ['other', 'Something else']];
const ASKS = [['better', 'Find a better source'], ['drop', 'Remove it from this fact'], ['stop', 'Stop using it from now on'], ['purge', 'Remove everything that comes from it']];
const LANGUAGES = [['fr', 'French'], ['ru', 'Russian'], ['other', 'Another language']];
const NAME_FROM = [['game', 'The game text'], ['dub', 'The dub of the series'], ['book', 'A book or comic'], ['own', 'My own suggestion']];
const DEVICES = [['obsidian-pc', 'Obsidian on a computer'], ['obsidian-phone', 'Obsidian on a phone'], ['web-pc', 'The website on a computer'], ['web-phone', 'The website on a phone']];
const WHAT = [['name', 'A name'], ['line', 'A phrase or a line'], ['whole', 'A whole note or a part of one']];
/** Where something can be broken. These names stand in the English form as they are. */
const TOOLS = ['Lore Home', 'Lore Timeline', 'Lore Map', 'Lore Mysteries', 'Lore Calendar', 'Lore Connections', 'Lore Quests', 'Lore Sources', 'Lore Report', 'Guide', 'Mini-games', 'The website', 'The animated guide'];
const shown = (list, id) => { const row = list.find(r => r[0] === id); return row ? tr(row[1]) : ''; };

/** How a title starts in the English forms, and which field of each form takes what. */
const TITLE = { '1-mistake': 'Mistake: ', '2-new-lore': 'New: ', '3-research': 'Research: ', '6-translation': 'Translation: ', '7-tool-problem': 'Problem: ' };
const KIND = { '1-mistake': 'mistake', '2-new-lore': 'fresh', '3-research': 'research', '7-tool-problem': 'tool' };
const SHAPE = {
  '1-mistake': { about: 'note', text: 'wrong', check: 'source' },
  '2-new-lore': { about: 'about', text: 'found', check: 'source', sourceKind: 'kind', seen: 'checked' },
  '3-research': { text: 'question', check: 'where' },
  '6-translation': { about: 'about', text: 'text', check: 'source', language: 'language', what: 'what', nameFrom: 'from' },
  '7-tool-problem': { text: 'details', tool: 'where', device: 'device' },
  mixed: { kind: 'kind', about: 'about', text: 'details', check: 'source', seen: 'checked' },
};

/** The fields of a case that must be filled and are still empty. `bare`: the chosen note has no table of facts, so no fact can be asked for. */
function missingOf(c, draft, bare = false) {
  const empty = id => id === 'pieces' ? !Object.values(draft.pieces || {}).some(v => asText(v)) : id === 'fact' ? !draft.fact : !asText(draft[id]);
  const out = c.needed.filter(id => !(bare && ['fact', 'gap'].includes(id)) && empty(id));
  if (c.proof && !asText(draft.where) && !(c.fields.includes('work') && asText(draft.work))) out.push('where');
  if (c.fields.includes('language') && draft.language === 'other' && !asText(draft.other)) out.push('other');
  return out;
}

const countWords = text => asText(text).split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
/** The start of a text, cut between whole characters: half an emoji would break the address. */
const firstWords = (text, most) => { const line = asText(text).split('\n')[0], all = [...line]; return all.length <= most ? line : all.slice(0, most).join('').replace(/\s+\S*$/, '') + '…'; };
const inAddress = part => encodeURIComponent(part).replace(/[!'()*]/g, ch => '%' + ch.charCodeAt(0).toString(16).toUpperCase());

/** The page of a note, and of one of its facts, on the website and on GitHub. */
function pageLinks(path, n = '') {
  const parts = path.split('/').map(inAddress).join('/');
  return { site: `${SITE}#note/${parts}${n ? '/fact/' + inAddress(String(n)) : ''}`, github: `${REPO}/blob/HEAD/${parts}` };
}

/** The works a reader can name: never a website. */
const worksOf = notes => notes.filter(n => asText(n.fm.type) === 'source' && fold(n.fm.medium) !== 'website');

/**
 * The report in words: { title, about, body, check, full }. Only the fields of this case count, whatever else was typed before.
 * `body` goes into the big box of a form, `check` into its box "where can we check", and `full` is all of it, to copy.
 */
function reportText(c, draft, about = '') {
  const has = id => c.fields.includes(id) ? asText(draft[id]) : '';
  const lines = [], add = (label, value) => { if (value) lines.push(`**${label}:** ${value}`); };
  const note = c.fields.includes('note') && draft.note ? about : '';
  const fact = note && c.fields.includes('fact') && draft.fact || null;
  add(tr('Note'), note);
  if (fact) add(tr('Fact {0}', fact.n), plainText(fact.what));
  add(tr('Source'), has('weak'));
  add(tr('What is wrong with it'), shown(FLAWS, has('flaw')));
  add(tr('What we should do'), has('ask') === 'drop' && !fact ? '' : shown(ASKS, has('ask')));
  add(tr('Part'), fact ? shown(PARTS, has('part')) : ''); // a part belongs to a fact
  add(tr('Still missing'), fact ? shown(PARTS, has('gap')) : '');
  add(tr('Picture'), has('picture') && asText(draft.pictureAt) ? `${has('picture')} (${pageLinks(asText(draft.pictureAt)).github})` : has('picture')); // with the link to the file
  add(tr('Where is the problem'), has('tool') && tr(has('tool')));
  add(tr('Used on'), shown(DEVICES, has('device')));
  add(tr('Language'), has('language') === 'other' ? asText(draft.other) : shown(LANGUAGES, has('language')));
  add(tr('Name'), has('name'));
  add(tr('The name comes from'), shown(NAME_FROM, has('nameFrom')));
  add(tr('Line'), has('line'));
  add(tr('What differs'), has('differs'));
  add(tr('Kind of source'), shown(SOURCE_KINDS, has('sourceKind')));
  add(tr('Saw the original'), shown(SEEN, has('seen')));
  const main = [lines.join('\n'), c.id === 'weak' && has('says') ? `**${tr('Example')}:** ${has('says')}` : has('says'), c.id === 'whole' ? translationText(draft.cut || [], draft.pieces || {}) : ''].filter(Boolean).join('\n\n');
  const check = [c.fields.includes('work') ? asText(draft.work) : '', has('where'), has('better')].filter(Boolean).join(', ');
  const links = note ? pageLinks(draft.note, fact ? fact.n : '') : null;
  const tail = links ? `\n\n${tr('On the website')}: ${links.site}\n${tr('On GitHub')}: ${links.github}` : '';
  const spot = fact ? tr('{0}, fact {1}', note, fact.n) : note, weak = c.id === 'weak';
  const name = weak ? tr('Weak source: {0}', firstWords(has('weak'), 60)) + (spot ? ` (${spot})` : '') : spot || (c.id === 'tool' ? has('tool') : firstWords(has('says'), 60));
  return { title: (FORM[lang] ? `[${lang.toUpperCase()}] ` : weak ? '' : TITLE[c.form]) + name, about: name, body: main + tail, check, full: main + (check ? `\n\n**${tr(weak ? 'A better source' : 'Where to check')}:** ${check}` : '') + tail };
}

/**
 * The project's own form with the report in it: { url, pasted, full }. Nothing is sent until the reader does it there.
 * `pasted`: the text is too long for an address, so the link carries only the title and the reader pastes `full`.
 */
function reportUrl(c, draft, about = '') {
  const text = reportText(c, draft, about), own = FORM[lang];
  const mixed = own && c.group !== 'translation';
  const file = own ? mixed ? own.file : own.translation : c.form;
  const shape = mixed ? SHAPE.mixed : SHAPE[c.form];
  const has = id => c.fields.includes(id) ? asText(draft[id]) : '';
  const make = (words, lean = false) => { // lean: without where to check, which the reader typed and may be long
    const all = [['template', file + '.yml'], ['title', text.title]];
    const put = (id, value) => { if (shape[id] && value) all.push([shape[id], value]); };
    if (mixed) put('kind', own[KIND[c.form]]);
    put('about', text.about);
    put('language', shown(LANGUAGES, has('language')));
    put('what', shown(WHAT, c.id));
    put('nameFrom', shown(NAME_FROM, has('nameFrom')));
    put('sourceKind', shown(SOURCE_KINDS, has('sourceKind')));
    put('seen', shown(SEEN, has('seen')));
    put('tool', has('tool'));
    put('device', shown(DEVICES, has('device')));
    put('text', words);
    if (words !== text.full && !lean) put('check', text.check);
    return `${REPO}/issues/new?${all.map(([id, value]) => `${id}=${encodeURIComponent(value)}`).join('&')}`;
  };
  const url = make(shape.check ? text.body : text.full);
  if (url.length <= LIMIT) return { url, pasted: false, full: text.full };
  const pasted = make(tr('Paste your text here.'));
  return { url: pasted.length <= LIMIT ? pasted : make(tr('Paste your text here.'), true), pasted: true, full: text.full };
}

/**
 * The report as a file for a chat, for readers without a GitHub account: { name, text }. It holds the same words as on GitHub,
 * and ends with the link to the filled-in form, so that whoever gets it can make the issue in one step.
 */
function reportFile(c, draft, about = '') {
  const text = reportText(c, draft, about), form = reportUrl(c, draft, about);
  const clean = words => asText(words).replace(/[\\/:*?"<>|#^[\]\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '');
  const words = text.full.replace(/([^\n])\n(?=[^\n])/g, '$1  \n'); // Markdown would join these lines into one
  const link = form.url.replace(/[!'()*]/g, ch => inAddress(ch)); // a bracket could end the link too early
  const how = form.pasted
    ? [tr('This report is too long for the link. Open the form, then paste the text above into the big box, or drag this file into it.'), `[${tr('Open the form on GitHub')}](<${link}>)`]
    : [tr('Do you have a GitHub account? This link opens our form with everything filled in. Read it once more and press the button at the bottom.'), `[${tr('Create the issue on GitHub')}](<${link}>)`];
  return { name: `KrosmozLorePoint - ${firstWords(clean(text.about) || clean(tr(c.name)), 70)}.md`,
    text: [`# ${text.title}`, `*${tr('A report for KrosmozLorePoint')}: ${tr(c.name)}*`, words, '---', `## ${tr('Pass it on')}`, ...how].join('\n\n') + '\n' };
}

/** Everything that is reported and still open, on GitHub. */
const allReportsUrl = `${REPO}/issues`;
/** GitHub's own search for open issues that name this note. */
const seenUrl = name => `${REPO}/issues?q=${encodeURIComponent(`is:issue is:open "${name.replace(/"/g, '')}"`)}`;

/** What was typed, as one text to keep on this device. Nothing typed gives ''. */
function packDraft(draft) {
  const { cut, ...rest } = draft;
  const typed = Object.entries(rest).some(([id, v]) => id !== 'id' && (v && typeof v === 'object' ? Object.values(v).some(x => asText(x)) : asText(v)));
  return typed ? JSON.stringify(rest) : '';
}

/**
 * The lines of a whole note are kept apart from the report, by language and note: another note, another card or "Start again" never takes them away.
 * `linesKey` names one such heap, or '' while the language or the note is not chosen.
 */
const linesKey = draft => asText(draft.language) && asText(draft.note) ? `${asText(draft.language)}|${asText(draft.note)}` : '';
function unpackLines(text) {
  let all;
  try { all = JSON.parse(text); } catch (error) { return {}; }
  const out = {};
  if (!all || typeof all !== 'object' || Array.isArray(all)) return out;
  for (const [key, lines] of Object.entries(all)) {
    if (!lines || typeof lines !== 'object' || Array.isArray(lines)) continue;
    const kept = Object.fromEntries(Object.entries(lines).filter(([, line]) => typeof line === 'string' && line.trim()));
    if (Object.keys(kept).length) out[key] = kept;
  }
  return out;
}
function packLines(all) { const kept = unpackLines(JSON.stringify(all)); return Object.keys(kept).length ? JSON.stringify(kept) : ''; }

/** A kept report can be taken up again: its case still exists, and its note is among `paths`. */
const fits = (draft, paths) => !!draft && typeof draft === 'object' && !Array.isArray(draft) && !!caseOf(draft.id) && !(draft.note && !paths.includes(draft.note));
/** The kept text as a draft again, or null: when it is broken, when its case is gone, or when its note is not among `paths`. */
function unpackDraft(text, paths) {
  let draft;
  try { draft = JSON.parse(text); } catch (error) { return null; }
  return fits(draft, paths) ? draft : null;
}

/** Several reports can wait on a device: the one in work first, then those put aside. One kept alone, as before, is a list of one. */
function packDrafts(drafts) { const kept = drafts.map(packDraft).filter(Boolean).slice(0, 12); return kept.length ? `[${kept.join(',')}]` : ''; }
function unpackDrafts(text, paths) {
  let all;
  try { all = JSON.parse(text); } catch (error) { return []; }
  return (Array.isArray(all) ? all : [all]).filter(draft => fits(draft, paths));
}
/** Would it be a pity to lose this report? Words were typed, or a whole note is being translated. */
const worthKeeping = draft => ['says', 'name', 'line', 'differs', 'where', 'other'].some(id => asText(draft[id]).trim()) || (draft.id === 'whole' && !!linesKey(draft));
const logic = { WORDS, tr, speak: code => { lang = code; }, FORM, LIMIT, MOST, QUOTE, GROUPS, CASES, caseOf, PARTS, SOURCE_KINDS, SEEN, LANGUAGES, NAME_FROM, DEVICES, WHAT, FLAWS, ASKS, TOOLS,
  missingOf, countWords, pageLinks, worksOf, reportText, reportUrl, reportFile, seenUrl, allReportsUrl, packDraft, unpackDraft, packDrafts, unpackDrafts, worthKeeping, linesKey, packLines, unpackLines, noWeb, piecesOf, keyOf, doneOf, splitFilled, translationText };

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
    const inner = this.main.createDiv({ cls: 'lr-inner' });
    inner.createEl('p', { text: tr('The notes could not be read. Check your connection, then try again.'), attr: { role: 'alert' } });
    inner.createEl('button', { cls: 'lr-main', text: tr('Try again') }).onclick = () => { this.main.empty(); this.load_(); };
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
    root.addClass('lore-report');
    root.toggleClass('is-ru', lang === 'ru');
    this.bar = root.createDiv({ cls: 'lr-bar' });
    this.fillBar(this.bar.createDiv({ cls: 'lr-bar-left' }));
    this.aroundBtn = helpCorner(this.bar, this.app, 'lr', () => this.startTour());
    this.main = root.createDiv({ cls: 'lr-page' });
    this.tourEl = root.createDiv({ cls: 'lr-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  searchField(parent, text) {
    const field = this.field = parent.createEl('input', { cls: 'lr-search', attr: { type: 'search', placeholder: text, 'aria-label': text } });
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
    if (had) { const b = this.contentEl.querySelector('.lr-langs [aria-pressed="true"]'); if (b) b.focus(); }
  }

  draw(keep = false) {
    const top = this.main.scrollTop;
    this.main.empty();
    this.aroundBtn.disabled = !this.data;
    const inner = this.main.createDiv({ cls: 'lr-inner' });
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
    this.spotEl = el.createDiv({ cls: 'lr-spot' });
    if (from) { this.spotEl.style.cssText = from; void this.spotEl.offsetWidth; } // the light travels from the last part to this one
    this.bubbleEl = el.createDiv({ cls: 'lr-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lr-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lr-soft', text: tr('{0} of {1}', at + 1, steps.length) });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lr-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lr-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lr-main', text: last ? tr('Start exploring') : tr('Next') });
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
    setIcon(parent.createSpan({ cls: ('lr-icon ' + cls).trim(), attr: { 'aria-hidden': 'true' } }), name);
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
    parent.createEl('button', { cls: 'lr-name', text, attr: { 'data-lore': file.path } }).onclick = () => this.openNote(file.path);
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
      const old = parent.querySelector(':scope > .lr-more');
      if (old) old.remove();
      const first = at;
      for (const x of all.slice(at, at + size)) one(parent, x);
      at += size;
      if (at < all.length) parent.createEl('button', { cls: 'lr-more', text: `${tr('Show more')} (${all.length - at})` }).onclick = more;
      if (first) { const next = parent.children[first]; const to = next && (next.matches('button, a') ? next : next.querySelector('button, a')); if (to) to.focus(); }
    };
    more();
  }
}


/** On the device, never in a file of the vault: the report that is not sent yet, and the lines of whole notes by language and note. */
const KEPT = 'lore-report-draft', LINES = 'lore-report-lines';
const PICTURE = /!\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))\)/g;

class View extends LoreView {
  constructor(leaf, plugin) {
    super(leaf, plugin);
    this.step = 1;
    this.draft = {};
    this.waiting = []; // reports that were started and not sent
    this.asked = false; // "Did you send it?" is on the screen
    this.keep = debounce(() => this.save(), 500, true);
  }
  getViewType() { return VIEW; }
  getDisplayText() { return tr('Lore report'); }
  getIcon() { return ICON; }

  /** The last words are kept when the page is closed or left, not only half a second after typing. */
  async onOpen() {
    this.leave = () => this.save();
    window.addEventListener('pagehide', this.leave);
    return super.onOpen();
  }
  async onClose() {
    window.removeEventListener('pagehide', this.leave);
    this.save();
    return super.onClose();
  }

  fillBar(bar) {
    this.searchField(bar, tr('Find a way to help'));
    bar.createEl('button', { cls: 'lr-main', text: tr('Start again') }).onclick = () => this.restart();
    const all = bar.createEl('button', { cls: 'lr-all', text: tr('View all reports'), attr: { 'aria-label': tr('View all reports on GitHub') } });
    this.drawIcon(all, 'external-link');
    all.onclick = () => window.open(allReportsUrl, '_blank', 'noopener');
  }

  found() { this.step = 1; this.draw(); }

  async read() {
    return this.notes().map(({ path, name, fm }) => ({ path, name, fm: { type: asText(fm.type), medium: asText(fm.medium), name_en: asText(fm.name_en), name_fr: asText(fm.name_fr), name_ru: asText(fm.name_ru), aliases: listOf(fm.aliases).map(asText) } }))
      .filter(n => n.fm.type && !['doc', 'generated'].includes(n.fm.type));
  }

  prepare(found) {
    const notes = found.map(n => ({ ...n, names: allNames(n.name, n.fm) }));
    const by = new Map(notes.map(n => [n.path, n]));
    if (!this.restored) { // once, when the notes are known
      this.restored = true;
      const files = this.app.vault.getMarkdownFiles ? this.app.vault.getMarkdownFiles().map(f => f.path).filter(p => !p.startsWith('Translations/')) : [...by.keys()];
      this.waiting = unpackDrafts(asText(this.app.loadLocalStorage(KEPT)), files); // also about a note of a game that is not chosen now
    }
    return { notes: notes.filter(n => !(n.fm.type === 'source' && fold(n.fm.medium) === 'website')), by, works: worksOf(notes) };
  }

  /** Keeps what was typed: the report in work first, then those that wait. Nothing is written before the kept ones were read. */
  save() {
    if (this.tour || !this.restored) return;
    this.saveLines();
    const text = packDrafts([...(caseOf(this.draft.id) ? [{ ...this.draft, pieces: undefined }] : []), ...this.waiting]);
    this.app.saveLocalStorage(KEPT, text);
    const lost = asText(this.app.loadLocalStorage(KEPT)) !== text; // a private window, or a full storage
    if (lost !== !!this.unkept && this.keptEl && this.keptEl.isConnected) { this.keptEl.setText(this.keptWords(lost)); this.keptEl.toggleClass('lr-warn', lost); }
    this.unkept = lost;
  }
  keptWords(lost = this.unkept) { return lost ? tr('This device does not keep what you type here. Copy your text before you leave the page.') : tr('What you typed is kept on this device only.'); }

  /** The lines of the chosen note in the chosen language go to their own heap. Only a heap that was read before is written, so an empty page never wipes one. */
  saveLines() {
    const key = linesKey(this.draft);
    if (this.tour || !key || this.linesFor !== key || !this.draft.pieces) return;
    const all = unpackLines(asText(this.app.loadLocalStorage(LINES))); // read again: another tab may have written other notes
    delete all[key];
    all[key] = this.draft.pieces;
    this.app.saveLocalStorage(LINES, packLines(all));
  }

  /** Brings the lines of the chosen note and language back. */
  attach() {
    const key = this.linesFor = linesKey(this.draft);
    this.draft.pieces = key ? { ...unpackLines(asText(this.app.loadLocalStorage(LINES)))[key] } : {};
  }

  /** Puts the report in work aside, if it has words: it waits on the first step. */
  park() {
    if (this.tour || !caseOf(this.draft.id) || !worthKeeping(this.draft)) return;
    this.saveLines();
    this.waiting.unshift({ ...this.draft, pieces: undefined });
    this.waiting.splice(12);
  }

  /** Takes up a report that waited. */
  resume(at = 0) {
    const [next] = this.waiting.splice(at, 1);
    if (!next) return;
    this.park();
    this.draft = next;
    this.attach();
    this.facts = this.pictures = this.cut = null;
    this.readFor = this.failed = '';
    this.choose(next.id);
  }

  /** A report that waited is thrown away, on the reader's own word. */
  discard(at) {
    this.waiting.splice(at, 1);
    this.save();
    this.draw(true);
    const head = this.main.querySelector('h1');
    if (head) head.focus({ preventScroll: true });
  }

  /** "Report a mistake" or "I know this" on a fact, anywhere in the vault: a new report with the note and the fact chosen. */
  startFact(path, n, gap) {
    const id = gap ? 'hole' : 'wrong', same = d => d.id === id && d.note === path && !!d.fact && String(d.fact.n) === String(n) && asText(d.gap) === gap;
    if (same(this.draft)) return this.goStep(2); // it is in work already
    const at = this.waiting.findIndex(same);
    if (at >= 0) return this.resume(at); // it was started before: what was typed comes back
    this.park();
    this.draft = { id, note: path, fact: { n }, gap };
    this.linesFor = '';
    this.facts = this.pictures = this.cut = null;
    this.readFor = this.failed = '';
    this.needing = this.asked = false;
    this.keep();
    this.goStep(2);
  }

  /** "Help to translate" on a note: the card for a whole note, with the note and the reader's language chosen. Lines typed before come back. */
  startWhole(path) {
    const language = lang === 'en' ? '' : lang, same = d => d.id === 'whole' && d.note === path && asText(d.language) === language;
    if (same(this.draft)) return this.goStep(2);
    const at = this.waiting.findIndex(same);
    if (at >= 0) return this.resume(at);
    this.saveLines();
    this.park();
    this.draft = { id: 'whole', note: path, language };
    this.facts = this.pictures = this.cut = null;
    this.readFor = this.failed = '';
    this.needing = this.asked = false;
    this.attach();
    this.keep();
    this.goStep(2);
  }

  /** Draws again and gives the keyboard back to the field it was in, with the cursor where it stood. */
  redraw() {
    const was = this.main.ownerDocument && this.main.ownerDocument.activeElement, inside = !!was && this.main.contains(was);
    const id = inside && /^[\w-]+$/.test(was.id || '') ? was.id : '', box = inside && was.closest('[data-field]'), at = inside && typeof was.selectionStart === 'number' ? [was.selectionStart, was.selectionEnd] : null;
    this.draw(true);
    if (!inside) return;
    const el = (id && this.main.querySelector('#' + id)) || (box && this.main.querySelector(`[data-field="${box.dataset.field}"] :is(select, input, textarea, button)`)) || (box && this.main.querySelector(`button[data-field="${box.dataset.field}"]`)) || this.main.querySelector('h1');
    if (!el) return;
    el.focus({ preventScroll: true });
    if (at && el.setSelectionRange) try { el.setSelectionRange(at[0], at[1]); } catch (error) { /* a field that has no cursor */ }
  }

  /** The name of a note in the reader's language. */
  callPath(path) { const n = this.data.by.get(path); return n ? localName(n.fm) || n.name.replace(/ \(quest\)$/, '') : baseName(path); }

  /** Reads the chosen note once: its facts, its pictures, its pieces. */
  async readNote() {
    const path = this.draft.note;
    if (!path || this.readFor === path || this.readingNote === path) return;
    this.readingNote = path;
    const file = this.app.vault.getAbstractFileByPath(path);
    let text = '', failed = false;
    try { text = file ? await this.app.vault.cachedRead(file) : ''; } catch (error) { console.error(error); failed = true; }
    this.readingNote = '';
    if (this.draft.note !== path) return; // another note was chosen meanwhile
    this.failed = failed ? path : '';
    if (failed) return this.redraw(); // not an empty note: the page says so and offers to try again
    this.readFor = path;
    this.facts = factRows(text);
    const cache = this.app.metadataCache, plain = link => { try { return decodeURIComponent(link); } catch (error) { return link; } };
    this.pictureAt = Object.fromEntries([...text.matchAll(PICTURE)].map(m => { // the name of each picture and where its file lies
      const link = plain(m[1] || m[2]), found = cache && cache.getFirstLinkpathDest ? cache.getFirstLinkpathDest(link, path) : null;
      return [link.split('/').pop(), found ? found.path : ''];
    }));
    this.pictures = Object.keys(this.pictureAt);
    this.cut = piecesOf(baseName(path), text);
    if (this.draft.fact) this.draft.fact = this.facts.find(f => f.n === this.draft.fact.n) || null;
    this.redraw();
  }

  set(id, value, again = false) {
    if (id === 'language') this.saveLines(); // each language has its own lines
    this.draft[id] = value;
    if (id === 'language') this.attach();
    if (id === 'fact') Object.assign(this.draft, { gap: '', part: '' }); // they belonged to the fact before
    this.freeAsk();
    if (id === 'picture') this.draft.pictureAt = (this.pictureAt || {})[value] || '';
    this.asked = false;
    this.keep();
    if (!again) return this.tellNeed();
    this.draw(true);
    const el = this.main.querySelector(`[data-field="${id}"] :is(select, input, textarea, button)`);
    if (el) el.focus({ preventScroll: true });
  }

  /** "Remove it from this fact" cannot be asked without a fact. */
  freeAsk() { if (this.draft.ask === 'drop' && !this.draft.fact) this.draft.ask = ''; }

  pickNote(path) {
    if (this.draft.note !== path) {
      this.saveLines(); // the lines of the note that is left stay on the device
      Object.assign(this.draft, { note: path, fact: null, gap: '', part: '', picture: '', pictureAt: '', skip: [] });
      this.freeAsk();
      this.attach();
    }
    this.facts = this.pictures = this.cut = null;
    this.readFor = this.failed = '';
    this.keep();
    this.draw(true);
    const el = this.main.querySelector('[data-field="note"] :is(input, button)');
    if (el) el.focus({ preventScroll: true });
  }

  choose(id) {
    this.draft = { ...this.draft, id };
    this.needing = false;
    this.asked = false;
    this.keep();
    this.goStep(2);
  }

  /** To another step, with a small movement that shows the direction. */
  goStep(step) {
    const back = step < this.step;
    this.step = step;
    this.failedCopy = false;
    this.told = '';
    this.draw();
    const head = this.main.querySelector('h1');
    if (!head) return; // not drawn yet
    this.move(this.main.firstElementChild, back ? 'is-earlier' : 'is-later');
    head.focus({ preventScroll: true });
  }

  /** Where the reader is: three steps, and the earlier ones lead back. */
  drawSteps(inner) {
    const row = inner.createEl('ol', { cls: 'lr-steps', attr: { 'aria-label': tr('Step {0} of 3', this.step) } });
    ['Choose', 'Fill in', 'Send'].forEach((name, i) => {
      const at = i + 1, item = row.createEl('li', { cls: at === this.step ? 'is-now' : at < this.step ? 'is-done' : 'is-next' });
      if (at === this.step) item.setAttr('aria-current', 'step');
      if (at < this.step) item.createEl('button', { text: `${at}. ${tr(name)}` }).onclick = () => this.goStep(at);
      else item.createSpan({ text: `${at}. ${tr(name)}` });
    });
  }

  /** "Yes, I sent it": what was sent leaves the device. Of a whole note, the parts that were not sent stay for the next issue. */
  sent() {
    const c = caseOf(this.draft.id);
    if (c && c.id === 'whole' && this.draft.pieces) {
      for (const key of Object.keys(this.ready(c).pieces)) delete this.draft.pieces[key];
      this.saveLines();
      if (Object.keys(splitFilled(this.cut || [], this.draft.pieces).live).length) { this.draft.skip = []; this.asked = false; this.keep(); return this.goStep(2); }
    }
    this.restart(false);
  }

  /** An empty page. A report with words in it is put aside and waits on the first step, unless it was sent. The lines of whole notes stay in their heap: choosing the note and the language again brings them back. */
  restart(aside = true) {
    this.saveLines();
    if (aside) this.park();
    this.linesFor = '';
    this.draft = {};
    this.step = 1;
    this.asked = false;
    this.query = this.field.value = '';
    this.facts = this.pictures = this.cut = null;
    this.readFor = this.failed = '';
    this.save();
    this.draw();
    const head = this.main.querySelector('h1');
    if (head) head.focus();
  }

  goTo(key) {
    if (key.startsWith('case/')) return caseOf(key.slice(5)) && this.choose(key.slice(5));
    if (key.startsWith('whole/')) return this.data.by.has(key.slice(6)) && this.startWhole(key.slice(6));
    const fact = key.match(/^fact\/([^/]+)\/(why|when|who|)\/(.+)$/);
    if (fact) return this.data.by.has(fact[3]) && this.startFact(fact[3], fact[1], fact[2]);
    if (!this.data.by.has(key)) return;
    const at = caseOf(this.draft.id) ? -1 : this.waiting.findIndex(old => old.note === key);
    if (at >= 0) return this.resume(at); // the page was loaded again in the middle of a report
    this.pickNote(key); // what was typed stays
    this.step = caseOf(this.draft.id) && caseOf(this.draft.id).fields.includes('note') ? 2 : 1;
    this.draw();
  }

  drawPage(inner) {
    const c = caseOf(this.draft.id);
    if (this.step === 1 || !c) { this.step = 1; return this.drawCases(inner); }
    if (c.fields.includes('note') && this.draft.note && this.readFor !== this.draft.note && this.failed !== this.draft.note) this.readNote();
    this.drawSteps(inner);
    inner.createEl('h1', { text: this.step === 2 ? tr(c.name) : tr('Check and send'), attr: { tabindex: '-1' } });
    if (this.step === 2) { inner.createEl('p', { cls: 'lr-soft', text: tr(c.what) }); this.drawFields(inner, c); }
    else this.drawSend(inner, c);
  }

  /* ---- Step 1: what do you want to tell us? ---- */

  drawCases(inner) {
    this.drawSteps(inner);
    inner.createEl('h1', { text: tr('What do you want to tell us?'), attr: { tabindex: '-1' } });
    inner.createEl('p', { cls: 'lr-soft', text: tr('Pick the card that fits best. Nothing is sent until you press the button on GitHub yourself.') });
    if (this.waiting.length && !this.query) {
      const box = inner.createDiv({ cls: 'lr-box lr-again' });
      box.createEl('p', { text: tr('You started this and did not send it yet.') });
      this.waiting.forEach((old, at) => {
        const row = box.createDiv({ cls: 'lr-actions' }), name = [tr(caseOf(old.id).name), old.note && this.callPath(old.note)].filter(Boolean).join(' · ');
        row.createEl('button', { cls: 'lr-main', text: tr('Go on with {0}', name) }).onclick = () => this.resume(at);
        row.createEl('button', { text: tr('Throw it away'), attr: { 'aria-label': `${tr('Throw it away')}: ${name}` } }).onclick = () => this.discard(at);
      });
    }
    const fitting = new Set(siftBy(CASES, this.query, c => [c.name, c.what, c.example].flatMap(t => [t, tr(t)]).join('\n')));
    if (!fitting.size) {
      inner.createEl('p', { text: tr('No way to help fits these words.'), attr: { role: 'status' } });
      inner.createEl('button', { cls: 'lr-main', text: tr('Show all thirteen') }).onclick = () => { this.query = this.field.value = ''; this.draw(); this.field.focus(); };
      return;
    }
    for (const [group, name] of GROUPS) {
      const list = CASES.filter(c => c.group === group && fitting.has(c));
      if (!list.length) continue;
      inner.createEl('h2', { cls: 'lr-group', text: tr(name) });
      const grid = inner.createDiv({ cls: 'lr-cases' });
      for (const c of list) {
        const card = grid.createEl('button', { cls: 'lr-case', attr: { 'data-case': c.id } });
        this.drawIcon(card, c.icon);
        const words = card.createDiv({ cls: 'lr-case-words' });
        words.createEl('strong', { text: tr(c.name) });
        words.createSpan({ text: tr(c.what) });
        words.createEl('em', { text: `${tr('For example:')} ${tr(c.example)}` });
        card.onclick = () => this.choose(c.id);
      }
    }
  }

  /* ---- Step 2: fill it in ---- */

  drawFields(inner, c) {
    if (c.id === 'whole') inner.createEl('p', { cls: 'lr-told', text: tr('A second person reads your translation first. Then it stands beside the English note, with your name if you like.') });
    if (c.id === 'weak') inner.createEl('p', { cls: 'lr-told', text: tr('This is a request, not a vote. We check the source first and then decide. A fact can stay if a better source is found.') });
    const form = inner.createDiv({ cls: 'lr-form' });
    // A field that hangs on another one comes when that one is filled, so the page never asks for what it cannot take yet.
    const waits = id => (['fact', 'picture', 'pieces'].includes(id) && !this.draft.note) || (['part', 'gap'].includes(id) && !this.draft.fact) || (id === 'pieces' && !this.draft.language);
    let set = null; // where to check it: one box for the work, the place in it, and how sure it is
    for (const id of c.fields) {
      if (waits(id)) continue;
      if (!['work', 'where', 'sourceKind', 'seen'].includes(id)) { this.drawField(form, c, id); continue; }
      if (!set) {
        set = form.createDiv({ cls: 'lr-field lr-set', attr: { role: 'group', 'aria-labelledby': 'lr-set-title' } });
        const title = set.createDiv({ cls: 'lr-label', text: tr('Where can we check it?'), attr: { id: 'lr-set-title' } });
        if (c.proof) title.createSpan({ cls: 'lr-needed', text: tr('Needed') });
        set.createEl('p', { cls: 'lr-soft lr-tip', text: c.proof ? tr('New lore needs a place where we can check it. No source yet? Choose the card "{0}" instead.', tr(caseOf('question').name)) : tr('Leave empty if you do not know.') });
      }
      this.drawField(set, c, id);
    }
    const go = inner.createDiv({ cls: 'lr-actions' });
    go.createEl('button', { cls: 'lr-main', text: tr('Next: check and send') }).onclick = () => {
      const left = this.missing(c);
      if (!left.length) return this.goStep(3);
      this.tellNeed(true);
      const el = this.main.querySelector(`[data-field="${left[0] === 'other' ? 'language' : left[0]}"] :is(select, input, textarea, button)`);
      if (el) el.focus();
    };
    go.createEl('button', { text: tr('Back') }).onclick = () => this.goStep(1);
    this.needEl = inner.createEl('p', { cls: 'lr-need', attr: { role: 'status' } });
    this.keptEl = inner.createEl('p', { cls: 'lr-soft lr-kept', text: this.keptWords(), attr: { role: 'status' } });
    this.keptEl.toggleClass('lr-warn', !!this.unkept);
  }

  /** What is still needed. A note without a table of facts is not asked for a fact. */
  missing(c) {
    const draft = c.id === 'whole' && this.cut ? { ...this.draft, pieces: splitFilled(this.cut, this.draft.pieces || {}).live } : this.draft; // only lines that can be sent count
    return missingOf(c, draft, !!(this.draft.note && this.facts && !this.facts.length));
  }

  /** Says which needed fields are still empty: only after the reader asked to go on, and then as they type. */
  tellNeed(now = false) {
    const c = caseOf(this.draft.id);
    if (!this.needEl || !this.needEl.isConnected || !c) return;
    if (now) this.needing = true;
    const left = this.needing ? this.missing(c) : [];
    this.needEl.setText(left.length ? tr('Still needed: {0}', left.map(id => c.proof && id === 'where' ? tr('Where can we check it?') : this.labelOf(id)).join(', ')) : ''); // the work or the place: either will do
  }

  labelOf(id) {
    if (id === 'says' && this.draft.id === 'weak') return tr('Show us an example');
    return tr({ note: 'Which note?', fact: 'Which fact?', part: 'Which part of the fact?', gap: 'What is missing?', picture: 'Which picture?', work: 'Which work does it come from?', where: 'Where exactly?',
      sourceKind: 'What kind of source is it?', seen: 'Did you see the original yourself?', language: 'Which language?', other: 'Which one?', name: 'The name in that language', nameFrom: 'Where does the name come from?',
      line: 'The line, as it is said', differs: 'What differs?', tool: 'Where is the problem?', device: 'Where do you use it?', says: 'What do you want to say?', weak: 'Which source?', flaw: 'What is wrong with it?', ask: 'What should we do?', better: 'Do you know a better source?', pieces: 'Translation' }[id]);
  }

  /** One field, with a name a screen reader can say: a label for its control, or a named group where there is no single control. */
  drawField(form, c, id) {
    const box = this.fillField(form, c, id), head = box.querySelector('.lr-label'), el = box.querySelector(`#lr-f-${id}`);
    if (el) { if (box.querySelector('.lr-needed')) el.setAttr('aria-required', 'true'); return; }
    head.removeAttribute('for');
    head.id = `lr-n-${id}`;
    box.setAttr('role', 'group');
    box.setAttr('aria-labelledby', head.id);
  }

  fillField(form, c, id) {
    const box = form.createDiv({ cls: 'lr-field', attr: { 'data-field': id } });
    const fid = `lr-f-${id}`;
    const head = box.createEl('label', { cls: 'lr-label', text: this.labelOf(id), attr: { for: fid } });
    const bare = id === 'fact' && !!this.facts && !this.facts.length;
    if (c.needed.includes(id) && !bare) head.createSpan({ cls: 'lr-needed', text: tr('Needed') });
    const hint = text => box.createEl('p', { cls: 'lr-soft lr-tip', text });
    const select = (list, again = false) => {
      const el = box.createEl('select', { cls: 'dropdown', attr: { id: fid } });
      el.createEl('option', { text: tr('Choose…'), value: '' });
      for (const [value, text] of list) el.createEl('option', { text, value });
      el.value = asText(this.draft[id]);
      el.onchange = () => this.set(id, el.value, again);
      return el;
    };
    const typed = (tag, more = {}) => {
      const el = box.createEl(tag, { attr: { id: fid, ...(tag === 'input' ? { type: 'text' } : { rows: '4' }), ...more } });
      el.value = asText(this.draft[id]);
      el.oninput = () => this.set(id, el.value);
      return el;
    };
    const named = list => list.map(([value, text]) => [value, tr(text)]);
    const needsNote = () => { if (!this.draft.note) hint(tr('Choose the note first.')); return !!this.draft.note; };
    const fill = () => {
    if (id === 'note' && c.id === 'weak' && !this.draft.note) hint(tr('Leave empty if it is about this source everywhere.'));
    if (id === 'note') return this.drawNote(box, c, fid);
    if (id === 'weak') { typed('input'); return hint(tr('Its name or a link.')); }
    if (id === 'better') { typed('input'); return hint(tr('Leave empty if you do not know.')); }
    if (id === 'flaw') return select(named(FLAWS));
    if (id === 'ask') return select(named(ASKS.filter(([ask]) => ask !== 'drop' || this.draft.fact)));
    if (id === 'work') return this.drawWork(box, fid);
    if (id === 'pieces') return this.drawWhole(box);
    if (id === 'fact') {
      if (!needsNote()) return;
      if (bare) return hint(`${tr('This note has no table of facts.')} ${tr('Say it in your own words below.')}`);
      const el = select((this.facts || []).map(f => [f.n, `${f.n}. ${firstWords(plainText(f.what), 90)}`]));
      el.value = this.draft.fact ? this.draft.fact.n : '';
      el.onchange = () => this.set('fact', (this.facts || []).find(f => f.n === el.value) || null, true);
      return;
    }
    if (id === 'gap') { const fact = this.draft.fact, open = PARTS.filter(([part]) => GAPS.some(g => g[0] === part) && (!fact || isGap(fact[part]))); return select(named(open.length ? open : PARTS.filter(([part]) => GAPS.some(g => g[0] === part)))); }
    if (id === 'part') return select(named(PARTS));
    if (id === 'picture') { if (!needsNote()) return; return this.pictures && !this.pictures.length ? hint(tr('This note has no picture.')) : select((this.pictures || []).map(p => [p, p])); }
    if (id === 'sourceKind') return select(named(SOURCE_KINDS));
    if (id === 'seen') return select(named(SEEN));
    if (id === 'nameFrom') return select(named(NAME_FROM));
    if (id === 'device') return select(named(DEVICES));
    if (id === 'tool') return select(TOOLS.map(name => [name, tr(name)]));
    if (id === 'language') {
      select(named(LANGUAGES), true);
      if (this.draft.language !== 'other') return;
      const other = box.createEl('input', { attr: { type: 'text', 'aria-label': tr('Which one?'), placeholder: tr('Which one?') } });
      other.value = asText(this.draft.other);
      other.oninput = () => this.set('other', other.value);
      return;
    }
    if (id === 'line') {
      const el = typed('input', this.draft.language && this.draft.language !== 'other' ? { lang: this.draft.language } : {});
      const count = box.createEl('p', { cls: 'lr-soft lr-count', attr: { role: 'status' } });
      const tell = () => { const n = countWords(el.value); count.setText(n > QUOTE ? tr('Keep the quote under 15 words. Say the rest in your own words.') : tr('{0} of 15 words', n)); count.toggleClass('is-over', n > QUOTE); };
      el.addEventListener('input', tell);
      return tell();
    }
    if (id === 'where') { typed('input'); return hint(tr('Season and episode, chapter, page or quest. A link is fine too.')); }
    if (id === 'name') return typed('input', this.draft.language && this.draft.language !== 'other' ? { lang: this.draft.language } : {});
    typed('textarea', id === 'says' ? { placeholder: tr(c.example) } : {});
    if (id === 'says') hint(tr(c.id === 'weak' ? 'What does the source say, and what shows that it is wrong? Judge the information, not the people behind it.' : 'In your own words. Short is fine.'));
    };
    fill();
    return box;
  }

  /** One thing found by its name: a field to type in, the hits as buttons, and the chosen one with "Change". */
  drawFinder(box, fid, { chosen, hint, none, items, namesOf, textOf, pick, clear, then }) {
    if (chosen) {
      const row = box.createDiv({ cls: 'lr-chosen' });
      chosen(row);
      if (this.fresh === fid) { this.fresh = ''; this.move(row, 'is-new'); }
      row.createEl('button', { text: tr('Change') }).onclick = clear;
      return;
    }
    const field = box.createEl('input', { cls: 'lr-find', attr: { id: fid, type: 'search', placeholder: hint } });
    const list = box.createDiv({ cls: 'lr-hits' });
    const say = box.createEl('p', { cls: 'lr-soft', attr: { role: 'status' } });
    field.oninput = () => {
      list.empty();
      const typed = field.value.trim();
      const hits = typed.length < 2 ? [] : findNamed(items, typed, namesOf, then).slice(0, 8);
      say.setText(typed.length >= 2 && !hits.length ? none : '');
      for (const { item } of hits) list.createEl('button', { cls: 'lr-hit', text: textOf(item) }).onclick = () => { this.fresh = fid; pick(item); };
    };
  }

  drawNote(box, c, fid) {
    const path = this.draft.note, code = c.id === 'name' && /^(fr|ru)$/.test(asText(this.draft.language)) ? this.draft.language : '';
    this.drawFinder(box, fid, {
      chosen: path && (row => { const name = this.callPath(path); row.createEl('button', { cls: 'lr-name', text: name, attr: { 'data-lore': path } }).onclick = () => this.openNote(path); }),
      hint: tr('Type a name'), none: tr('No note has this name. Try fewer letters.'), items: this.data.notes, namesOf: n => n.names,
      textOf: n => localName(n.fm) || n.name, pick: n => this.pickNote(n.path), clear: () => this.pickNote(''),
    });
    if (path && this.failed === path) {
      const row = box.createDiv({ cls: 'lr-actions' });
      row.createSpan({ cls: 'lr-warn', text: tr('This note could not be read. Check the internet connection.'), attr: { role: 'alert' } });
      row.createEl('button', { text: tr('Try again') }).onclick = () => { this.failed = ''; this.readNote(); };
    }
    if (path) return this.seeIn(box, path, path, this.callPath(path));
    box.createEl('p', { cls: 'lr-soft lr-tip', text: tr('French and Russian names work too.') });
    if (!code) return;
    const bare = this.data.notes.filter(n => !n.fm['name_' + code] && n.fm.type !== 'source');
    const row = box.createDiv({ cls: 'lr-actions' });
    row.createSpan({ cls: 'lr-soft', text: tr('Notes without a name in this language: {0}', bare.length) });
    if (bare.length) row.createEl('button', { text: tr('Surprise me') }).onclick = () => this.pickNote(bare[Math.floor(Math.random() * bare.length)].path);
  }

  drawWork(box, fid) {
    const name = asText(this.draft.work), work = this.data.works.find(w => w.name === name);
    this.drawFinder(box, fid, {
      chosen: name && (row => { if (work) row.createEl('button', { cls: 'lr-name', text: localName(work.fm) || name, attr: { 'data-lore': work.path } }).onclick = () => this.openNote(work.path); else row.createSpan({ text: name }); }),
      hint: tr('Type the name of a game, a series, a comic or a book'), none: tr('No work has this name. You can write it in the next field.'), items: this.data.works, namesOf: w => w.names,
      textOf: w => localName(w.fm) || w.name, pick: w => this.set('work', w.name, true), clear: () => this.set('work', '', true),
    });
  }

  /* ---- A whole note, piece by piece ---- */

  drawWhole(box) {
    if (!this.cut) return; // the note is being read
    if (this.linesFor !== linesKey(this.draft)) this.attach();
    const cut = this.cut, filled = this.draft.pieces;
    if (cut.length < 2) box.createEl('p', { text: tr('This note has no text to translate yet. You can still give its name.') });
    const done = box.createEl('p', { cls: 'lr-done', attr: { role: 'status' } });
    const meter = box.createDiv({ cls: 'lr-meter', attr: { 'aria-hidden': 'true' } }).createDiv();
    const count = () => { const d = doneOf(cut, filled); done.setText(tr('{0} of {1} done', d.done, d.total)); meter.style.width = `${d.total ? d.done / d.total * 100 : 0}%`; };
    count();
    const code = this.draft.language === 'other' ? '' : this.draft.language;
    const sections = [...new Set(cut.map(p => p.section))];
    sections.forEach((section, at) => {
      const pieces = cut.filter(p => p.section === section);
      const part = box.createEl('details', { cls: 'lr-part' });
      part.open = at === 0 || pieces.some(p => asText(filled[p.key]));
      const head = part.createEl('summary');
      head.createSpan({ text: section || tr('Name and summary') });
      const tally = head.createSpan({ cls: 'lr-count' });
      const tell = () => tally.setText(`${pieces.filter(p => asText(filled[p.key])).length} / ${pieces.length}`);
      tell();
      for (const p of pieces) {
        const one = part.createDiv({ cls: 'lr-piece' });
        const label = p.label && (['Name', 'Summary', 'Heading'].includes(p.label) ? tr(p.label) : p.label);
        const english = one.createEl('blockquote', { attr: { lang: 'en' } });
        if (label) english.createEl('b', { text: label + ': ' });
        this.rich(english, noWeb(p.text));
        const area = one.createEl('textarea', { attr: { rows: p.text.length > 140 ? '4' : '2', 'aria-label': `${tr('Translation')}: ${firstWords(plainText(p.text), 60)}`, ...(code && { lang: code }) } });
        area.value = asText(filled[p.key]);
        one.toggleClass('is-filled', !!area.value.trim());
        area.oninput = () => { filled[p.key] = area.value; one.toggleClass('is-filled', !!area.value.trim()); count(); tell(); this.asked = false; this.keep(); this.tellNeed(); };
      }
    });
    const lost = Object.values(splitFilled(cut, filled).lost);
    if (lost.length) {
      const part = box.createEl('details', { cls: 'lr-part lr-lost' });
      part.createEl('summary', { text: `${tr('The English of these lines has changed')} (${lost.length})` });
      part.createEl('p', { cls: 'lr-soft', text: tr('They are kept here for you to copy, and are not sent.') });
      for (const text of lost) part.createEl('p', { text });
    }
    box.createEl('p', { cls: 'lr-soft', text: tr('Your text falls under the licence of the vault (CC BY-SA).') });
  }

  /* ---- Step 3: check and send ---- */

  /** The draft as it is sent: for a whole note only the lines that still fit, and only the sections that were not left out. */
  ready(c) {
    if (c.id !== 'whole') return this.draft;
    const skip = this.draft.skip || [], cut = (this.cut || []).filter(p => !skip.includes(p.section));
    return { ...this.draft, cut, pieces: splitFilled(cut, this.draft.pieces || {}).live };
  }

  /** The Obsidian app on a phone: it cannot save a file for the reader. */
  onApp() { return !!(obsidian.Platform && obsidian.Platform.isMobileApp); }

  saveFile(file) {
    const doc = this.contentEl.ownerDocument, url = URL.createObjectURL(new Blob([file.text], { type: 'text/markdown' }));
    const a = doc.body.createEl('a', { href: url, attr: { download: file.name } });
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /** The report as a file: a phone opens its own share window, a computer saves it. This plugin sends nothing itself. */
  async sendFile(file) {
    const nav = window.navigator;
    let told = null;
    this.failedCopy = false;
    if (nav.share && nav.canShare && window.matchMedia('(pointer: coarse)').matches) {
      const name = /Android/.test(nav.userAgent) ? file.name.replace(/\.md$/, '.txt') : file.name; // Chrome on Android shares .txt, but not .md
      const files = [new File([file.text], name, { type: 'text/plain' })];
      try { if (nav.canShare({ files })) { await nav.share({ files }); told = ''; } }
      catch (error) { if (error.name === 'AbortError') return; } // the reader closed the window
    }
    if (told === null) {
      if (!this.onApp()) { this.saveFile(file); told = tr('The file is saved. Drag it into a chat with someone who can pass it on.'); }
      else try { await nav.clipboard.writeText(file.text); told = tr('A file cannot be saved here, so the text is copied. Paste it into the chat.'); }
      catch (error) { this.failedCopy = true; }
    }
    if (this.step !== 3 || this.tour) return; // the reader went on meanwhile
    this.told = told || '';
    if (!this.failedCopy) this.asked = 'new';
    this.redraw();
  }

  drawSend(inner, c) {
    const about = c.fields.includes('note') && this.draft.note ? this.callPath(this.draft.note) : '';
    const draft = this.ready(c), text = reportText(c, draft, about), link = reportUrl(c, draft, about);
    const long = text.full.length > MOST, empty = c.id === 'whole' && !Object.keys(draft.pieces || {}).length;
    inner.createEl('p', { cls: 'lr-soft', text: tr('This is what will stand on GitHub. Nothing is sent yet.') });
    const sheet = inner.createDiv({ cls: 'lr-sheet' });
    sheet.createEl('h2', { text: text.title });
    const lines = sheet.createDiv({ cls: 'lr-lines', attr: { tabindex: '0', role: 'region', 'aria-label': tr('Check and send') } }); // as GitHub will show it; the copied text keeps its marks
    for (const line of text.full.split('\n')) {
      if (!line.trim()) continue;
      const head = line.match(/^### (.*)$/), quote = line.match(/^> ?(.*)$/);
      const el = lines.createEl(head ? 'h3' : quote ? 'blockquote' : 'p'), words = head ? head[1] : quote ? quote[1] : line, bold = words.match(/^\*\*(.+?)\*\* ?(.*)$/);
      if (bold) el.createEl('b', { text: bold[1] + ' ' });
      el.appendText(bold ? bold[2] : words);
    }
    if (c.id === 'whole') {
      const filled = this.draft.pieces || {}, skip = this.draft.skip || [];
      const sections = [...new Set((this.cut || []).filter(p => asText(filled[p.key])).map(p => p.section))];
      if (sections.length > 1 || long || skip.length) for (const [at, section] of sections.entries()) {
        const row = inner.createEl('label', { cls: 'lr-tick', attr: { 'data-field': `tick-${at}` } });
        const tick = row.createEl('input', { attr: { type: 'checkbox' } });
        tick.checked = !skip.includes(section);
        row.appendText(tr('Send this section: {0}', section || tr('Name and summary')));
        tick.onchange = () => { this.draft.skip = tick.checked ? skip.filter(s => s !== section) : [...skip, section]; this.told = ''; this.keep(); this.redraw(); };
      }
    }
    if (empty) inner.createEl('p', { cls: 'lr-warn', text: tr('No line is chosen to send. Tick a section, or go back and translate a line.'), attr: { role: 'alert' } });
    if (long) inner.createEl('p', { cls: 'lr-warn', text: tr(c.id === 'whole' ? 'This is too long for one issue. Send fewer sections at a time.' : 'This is too long for one issue. Please shorten it.') + (empty ? '' : ' ' + tr('As a file for a chat it can stay whole.')), attr: { role: 'alert' } });
    if (link.pasted && !long) inner.createEl('p', { cls: 'lr-warn', text: tr('Your text is too long for the link. The button copies it. Paste it into the big box on GitHub.') });
    if (window.navigator.onLine === false) inner.createEl('p', { cls: 'lr-warn', text: tr('GitHub needs the internet. You can copy the text now and send it later.') });
    const go = inner.createDiv({ cls: 'lr-actions' });
    const said = inner.createEl('p', { cls: 'lr-said', attr: { role: 'status' } });
    const own = pick => { // no leave to copy: the text stands there to be selected, and stays when the page is drawn again
      said.setText(tr('Copying did not work. Select this text and copy it yourself.'));
      const box = inner.querySelector('.lr-own') || said.insertAdjacentElement('afterend', inner.createEl('textarea', { cls: 'lr-own', attr: { readonly: '', rows: '6', 'aria-label': tr('Copy the text') } }));
      box.value = text.full;
      if (pick) { box.focus(); box.select(); }
    };
    const copy = async (quiet = false) => {
      try { await window.navigator.clipboard.writeText(text.full); this.failedCopy = false; if (!quiet) { said.setText('✓ ' + tr('The text is copied.')); this.move(said, 'is-new'); } }
      catch (error) { this.failedCopy = true; if (said.isConnected !== false) own(!quiet); else if (this.step === 3 && !this.tour) this.redraw(); } // the page was drawn again meanwhile
    };
    if (this.told) said.setText('✓ ' + this.told);
    if (this.failedCopy) own(false);
    if (!long && !empty) {
      const open = go.createEl('a', { cls: 'lr-main lr-open', text: tr('Open on GitHub'), href: link.url, attr: { target: '_blank', rel: 'noopener' } });
      open.onclick = () => { if (link.pasted) copy(true); this.asked = 'new'; window.setTimeout(() => { if (this.step === 3 && !this.tour) this.redraw(); }, 800); };
      open.onauxclick = ev => { if (ev.button === 1) open.onclick(); }; // a middle click opens it in another tab: the text is copied all the same
    }
    if (!empty) go.createEl('button', { cls: 'lr-chat', text: tr('Send in a chat'), attr: { 'data-field': 'chat' } }).onclick = () => this.sendFile(reportFile(c, draft, about));
    go.createEl('button', { text: tr('Copy the text') }).onclick = () => copy();
    if (about || c.id === 'weak') this.web(go, tr('See what is already reported'), c.id === 'weak' ? seenUrl(asText(this.draft.weak)) : seenUrl(baseName(this.draft.note).replace(/ \(quest\)$/, ''))).addClass('lr-see'); // by the English name: every report carries the link to its note
    go.createEl('button', { text: tr('Back') }).onclick = () => this.goStep(2);
    if (this.asked) {
      const box = inner.createDiv({ cls: 'lr-box lr-sent' });
      if (this.asked === 'new') { this.asked = true; this.move(box, 'is-new'); }
      box.createEl('p', { text: tr('Did you send it?') });
      const row = box.createDiv({ cls: 'lr-actions' });
      row.createEl('button', { cls: 'lr-main', text: tr('Yes, clear it') }).onclick = () => this.sent();
      row.createEl('button', { text: tr('Not yet, keep it') }).onclick = () => { this.told = ''; this.asked = false; this.redraw(); };
    }
    inner.createEl('p', { cls: 'lr-soft', text: tr('You need a free GitHub account. On GitHub, read it once more and press the button at the bottom to send.') });
    inner.createEl('p', { cls: 'lr-soft', text: tr('No GitHub account? "Send in a chat" makes a file with the whole report. Whoever gets it can create the issue with one link.') });
    const pic = inner.createDiv({ cls: 'lr-box lr-pic' });
    pic.createEl('p', { text: tr('A picture? Drag or paste it into the big box on GitHub, or send it in the chat beside the file.') });
    pic.createEl('p', { cls: 'lr-soft', text: tr('A screenshot from a game is fine, without player names or chat. Scans of books and comics and pieces of episodes are not.') });
  }

  tourSteps($) {
    const home = [this.step, this.draft, this.asked];
    const at = (step, draft) => () => { this.step = step; this.draft = draft; this.asked = false; this.query = this.field.value = ''; this.draw(); };
    return {
      steps: [
        [at(1, {}), $('.lr-cases'), tr('Pick what fits'), tr('Fourteen ways to help, in four groups. Each card shows an example.')],
        [null, $('.lr-search'), tr('Not sure which one?'), tr('Type a word, such as "typo" or "name". Only the cards that fit stay.')],
        [at(2, { id: 'wrong' }), $('.lr-form'), tr('Choose from lists'), tr('The note, the fact and the work are lists. You only type what you want to say.')],
        [at(3, { id: 'wrong', says: tr(caseOf('wrong').example) }), $('.lr-actions'), tr('You send it yourself'), tr('One button opens GitHub with everything filled in. Without an account, send the report as a file in a chat. Nothing leaves this page before that.')],
      ],
      back: () => { [this.step, this.draft, this.asked] = home; },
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
