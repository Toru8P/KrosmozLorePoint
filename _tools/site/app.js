/*
 * The lore plugins in a browser. They were written for Obsidian, and this file stands in for the few parts of Obsidian
 * they ask for: notes, tabs, menus, windows and icons. It reads only the files beside it and sends nothing anywhere.
 * What you choose here (language, light or dark, bookmarks) is kept in your own browser.
 *
 * Built into docs/explore/ by _tools/build_site.py. Edit it in _tools/site/.
 * Icons: Lucide (https://lucide.dev), ISC License, Copyright (c) Lucide Icons and Contributors;
 * parts from Feather, MIT License, Copyright (c) Cole Bemis.
 */
'use strict';

const REPO = 'https://github.com/Toru8P/KrosmozLorePoint';
const SHOW_PICTURES = true; // the pictures from the games, each with its credit
const HERE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const PICTURES = HERE ? '../../' : REPO.replace('//github.com/', '//raw.githubusercontent.com/') + '/HEAD/';
const ICONS = /*ICONS*/{};
const WORDS = {
  'Lore plugins': ['Plugins du lore', 'Плагины с лором'],
  'This note on GitHub': ['Cette note sur GitHub', 'Эта заметка на GitHub'],
  'Loading the notes…': ['Chargement des notes…', 'Загружаем заметки…'],
  'The notes could not be loaded. Check your connection, then try again.': ['Les notes n\'ont pas pu être chargées. Vérifiez votre connexion, puis réessayez.', 'Не удалось загрузить заметки. Проверьте подключение к интернету и попробуйте ещё раз.'],
  'Close': ['Fermer', 'Закрыть'],
  'On your home screen, and without internet': ['Sur l\'écran d\'accueil, et sans internet', 'На главном экране и без интернета'],
  'Put this page on your home screen, and it opens like an app.': ['Mettez cette page sur votre écran d\'accueil : elle s\'ouvre comme une application.', 'Добавьте эту страницу на главный экран, и она будет открываться как приложение.'],
  'On an iPhone or iPad: press Share in Safari, then "Add to Home Screen".': ['Sur iPhone ou iPad : touchez Partager dans Safari, puis « Sur l\'écran d\'accueil ».', 'На iPhone или iPad нажмите «Поделиться» в Safari, затем «На экран „Домой“».'],
  'Open the menu of your browser and choose "Install" or "Add to Home screen".': ['Ouvrez le menu de votre navigateur et choisissez « Installer » ou « Ajouter à l\'écran d\'accueil ».', 'Откройте меню браузера и выберите «Установить» или «Добавить на главный экран».'],
  'Add to the home screen': ['Ajouter à l\'écran d\'accueil', 'Добавить на главный экран'],
  'Notes you have opened can be read without internet. You can also keep all of them on this device.': ['Les notes déjà ouvertes se lisent sans internet. Vous pouvez aussi toutes les garder sur cet appareil.', 'Открытые заметки можно читать без интернета. А можно сохранить на устройстве сразу все.'],
  'Keep all notes ({0} MB)': ['Garder toutes les notes ({0} Mo)', 'Сохранить все заметки ({0} МБ)'],
  'Notes and pictures ({0} MB)': ['Notes et images ({0} Mo)', 'Заметки и картинки ({0} МБ)'],
  'Add the pictures ({0} MB)': ['Ajouter les images ({0} Mo)', 'Добавить картинки ({0} МБ)'],
  'Kept: {0} of {1}': ['Gardé : {0} sur {1}', 'Сохранено: {0} из {1}'],
  'All notes are kept on this device. You can read them without internet.': ['Toutes les notes sont gardées sur cet appareil. Vous pouvez les lire sans internet.', 'Все заметки сохранены на устройстве. Их можно читать без интернета.'],
  'All notes and pictures are kept on this device. You can read them without internet.': ['Toutes les notes et images sont gardées sur cet appareil. Vous pouvez les lire sans internet.', 'Все заметки и картинки сохранены на устройстве. Их можно смотреть без интернета.'],
  'Not everything could be kept. Check your connection and the free space, then try again.': ['Tout n\'a pas pu être gardé. Vérifiez votre connexion et l\'espace libre, puis réessayez.', 'Удалось сохранить не всё. Проверьте интернет и свободное место, потом попробуйте ещё раз.'],
  'Remove from this device': ['Retirer de cet appareil', 'Удалить с устройства'],
  'Try again': ['Réessayer', 'Попробовать ещё раз'],
  'This note is not in your language yet.': ['Cette note n\'existe pas encore en français.', 'Этой заметки пока нет на русском.'],
  'Help to translate': ['Aider à traduire', 'Помочь с переводом'],
  'Language of this note': ['Langue de cette note', 'Язык заметки'],
  'We wrote this translation. It may still change.': ['Nous avons écrit cette traduction. Elle peut encore changer.', 'Это наш перевод, он ещё может измениться.'],
  'Translated by {0}.': ['Traduit par {0}.', 'Перевод: {0}.'],
  'Translated by a reader.': ['Traduit par un lecteur.', 'Перевод от читателя.'],
  'An official text.': ['Un texte officiel.', 'Официальный текст.'],
  'From the Russian version of DOFUS, which liked to joke.': ['De la version russe de DOFUS, qui aimait plaisanter.', 'Из русской версии DOFUS, где любили пошутить.'],
  'Checked by {0}.': ['Relu par {0}.', 'Проверка: {0}.'],
  'Parts marked "English" are not translated yet.': ['Les parties marquées « English » ne sont pas encore traduites.', 'Части с пометкой English ещё не переведены.'],
  'There is no note at this address.': ['Il n\'y a pas de note à cette adresse.', 'По этому адресу нет заметки.'],
};

/* ------------------------------------------------------------------ What this browser remembers */

const memory = {
  get(key) { try { return JSON.parse(localStorage.getItem('lore:' + key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('lore:' + key, JSON.stringify(value)); } catch { /* a private window keeps nothing */ } },
};
const asked = new URLSearchParams(location.search).get('lang');
if (/^(en|fr|ru)$/.test(asked || '')) {
  memory.set('lore-language', asked);
  history.replaceState(null, '', location.pathname + location.hash); // a language picked later must win
}
const language = () => String(memory.get('lore-language') || navigator.language || 'en').slice(0, 2);
const say = key => WORDS[key] && { fr: WORDS[key][0], ru: WORDS[key][1] }[language()] || key;

/** Light or dark is shared with the guide, which has two more dark looks. */
const isDark = () => {
  let look = null;
  try { look = localStorage.getItem('theme'); } catch { /* the look of the device then */ }
  return look ? look !== 'light' : matchMedia('(prefers-color-scheme: dark)').matches;
};
function paint(dark = isDark()) {
  document.body.classList.toggle('theme-dark', dark);
  document.body.classList.toggle('theme-light', !dark);
  paintIcon();
}
/** The icon in the browser tab wears the colours of the page: one drawing for each game, by day and by night. */
function paintIcon() {
  const game = String(memory.get('lore-game') || '').toLowerCase();
  const look = (/^(wakfu|dofus|waven)$/.test(game) ? game + '-' : '') + (document.body.classList.contains('theme-dark') ? 'night' : 'icon');
  for (const link of document.querySelectorAll('link[rel="icon"]')) link.setAttribute('href', link.getAttribute('href').replace(/[a-z-]+(?=-\d+\.png$)/, look));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => paint());

/* ------------------------------------------------------------------ The small helpers Obsidian adds to every element */

function make(parent, tag, o = {}) {
  if (typeof o === 'string') o = { cls: o };
  const el = document.createElement(tag);
  if (o.cls) el.className = [o.cls].flat().join(' ').trim();
  if (o.text != null) el.textContent = o.text;
  for (const key of ['title', 'placeholder', 'type', 'href']) if (o[key] != null) el.setAttribute(key, o[key]);
  for (const [key, value] of Object.entries(o.attr || {})) if (value != null && value !== false) el.setAttribute(key, value === true ? '' : value);
  if (o.value != null) el.value = o.value;
  if (parent) parent.append(el);
  return el;
}
Object.assign(Element.prototype, {
  createEl(tag, o) { return make(this, tag, o); },
  createDiv(o) { return make(this, 'div', o); },
  createSpan(o) { return make(this, 'span', o); },
  createSvg(tag, o = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (o.cls) el.classList.add(...[o.cls].flat()); // as strict as Obsidian: a space in a name is an error
    for (const key in o.attr || {}) el.setAttribute(key, o.attr[key]);
    this.append(el);
    return el;
  },
  empty() { this.replaceChildren(); },
  setText(text) { this.textContent = text; },
  appendText(text) { this.append(text); },
  addClass(...names) { this.classList.add(...names); },
  removeClass(...names) { this.classList.remove(...names); },
  toggleClass(names, on) { for (const name of [names].flat()) this.classList.toggle(name, on); },
  setAttr(key, value) { this.setAttribute(key, value); },
  hide() { this.style.display = 'none'; },
  show() { this.style.display = ''; },
  toggle(on) { this.style.display = on ? '' : 'none'; },
  isShown() { return !!this.getClientRects().length; },
});
Object.defineProperties(Node.prototype, { win: { get: () => window }, doc: { get: () => document } });
Object.assign(window, { createEl: (tag, o) => make(null, tag, o), createDiv: o => make(null, 'div', o), createSpan: o => make(null, 'span', o) });

const SHAPES = [
  a => ['line', { x1: a[0], y1: a[1], x2: a[2], y2: a[3] }],
  a => ['circle', { cx: a[0], cy: a[1], r: a[2], fill: a[3] && 'currentColor' }],
  a => ['polyline', { points: a[0] }],
  a => ['polygon', { points: a[0] }],
  a => ['ellipse', { cx: a[0], cy: a[1], rx: a[2], ry: a[3] }],
  a => ['rect', { x: a[0], y: a[1], width: a[2], height: a[3], rx: a[4], ry: a[5], transform: a[6] }],
  a => ['path', { d: a[0], fill: a[1] && 'currentColor' }],
];
function setIcon(el, name) {
  el.replaceChildren();
  const icon = ICONS[name];
  if (!icon) return console.warn('No icon', name);
  const svg = el.createSvg('svg', { cls: ['svg-icon', `lucide-${name}`], attr: { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } });
  for (const [kind, ...rest] of icon) {
    const [tag, attr] = SHAPES[kind](rest);
    for (const key in attr) if (!attr[key] && attr[key] !== 0) delete attr[key];
    svg.createSvg(tag, { attr });
  }
}

/** Runs once the calls have stopped coming. With `again` each call starts the wait anew. */
function debounce(run, wait = 0, again = false) {
  let timer = 0, last = [];
  return (...values) => {
    last = values;
    if (timer && !again) return;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; run(...last); }, wait);
  };
}

/* ------------------------------------------------------------------ The notes */

const files = [], byPath = new Map(), byName = new Map(), props = new Map(), shown = new Map(), resolvedLinks = {};
const stamp = document.body.dataset.stamp;
const parts = new Map(); // a part of the vault -> its notes, read when the first of them is needed

/** Reads a part of the notes. `fill` hears how much is here already, from 0 to 1. */
const load = async (name, fill = null) => {
  const answer = await fetch(`data/${name}.json?v=${stamp}`);
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
  if (!fill || !answer.body) return answer.json();
  const size = Number(document.body.dataset.size), from = answer.body.getReader(), pieces = [];
  let here = 0;
  for (;;) {
    const { done, value } = await from.read();
    if (done) break;
    pieces.push(value);
    here += value.length;
    if (size) fill(Math.min(here / size, 1));
  }
  return JSON.parse(await new Blob(pieces).text());
};

/** The file a link means: a path, a path from the note it stands in, or just a name. */
function find(link, from = '') {
  const plain = String(link || '').split('#')[0].trim();
  if (!plain) return null;
  if (/\.(webp|png|jpe?g|gif)$/i.test(plain)) return { path: resolve(plain, from), name: plain };
  return byPath.get(plain) || byPath.get(plain + '.md') || byPath.get(resolve(plain, from)) || byName.get(plain.split('/').pop().replace(/\.md$/, '').toLowerCase()) || null;
}
function resolve(link, from) {
  const steps = from.split('/').slice(0, -1);
  for (const step of link.split('/')) {
    if (step === '..') steps.pop();
    else if (step !== '.' && step) steps.push(step);
  }
  return steps.join('/');
}

/** The picture itself, for the card that is shared. */
async function pictureOf(file) {
  const got = await fetch(app.vault.getResourcePath(file), { credentials: 'omit' });
  if (!got.ok) throw new Error(got.status);
  return got.arrayBuffer();
}

async function read(file) {
  const part = file.path.split('/')[0].replace(/\.md$/, '');
  if (!parts.has(part)) {
    const got = load(part.replaceAll(' ', '-')).then(rows => new Map(rows));
    got.catch(() => parts.delete(part)); // the next one who asks may have more luck
    parts.set(part, got);
  }
  return (await parts.get(part)).get(file.path) || '';
}

function keep(rows) {
  for (const [path, fm, , pictures = []] of rows) {
    const name = path.split('/').pop(), folder = path.split('/').slice(0, -1).join('/');
    const file = { path, name, basename: name.slice(0, -3), extension: 'md', parent: { path: folder, name: folder.split('/').pop() } };
    files.push(file);
    byPath.set(path, file);
    byName.set(file.basename.toLowerCase(), file);
    props.set(path, fm);
    shown.set(path, pictures.map(link => ({ link })));
  }
  for (const [path, , links] of rows) {
    const to = resolvedLinks[path] = {};
    for (const name in links) { const file = find(name, path); if (file && byPath.has(file.path)) to[file.path] = (to[file.path] || 0) + links[name]; }
  }
}

/* ------------------------------------------------------------------ Tabs: one for each plugin, and one for the note */

const heard = new Map();
const on = (what, run) => { if (!heard.has(what)) heard.set(what, []); heard.get(what).push(run); return run; };
const trigger = (what, ...values) => { for (const run of [...heard.get(what) || []]) run(...values); };
const NOTE = 'markdown';
const makers = {}, commands = {}, leaves = [];
const stage = document.querySelector('.site-stage'), rail = document.querySelector('.site-rail');
let front = null;

class Leaf {
  constructor() {
    this.el = stage.createDiv({ cls: 'workspace-leaf-content' });
    this.el.hidden = true;
    this.contentEl = this.el.createDiv({ cls: 'view-content' });
    leaves.push(this);
  }

  async setViewState({ type }) {
    this.type = type;
    this.el.dataset.type = type;
    reveal(this);
    this.view = makers[type](this);
    this.opening = true;
    await this.view.onOpen();
    this.opening = false;
  }

  async openNote(file) {
    this.type = this.el.dataset.type = NOTE;
    if (this.view && !this.el.hidden) this.view.scroll.set(this.view.file.path, this.contentEl.querySelector('.site-note-page').scrollTop); // a hidden page says 0: reveal() has kept its place already
    this.view = { file, contentEl: this.contentEl, scroll: this.view ? this.view.scroll : new Map(), getViewType: () => NOTE, getDisplayText: () => file.basename };
    let page = this.contentEl.querySelector('.site-note-page');
    if (page) page.remove();
    page = this.contentEl.createDiv({ cls: 'markdown-reading-view site-note-page', attr: { tabindex: '-1' } });
    const back = this.view.scroll.get(file.path) || 0;
    reveal(this);
    trigger('file-open', file);
    const last = (memory.get('last-notes') || []).filter(p => p !== file.path);
    memory.set('last-notes', [file.path, ...last].slice(0, 12));
    if (!await this.drawText(page, file)) return;
    const foot = page.createEl('p', { cls: 'site-note-foot' });
    foot.createEl('a', { text: say('This note on GitHub'), href: `${REPO}/blob/HEAD/${file.path.split('/').map(encodeURIComponent).join('/')}`, attr: { target: '_blank', rel: 'noopener' } });
    const send = foot.createEl('button', { cls: 'site-send' });
    setIcon(send.createSpan(), 'share-2');
    send.appendText(plugins['lore-home'].constructor.logic.tr('Share'));
    send.onclick = () => plugins['lore-home'].share('note/' + file.path, this.view.getDisplayText(), { path: file.path });
    page.scrollTop = back;
    page.focus({ preventScroll: true });
  }

  /** The text of the note, in the reader's language when somebody has translated it. */
  async drawText(page, file) {
    let text, said;
    try { text = await read(file); said = await inTongue(file.path); } catch { failed(page, () => this.openNote(file)); return false; }
    if (this.view.file !== file || !page.isConnected) return false; // another note was opened meanwhile
    const old = page.querySelector('.site-tongue'), before = page.querySelector('.site-note');
    const bar = drawTongues(page, file, said, () => this.drawText(page, file));
    const note = page.createEl('article', { cls: 'site-note', attr: { lang: said.code } });
    drawNote(note, said.text || text, file.path);
    if (said.text) ownWords(note, said.code, text);
    plugins['lore-home'].dressFacts(note, file.path);
    if (before) { before.replaceWith(note); if (old) old.remove(); if (bar) page.prepend(bar); } // the same page in another language: the reader stays where they were
    return true;
  }

  updateHeader() { if (front === this) name(); }
  detach() { this.el.remove(); leaves.splice(leaves.indexOf(this), 1); }
}

/* ---- Notes in other languages ---- */

let chosen = ''; // the language picked on a note; until then it is the language of the page
let tongues = null; // [[code, its own name, Set of the notes that have it]]

/** All notes in one language: Map of the path and [who translated it, the text]. Empty when there are none. */
async function inLanguage(code) {
  if (!tongues) tongues = (await load('translated')).map(([one, name, paths]) => [one, name, new Set(paths)]);
  if (!tongues.some(([one]) => one === code)) return new Map();
  const part = 'translated-' + code;
  if (!parts.has(part)) {
    const got = load(part).then(rows => new Map(rows.map(([to, ...rest]) => [to, rest])));
    got.catch(() => parts.delete(part));
    parts.set(part, got);
  }
  return parts.get(part);
}
/** The same for a plugin: [[path, text]]. */
const told = async code => [...await inLanguage(code)].map(([path, [, text]]) => [path, text]);

/** Which languages a note has, and its text in the one to show: { code, have, by, text }. */
async function inTongue(path) {
  await inLanguage('');
  const have = tongues.filter(([, , paths]) => paths.has(path)), code = [chosen, language()].find(c => c === 'en' || have.some(([one]) => one === c)) || 'en';
  if (code === 'en') return { code, have };
  const [by, text] = (await inLanguage(code)).get(path) || [];
  return { code: text ? code : 'en', have, by, text };
}

/** Above the text: the languages of this note, whose translation it is, and the way to help. Nothing when an English reader has nothing to choose. */
function drawTongues(page, file, { code, have, by, text }, again) {
  const kind = String((props.get(file.path) || {}).type || ''), mine = language();
  const lacks = !have.some(([one]) => one === mine) && /^(fr|ru)$/.test(mine) && kind && !/^(doc|generated)$/.test(kind);
  if (!have.length && !lacks) return null;
  const bar = page.createDiv({ cls: 'site-tongue' });
  if (have.length) {
    const box = bar.createDiv({ cls: 'site-tongue-pick', attr: { role: 'group', 'aria-label': say('Language of this note') } });
    for (const [one, name] of [['en', 'English'], ...have]) {
      const b = box.createEl('button', { text: name, attr: { lang: one, 'aria-pressed': String(one === code) } });
      b.onclick = async () => { chosen = one; await again(); const now = page.querySelector('.site-tongue [aria-pressed="true"]'); if (now) now.focus({ preventScroll: true }); };
    }
  }
  const words = [];
  if (text) {
    words.push(by.by ? put('Translated by {0}.', by.by) : say({ ours: 'We wrote this translation. It may still change.', official: 'An official text.', 'mail.ru': 'From the Russian version of DOFUS, which liked to joke.' }[by.from] || 'Translated by a reader.'));
    if (by.checked_by) words.push(put('Checked by {0}.', by.checked_by));
    if (/^## .* \{en\}$/m.test(text)) words.push(say('Parts marked "English" are not translated yet.'));
  } else if (lacks) words.push(say('This note is not in your language yet.'));
  if (words.length) bar.createSpan({ text: words.join(' ') });
  if (lacks || text && code === mine && /^## .* \{en\}$/m.test(text)) bar.createEl('button', { cls: 'site-tongue-help', text: say('Help to translate') }).onclick = () => plugins['lore-home'].jump('lore-report', 'whole/' + file.path);
  return bar;
}

/** Says for each part which language it is in, and keeps the English behind the facts, so that the buttons of the facts and the doors before spoilers still know them. */
function ownWords(note, code, english) {
  let now = code;
  for (const el of note.children) {
    if (el.tagName === 'H2') {
      const mark = el.textContent.match(/ \{(en|same)\}$/);
      now = mark ? 'en' : code;
      if (mark) { el.lastChild.data = el.lastChild.data.slice(0, -mark[0].length) + (mark[1] === 'en' ? ' ' : ''); if (mark[1] === 'en') el.createSpan({ cls: 'site-en', text: 'English' }); el.lang = code; continue; }
    }
    el.lang = now;
  }
  const facts = new Map(plugins['lore-home'].constructor.logic.factRows(english).map(row => [String(row.n), row]));
  for (const table of note.querySelectorAll('table')) {
    const head = [...table.querySelectorAll('thead th')];
    if (head.length !== 7 || head[0].textContent !== '#' && head[0].textContent !== '№' || table.closest('[lang]').lang === 'en') continue;
    ['#', 'What', 'Who', 'Why', 'When', 'Status', 'Source'].forEach((name, i) => { head[i].dataset.said = name; });
    for (const row of table.querySelectorAll('tbody tr')) {
      const fact = facts.get(row.children[0].textContent.trim());
      if (fact) ['n', 'what', 'who', 'why', 'when', 'status', 'source'].forEach((name, i) => { if (row.children[i]) row.children[i].dataset.said = fact[name]; });
    }
  }
}

function reveal(leaf) {
  const changed = front !== leaf;
  if (changed && front && front.opening) front.left = true;
  if (changed && front && front.type === NOTE && front.view) { // how far the note was read, before it is hidden
    const page = front.contentEl.querySelector('.site-note-page');
    if (page) front.view.scroll.set(front.view.file.path, page.scrollTop);
  }
  front = leaf;
  for (const other of leaves) other.el.hidden = other !== leaf;
  remember(leaf.type === NOTE ? 'note/' + leaf.view.file.path : leaf.type === 'lore-home' ? homeSpot() : leaf.type.slice(5));
  name();
  if (!changed) return;
  trigger('active-leaf-change', leaf);
  trigger('layout-change');
  if (leaf.view && leaf.view.onResize) leaf.view.onResize();
}

/** The guide and the mini-games are pages of Lore Home, with a place of their own in the row. */
const pageOf = leaf => leaf.type === 'lore-home' && leaf.view && plugins['lore-home'].constructor.logic.ownOf(leaf.view.play) || leaf.type;

function name() {
  const title = front && front.view && front.view.getDisplayText && front.view.getDisplayText();
  document.title = (title ? title + ' · ' : '') + 'KrosmozLorePoint';
  for (const a of rail.querySelectorAll('a')) { if (front && a.dataset.type === pageOf(front)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  const here = rail.querySelector('[aria-current]');
  if (here && rail.scrollWidth > rail.clientWidth) rail.scrollLeft = here.offsetLeft - (rail.clientWidth - here.offsetWidth) / 2; // on a phone the page of now is in view
}

/* ------------------------------------------------------------------ The address: every page and note has its own */

let routing = false;
const address = spot => '#' + spot.split('/').map(encodeURIComponent).join('/').replaceAll('%3A', ':');
const spotHere = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };

/** The page of a game has its own address, and so has the game to play: #home/WAKFU, #home/who, #home/WAKFU/who */
const homeSpot = () => { const page = leaves.find(leaf => leaf.type === 'lore-home'); return ['home', app.loadLocalStorage('lore-game'), page && page.view && page.view.play, page && page.view && page.view.shared].filter(Boolean).join('/'); };
on('lore-game', paintIcon);
for (const what of ['lore-game', 'lore-play']) on(what, (play, quiet) => { if (front && front.type === 'lore-home') { const now = spotHere(); if (now !== homeSpot()) history[routing || quiet === true ? 'replaceState' : 'pushState'](null, '', address(homeSpot())); } });
on('lore-play', () => name());

/** Writes where the reader is into the address. A step to another place can be taken back with the browser's own button. */
function remember(spot, step = true) {
  const now = spotHere();
  if (now === spot || (now.startsWith(spot + '/') && !spot.includes('/'))) return;
  history[routing || !step || !now ? 'replaceState' : 'pushState'](null, '', address(spot));
}
on('lore-places', at => {
  if (at.only || !front || at.view !== front.type || at.view === 'lore-home' || at.view === NOTE || !at.key) return;
  const view = at.view.slice(5), now = spotHere();
  remember(`${view}/${at.key}`, now.startsWith(view + '/'));
});

async function route(back = false) {
  const spot = spotHere() || 'home';
  const [id, ...rest] = spot.split('/');
  const key = rest.join('/');
  routing = true;
  try {
    if (id === 'note') {
      const fact = key.match(/^(.+)\/fact\/(\d+)$/); // a link to one fact
      const file = find(fact ? fact[1] : key);
      if (fact && file && byPath.has(file.path)) return await plugins['lore-home'].showFact(file.path, fact[2]);
      if (file && byPath.has(file.path)) return await app.workspace.openLinkText(file.path);
      new Notice(say('There is no note at this address.'));
      return void await plugins['lore-home'].stand('lore-home'); // the home page as the reader left it
    }
    const type = makers['lore-' + id] ? 'lore-' + id : 'lore-home';
    if (type === 'lore-home' && (key || back)) plugins['lore-home'].setGame(['WAKFU', 'DOFUS', 'Waven'].find(game => rest.includes(game)) || '');
    if (key && type !== 'lore-home') await plugins['lore-home'].jump(type, key);
    else {
      const view = await plugins['lore-home'].stand(type);
      if (type === 'lore-home' && view && (key || back)) view.setPlay(['guide', 'start', 'games', 'who', 'guess', 'choose', 'facts'].find(play => rest.includes(play)) || '', true, rest[['choose', 'start'].map(play => rest.indexOf(play) + 1).find(Boolean)] || ''); // a link to "Choose one" may hold the choices of a friend, one to "Where to start" the view
    }
  } finally { setTimeout(() => { routing = false; }, 300); }
}
addEventListener('popstate', () => route(true));
addEventListener('storage', ev => { // the reader picked another game in a second tab
  if (!plugins['lore-home']) return;
  if (ev.key === 'lore:lore-easy') plugins['lore-home'].wearFont();
  if (ev.key === 'lore:lore-light') plugins['lore-home'].wearLight();
  if (ev.key === 'lore:lore-watched') plugins['lore-home'].guard.set();
  if (ev.key !== 'lore:lore-game') return;
  plugins['lore-home'].wearGame();
  trigger('lore-game');
});

/* ------------------------------------------------------------------ Obsidian, as far as the plugins know it */

const app = window.app = {
  website: { base: location.origin + location.pathname, keepBox, facts: () => load('facts'), told },
  metadataCache: {
    resolvedLinks, on: () => null,
    getFileCache: file => ({ frontmatter: props.get(file.path) || {}, embeds: shown.get(file.path) || [] }),
    getFirstLinkpathDest: (link, from) => find(link, from),
  },
  vault: {
    adapter: { readBinary: async path => { const got = await fetch('fonts/' + path.split('/').pop()); if (!got.ok) throw new Error(got.status); return got.arrayBuffer(); } }, // only the font is asked for
    on: () => null, getMarkdownFiles: () => files, getFileByPath: path => byPath.get(path) || null, getAbstractFileByPath: path => byPath.get(path) || null, cachedRead: read,
    ...(SHOW_PICTURES && { getResourcePath: file => PICTURES + file.path.split('/').map(encodeURIComponent).join('/'), readBinary: pictureOf }),
  },
  workspace: {
    containerEl: document.body, on, trigger,
    onLayoutReady: run => run(),
    getLeaf: () => new Leaf(),
    getLeavesOfType: type => leaves.filter(leaf => leaf.type === type),
    getMostRecentLeaf: () => front,
    getActiveFile: () => front && front.view ? front.view.file || null : null,
    getLastOpenFiles: () => (memory.get('last-notes') || []).filter(path => byPath.has(path)),
    async revealLeaf(leaf) {
      if (leaf.left) { leaf.left = false; return; } // it took long to open, and the reader has gone on
      reveal(leaf);
    },
    async openLinkText(link, from = '') {
      const file = find(link, from);
      if (!file || !byPath.has(file.path)) return;
      await (leaves.find(leaf => leaf.type === NOTE) || new Leaf()).openNote(file);
    },
  },
  commands: {
    executeCommandById(id) {
      if (id !== 'theme:toggle-light-dark') { // a command of one of our plugins, such as "lore-map:open" from a card of the home page
        const own = commands[id];
        if (!own || !own.callback) return false;
        own.callback();
        return true;
      }
      const dark = !document.body.classList.contains('theme-dark');
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* only for this visit then */ }
      paint(dark);
      return true;
    },
  },
  loadLocalStorage: key => key === 'lore-home-settings' ? { ...memory.get(key), open: false } : memory.get(key), // the address says what to open
  saveLocalStorage: (key, value) => memory.set(key, value),
};

class Plugin {
  constructor(own, manifest) { this.app = own; this.manifest = manifest; }
  registerView(type, maker) { makers[type] = maker; }
  registerEvent() {}
  registerInterval() {}
  registerDomEvent(el, what, run, options) { el.addEventListener(what, run, options); }
  addRibbonIcon() { return createDiv(); }
  addCommand(command) { commands[`${this.manifest.id}:${command.id}`] = command; }
  addSettingTab() {}
  async loadData() { return memory.get('data:' + this.manifest.id); }
  async saveData(data) { memory.set('data:' + this.manifest.id, data); }
}

class ItemView {
  constructor(leaf) { this.leaf = leaf; this.app = app; this.containerEl = leaf.el; this.contentEl = leaf.contentEl; }
  registerEvent() {}
  registerInterval() {}
  registerDomEvent(el, what, run, options) { el.addEventListener(what, run, options); }
}

class Modal {
  constructor(own) {
    this.app = own;
    this.modalEl = createEl('dialog', { cls: 'modal' });
    this.contentEl = this.modalEl.createDiv({ cls: 'modal-content' });
    this.modalEl.addEventListener('cancel', ev => { ev.preventDefault(); this.close(); });
    this.modalEl.addEventListener('pointerdown', ev => { if (ev.target === this.modalEl && !inside(this.modalEl, ev)) this.close(); });
  }

  open() {
    const shut = this.modalEl.createEl('button', { cls: 'site-shut', text: say('Close') }); // a phone has no Escape key
    shut.onclick = () => this.close();
    document.body.append(this.modalEl);
    this.modalEl.showModal();
    this.onOpen();
  }
  close() { if (!this.modalEl.isConnected) return; this.modalEl.close(); this.modalEl.remove(); this.onClose(); }
  onOpen() {}
  onClose() {}
}
const inside = (el, ev) => { const r = el.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; };

class Menu {
  constructor() { this.items = []; }

  addItem(fill) {
    const item = { setTitle(text) { item.text = text; return item; }, setIcon(icon) { item.icon = icon; return item; }, onClick(run) { item.run = run; return item; } };
    fill(item);
    this.items.push(item);
    return this;
  }

  showAtMouseEvent(ev) { ev.preventDefault(); this.showAtPosition({ x: ev.clientX, y: ev.clientY }); }

  showAtPosition({ x, y }) {
    const before = document.activeElement;
    const el = document.body.createDiv({ cls: 'menu', attr: { role: 'menu' } });
    const away = ev => { if (!el.contains(ev.target)) close(); };
    const close = () => { el.remove(); document.removeEventListener('pointerdown', away, true); };
    for (const { text, icon, run } of this.items) {
      const b = el.createEl('button', { attr: { role: 'menuitem' } });
      if (icon) setIcon(b.createSpan(), icon);
      b.createSpan({ text });
      b.onclick = () => { close(); run(); };
    }
    el.onkeydown = ev => {
      const all = [...el.children], at = all.indexOf(document.activeElement);
      if (ev.key === 'Escape' || ev.key === 'Tab') { close(); if (before) before.focus(); }
      else if (ev.key === 'ArrowDown') all[(at + 1) % all.length].focus();
      else if (ev.key === 'ArrowUp') all[(at + all.length - 1) % all.length].focus();
      else return;
      ev.preventDefault();
    };
    el.style.left = Math.max(8, Math.min(x, innerWidth - el.offsetWidth - 8)) + 'px';
    el.style.top = Math.max(8, Math.min(y, innerHeight - el.offsetHeight - 8)) + 'px';
    document.addEventListener('pointerdown', away, true);
    el.firstChild.focus();
  }
}

class Notice {
  constructor(text) {
    const el = document.body.createDiv({ cls: 'notice', text, attr: { role: 'status' } });
    setTimeout(() => el.remove(), 6000);
  }
}

const obsidian = { Plugin, ItemView, Modal, Menu, Notice, PluginSettingTab: class {}, Setting: class {}, Platform: { isMobile: false }, debounce, setIcon, getLanguage: language };
const waiting = [], plugins = {};
window.loreSite = { plugin(id, code) { waiting.push([id, code]); } };

/* ------------------------------------------------------------------ A note as a reader sees it */

/**
 * Headings, tables, lists, quotes, pictures and links from the text of a note. Everything goes into the page as text,
 * never as HTML, so a note cannot bring its own code.
 */
function drawNote(el, text, from) {
  const rows = text.replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/<!--[\s\S]*?-->|%%[\s\S]*?%%/g, '').replace(/^!\[\[[^\]\n]*\]\][ \t]*$/gm, '').split('\n'); // a table of Obsidian that is put into a note cannot be shown here
  const bullet = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  let i = 0;
  while (i < rows.length) {
    const row = rows[i];
    let found;
    if (!row.trim()) { i++; continue; }
    if ((found = row.match(/^(#{1,6})\s+(.*?)\s*#*$/))) { inline(el.createEl('h' + found[1].length), found[2], from); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(row)) { el.createEl('hr'); i++; continue; }
    if (/^```/.test(row)) {
      const code = [];
      for (i++; i < rows.length && !/^```/.test(rows[i]); i++) code.push(rows[i]);
      i++;
      el.createEl('pre').createEl('code', { text: code.join('\n') });
      continue;
    }
    if (/^\s*\|/.test(row) && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(rows[i + 1] || '')) { i = table(el, rows, i, from); continue; }
    if (/^>/.test(row)) {
      const quote = [];
      for (; i < rows.length && /^>/.test(rows[i]); i++) quote.push(rows[i].replace(/^>\s?/, ''));
      const call = quote[0].match(/^\[!([\w-]+)\][+-]?\s*(.*)$/);
      const box = el.createEl('blockquote', { cls: call ? `site-callout is-${call[1].toLowerCase()}` : '' });
      if (call) { quote.shift(); inline(box.createEl('p', { cls: 'site-callout-title' }), call[2] || call[1][0].toUpperCase() + call[1].slice(1), from); }
      drawNote(box, quote.join('\n'), from);
      continue;
    }
    if (bullet.test(row)) {
      const open = [];
      for (; i < rows.length && (found = rows[i].match(bullet)); i++) {
        const deep = found[1].replaceAll('\t', '    ').length;
        while (open.length && open[open.length - 1].deep > deep) open.pop();
        let last = open[open.length - 1];
        if (!last || last.deep < deep) {
          const box = last && last.list.lastElementChild || el;
          const list = box.createEl(/\d/.test(found[2]) ? 'ol' : 'ul');
          open.push(last = { deep, list });
        }
        inline(last.list.createEl('li'), found[3], from);
      }
      continue;
    }
    const words = [row];
    for (i++; i < rows.length && rows[i].trim() && !/^(#{1,6}\s|\s*\||>|```)/.test(rows[i]) && !bullet.test(rows[i]); i++) words.push(rows[i]);
    inline(el.createEl('p'), words.join('\n'), from);
  }
}

function table(el, rows, i, from) {
  const cells = row => row.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim());
  const box = el.createDiv({ cls: 'site-table', attr: { tabindex: '0' } }).createEl('table');
  const head = cells(rows[i]);
  if (head.some(Boolean)) { const line = box.createEl('thead').createEl('tr'); for (const cell of head) inline(line.createEl('th', { attr: { scope: 'col' } }), cell, from); }
  const wide = head.filter(Boolean).length > 2; // on a phone each row becomes a card, with the names of the columns inside
  if (wide) box.parentElement.classList.add('is-wide');
  const body = box.createEl('tbody');
  for (i += 2; i < rows.length && /^\s*\|/.test(rows[i]); i++) {
    const line = body.createEl('tr');
    cells(rows[i]).forEach((cell, at) => inline(line.createEl(at === 0 && !head.some(Boolean) ? 'th' : 'td', at === 0 && !head.some(Boolean) ? { attr: { scope: 'row' } } : wide ? { cls: cell ? '' : 'is-empty', attr: { 'data-name': head[at] || '' } } : {}).createSpan(), cell, from));
  }
  return i;
}

const INLINE = new RegExp([
  '!\\[(?<alt>[^\\]]*)\\]\\((?:<(?<pic1>[^>\\n]+)>|(?<pic2>(?:[^\\s()<>]|\\([^\\s()]*\\))+))(?:\\s+"[^"]*")?\\)',
  '\\[\\[(?<note>[^\\]|\\\\]+)(?:\\\\?\\|(?<as>[^\\]]*))?\\]\\]',
  '\\[(?<words>(?:[^\\[\\]]|\\[[^\\[\\]]*\\])+)\\]\\((?:<(?<to1>[^>\\n]+)>|(?<to2>(?:[^\\s()<>]|\\((?:[^\\s()]|\\([^\\s()]*\\))*\\))+))(?:\\s+"[^"]*")?\\)',
  '<(?<bare>https?://[^>\\s]+)>', '(?<url>https?://[^\\s<>|)\\]]*[^\\s<>|)\\].,;:!?"\'])',
  '\\*\\*(?<bold>[^\\n]+?)\\*\\*', '(?<![\\w*])\\*(?<slant>[^\\s*](?:[^*\\n]*[^\\s*])?)\\*(?![\\w*])', '(?<!\\w)_(?<slant2>[^\\s_](?:[^_\\n]*[^\\s_])?)_(?!\\w)',
  '`(?<code>[^`]+)`', '(?<br><br\\s*/?>)', '\\\\(?<sign>[\\\\`*_{}\\[\\]()#+.!|<>~-])',
].join('|'), 'g');

function inline(el, text, from) {
  let at = 0;
  for (const { 0: all, index, groups: g } of text.matchAll(INLINE)) {
    el.append(text.slice(at, index));
    at = index + all.length;
    if (g.pic1 || g.pic2) picture(el, decodeURI(g.pic1 || g.pic2), g.alt, from);
    else if (g.note) link(el, g.note, g.as || g.note, from);
    else if (g.words) link(el, g.to1 || g.to2, g.words, from);
    else if (g.bare || g.url) link(el, g.bare || g.url, '', from);
    else if (g.bold) inline(el.createEl('strong'), g.bold, from);
    else if (g.slant || g.slant2) inline(el.createEl('em'), g.slant || g.slant2, from);
    else if (g.code) el.createEl('code', { text: g.code });
    else if (g.br) el.createEl('br');
    else el.append(g.sign);
  }
  el.append(text.slice(at));
}

function picture(el, to, alt, from) {
  if (!SHOW_PICTURES || /^https?:/.test(to)) return el.createSpan({ cls: 'site-no-picture', text: alt });
  const [, words, wide] = alt.match(/^(.*?)(?:\\?\|(\d+))?$/s); // "words|54" is a picture 54 pixels wide, as in Obsidian
  const img = el.createEl('img', { attr: { src: app.vault.getResourcePath(find(to, from)), alt: words, loading: 'lazy', ...(wide && { width: wide }) } });
  img.onerror = () => img.replaceWith(createSpan({ cls: 'site-no-picture', text: words }));
}

function link(el, to, words, from) {
  const web = /^https?:\/\//.test(to);
  let file = null;
  if (!web && !/^[a-z]+:/i.test(to)) { let plain = to; try { plain = decodeURI(to); } catch { /* it is a name with a per cent sign */ } file = find(plain, from); }
  const known = file && byPath.has(file.path);
  if (!web && !known && !(file === null && /\.md$|^LICENSE$/.test(to))) return inline(el, words, from); // nobody has written this note yet
  const a = el.createEl('a', web ? { href: to, cls: 'external-link', attr: { target: '_blank', rel: 'noopener' } }
    : known ? { href: address('note/' + file.path), cls: 'internal-link', attr: { 'data-lore': file.path } }
      : { href: `${REPO}/blob/HEAD/${resolve(to, from)}`, cls: 'external-link', attr: { target: '_blank', rel: 'noopener' } });
  if (words) inline(a, words, from); else a.textContent = to;
}

/* ------------------------------------------------------------------ On the home screen, and without internet */

let install = null; // the browser's own question, kept until the reader presses our button
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); install = ev; redrawKeep(); });
addEventListener('appinstalled', () => { install = null; redrawKeep(); });
let worker = 'serviceWorker' in navigator && window.isSecureContext;
const keeping = { box: null, now: '' };
const redrawKeep = () => { if (keeping.box && keeping.box.isConnected) keepBox(keeping.box); };
const put = (text, ...values) => values.reduce((all, v, i) => all.replace(`{${i}}`, v), say(text));

/** Every picture in the notes, at the address the page asks for. */
const allPictures = () => [...new Set([...shown].flatMap(([path, list]) => list.map(({ link }) => link).filter(link => !/^https?:/.test(link)).map(link => { let plain = link; try { plain = decodeURI(link); } catch { /* a name with a per cent sign */ } return new URL(app.vault.getResourcePath(find(plain, path)), location.href).href; })))];

/** Asks the worker to keep or forget. The answer: { missed, notes }. `quiet`: nothing is written on the page meanwhile. */
async function askWorker(ask, pictures = [], quiet = false) {
  const late = ms => new Promise((_, no) => setTimeout(() => no(new Error('The worker does not answer')), ms));
  const { active } = await Promise.race([navigator.serviceWorker.ready, late(15000)]); // a worker that could not be set up is never ready
  return new Promise(done => {
    const { port1, port2 } = new MessageChannel();
    let timer;
    const wait = () => { clearTimeout(timer); timer = setTimeout(() => done({ missed: -1, notes: -1 }), 90000); }; // the browser stopped the worker: say so instead of waiting for ever
    port1.onmessage = ({ data }) => {
      if (data.end) { clearTimeout(timer); return done({ missed: data.missed, notes: data.notes ?? data.missed }); }
      wait();
      if (quiet) return;
      keeping.now = put('Kept: {0} of {1}', data.done, data.all);
      if (keeping.box) { const p = keeping.box.querySelector('.site-keep-now'); if (p) p.textContent = keeping.now; }
    };
    wait();
    active.postMessage({ ask, pictures }, [port2]);
  });
}

function keepBox(box) {
  keeping.box = box;
  box.empty();
  const own = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (own && !worker) return box.remove();
  box.createEl('h2', { text: say('On your home screen, and without internet') });
  if (!own) {
    box.createEl('p', { text: say('Put this page on your home screen, and it opens like an app.') });
    if (install) box.createEl('button', { cls: 'lh-main', text: say('Add to the home screen') }).onclick = async () => { const ask = install; install = null; ask.prompt(); await ask.userChoice; redrawKeep(); };
    else box.createEl('p', { cls: 'lh-soft', text: say(/iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'On an iPhone or iPad: press Share in Safari, then "Add to Home Screen".' : 'Open the menu of your browser and choose "Install" or "Add to Home screen".') });
  }
  if (!worker) return;
  const kept = memory.get('kept'), { notes, pictures } = document.body.dataset;
  const all = Number(notes) + Number(pictures);
  if (keeping.now) return box.createEl('p', { cls: 'site-keep-now', text: keeping.now, attr: { role: 'status' } });
  box.createEl('p', { text: say(kept === 'all' ? 'All notes and pictures are kept on this device. You can read them without internet.' : kept ? 'All notes are kept on this device. You can read them without internet.' : 'Notes you have opened can be read without internet. You can also keep all of them on this device.') });
  if (keeping.failed) box.createEl('p', { cls: 'site-keep-bad', text: say('Not everything could be kept. Check your connection and the free space, then try again.'), attr: { role: 'alert' } });
  const row = box.createDiv({ cls: 'lh-actions' });
  const button = (text, run) => { const b = row.createEl('button', { text }); b.onclick = run; return b; };
  const keep = what => async () => {
    keeping.now = put('Kept: {0} of {1}', 0, '…');
    keeping.failed = false;
    redrawKeep();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // asks the browser not to clear it by itself
    let answer = { missed: -1, notes: -1 };
    try { answer = await askWorker('keep', what === 'all' ? allPictures() : []); } catch (error) { console.warn(error.message); }
    keeping.now = '';
    keeping.failed = answer.missed !== 0;
    if (!answer.missed) memory.set('kept', what);
    else if (!answer.notes && !memory.get('kept')) memory.set('kept', 'notes'); // the notes are there, some pictures are not: they can be added or removed
    redrawKeep();
  };
  if (!kept) button(put('Keep all notes ({0} MB)', notes), keep('notes'));
  if (kept !== 'all') button(put(kept ? 'Add the pictures ({0} MB)' : 'Notes and pictures ({0} MB)', kept ? pictures : all), keep('all'));
  if (kept) button(say('Remove from this device'), async () => { try { await askWorker('forget'); } catch (error) { console.warn(error.message); return; } memory.set('kept', ''); redrawKeep(); });
}

/* ------------------------------------------------------------------ The start */

function drawRail() {
  const { tr, SHORT, OWN } = plugins['lore-home'].constructor.logic;
  const icons = { 'lore-home': 'house', 'lore-timeline': 'signpost', 'lore-map': 'map', 'lore-mysteries': 'telescope', 'lore-calendar': 'calendar-days', 'lore-connections': 'waypoints', 'lore-quests': 'scroll-text', 'lore-sources': 'library', 'lore-report': 'message-square-plus' };
  rail.empty();
  rail.setAttr('aria-label', say('Lore plugins'));
  const [guide, begin, games] = OWN.map(([play, icon, text]) => [play, icon, tr(text), 'home/' + play]);
  const plain = Object.keys(icons).map(type => [type, icons[type], tr(SHORT[type]), type.slice(5)]);
  const pages = plain.slice(1).filter(p => p[0] !== 'lore-report'), report = plain.filter(p => p[0] === 'lore-report'); // Lore Report stands last, a little apart
  for (const [type, icon, text, spot] of [plain[0], guide, begin, ...pages, games, ...report]) {
    const a = rail.createEl('a', { href: address(spot), attr: { 'data-type': type } });
    if (type === 'lore-report') a.addClass('site-apart');
    if (type === 'lore-home') a.addClass('site-first');
    setIcon(a.createSpan(), icon);
    a.createSpan({ text });
    a.onclick = ev => { // the page is still as the reader left it
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      ev.preventDefault();
      if (spot.startsWith('home')) return plugins['lore-home'].goPlay(type === 'lore-home' ? '' : type);
      plugins['lore-home'].stand(type);
    };
  }
  const pick = document.querySelector('.site-lang-top'); // on a phone, one small list for every page
  pick.setAttribute('aria-label', plugins['lore-home'].constructor.logic.tr('Language'));
  pick.replaceChildren(...['en', 'fr', 'ru'].map(code => new Option(code.toUpperCase(), code, false, code === language())));
  pick.onchange = () => { app.saveLocalStorage('lore-language', pick.value); app.workspace.trigger('lore-language', pick.value); };
  document.documentElement.lang = /^(fr|ru)$/.test(language()) ? language() : 'en';
  name();
}

function failed(box, again) {
  box.empty();
  const p = box.createEl('p', { cls: 'site-wait', text: say('The notes could not be loaded. Check your connection, then try again.') + ' ' });
  p.createEl('button', { text: say('Try again') }).onclick = () => { box.empty(); again(); };
}

async function start() {
  paint();
  let wait = stage.querySelector('.site-load');
  if (!wait) (wait = stage.createDiv({ cls: 'site-load', attr: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' } })).createDiv();
  wait.setAttribute('aria-label', say('Loading the notes…'));
  const fill = share => { wait.setAttribute('aria-valuenow', String(Math.round(share * 100))); wait.firstElementChild.style.transform = `scaleX(${share})`; };
  let rows;
  try { rows = await load('index', fill); } catch (error) { console.error(error); return failed(stage, start); }
  keep(rows);
  for (const [id, code] of waiting) {
    const module = { exports: {} };
    code(() => obsidian, module);
    plugins[id] = new module.exports(app, { id });
  }
  for (const id in plugins) await plugins[id].onload();
  wait.remove();
  on('lore-language', drawRail);
  on('lore-language', () => { // the open notes too
    chosen = '';
    for (const leaf of leaves) if (leaf.type === NOTE && leaf.view) { const page = leaf.contentEl.querySelector('.site-note-page'); if (page) leaf.drawText(page, leaf.view.file); }
  });
  drawRail();
  await route();
  trigger('layout-change');
  addEventListener('resize', debounce(() => { trigger('resize'); if (front.view.onResize) front.view.onResize(); }, 60, true));
  addEventListener('keydown', ev => {
    if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 'k' || document.querySelector('dialog[open]')) return;
    ev.preventDefault();
    commands['lore-home:search'].callback();
  });
  document.body.dataset.ready = '1';
  const title = document.querySelector('.site-name'); // the name leads home, and the game that was picked stays
  title.onclick = ev => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); plugins['lore-home'].goPlay(''); };
  if (!worker) return;
  try { await navigator.serviceWorker.register('sw.js'); } catch (error) { worker = false; console.warn('Without internet this page will not open:', error.message); return redrawKeep(); }
  // The reader keeps everything: pictures that came with a newer version are fetched too. What is there already is not fetched again.
  if (memory.get('kept') === 'all' && navigator.onLine) askWorker('keep', allPictures(), true).catch(() => {});
}
document.addEventListener('DOMContentLoaded', start); // by then the plugins below this file are here too
