'use strict';
/*
 * Lore Mysteries for the KrosmozLorePoint vault.
 *
 * Shows what is still unsolved in the lore. Everything is read live from the notes. This plugin holds no lore,
 * never changes a note, saves nothing and never goes online. Links open in your browser, only when you click them.
 *
 * Part 1: logic, without any screen. Part 2: the screen.
 */
const { Plugin, ItemView, debounce } = require('obsidian');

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
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase().trim();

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
      info.set(baseName(path), { path, folder, summary: asText(fm.summary), facts: part.facts,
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
    name, keys: [name, ...((info.get(name) || {}).other || [])].map(fold),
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
  const full = PROBLEMS.filter(k => index.shelves[k].length);
  return full.length ? pick(index.shelves[full[Math.floor(rand() * full.length)]], seen, current, rand) : null;
}

function search(index, query, max = 12) {
  const q = fold(query);
  if (!q) return [];
  const rank = n => {
    let best = 9;
    n.keys.forEach((k, i) => {
      const r = k === q ? 0 : k.startsWith(q) ? 1 : k.includes(' ' + q) ? 2 : k.includes(q) ? 3 : 9;
      best = Math.min(best, r + (i ? .5 : 0));
    });
    return best;
  };
  return index.names.map(n => ({ n, r: rank(n) })).filter(x => x.r < 9)
    .sort((a, b) => a.r - b.r || b.n.open - a.n.open || b.n.told - a.n.told || a.n.name.localeCompare(b.n.name)).slice(0, max).map(x => x.n);
}

function narrow(list, { text = '', folder = '', kind = '', severity = '' } = {}) {
  const q = fold(text);
  return list.filter(c => (!folder || c.folder === folder) && (!kind || c.kind === kind) && (!severity || c.severity === severity)
    && (!q || fold(`${c.title} ${c.sub} ${c.note}`).includes(q)));
}

/** The project's own form for research questions, filled in. Nothing is sent until the reader does it there. */
function issueUrl(c) {
  const d = c.data;
  const lines = {
    conflict: () => [`Which is right? ${d.summary}`, [`Version A: ${d.version_a} (${d.source_a})`, `Version B: ${d.version_b} (${d.source_b})`]],
    unknown: () => [d.question, []],
    missing: () => [`Who or what is ${c.title}?`, d.mentions.slice(0, 5).map(m => `${m.note}: ${m.text}`)],
    year: () => [`In which year did this happen: ${c.title}?`, [`Known so far: ${d.when}`, d.why]],
    discover: () => d.person !== undefined
      ? [`Can this quote be confirmed? ${d.summary}`, [`${d.person}, ${d.date}, ${d.where}`, d.url]]
      : [`Does the original show this? ${d.what}`, [`Source so far: ${d.source}`]],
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
  let url = `${PROJECT}/issues/new?template=3-research.yml&title=${field('Research: ' + about, 600)}&question=${field(withWeb(lines[0]), 1500)}&known=`;
  const known = [c.note && `Note: ${c.note}`, ...lines[1].filter(Boolean).map(withWeb)].filter(Boolean).join('\n');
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

const logic = { LABELS, issuesUrl, asText, parseLinks, tokens, plainText, section, openQuestions, facts, buildIndex, related, pick, randomProblem, search, narrow, issueUrl };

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
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const sayDate = text => asText(text).replace(/\b(\d{4})-(\d{2})(?:-(\d{2}))?\b/g, (all, y, m, d) => MONTHS[m - 1] ? `${d ? +d + ' ' : ''}${MONTHS[m - 1]} ${y}` : all);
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
  getDisplayText() { return 'Lore mysteries'; }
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
    const notes = [];
    let step = 0;
    for (const f of vault.getMarkdownFiles()) {
      const fm = (mc.getFileCache(f) || {}).frontmatter || {};
      const wanted = MENTIONS.includes(f.path.split('/')[0]) || PEOPLE.includes(f.path.split('/')[0]);
      notes.push({ path: f.path, fm, text: wanted ? await vault.cachedRead(f) : '' });
      if (run !== this.run) return; // a newer reading has started
    }
    const find = readNames(notes);
    const parts = [];
    for (const n of notes) {
      parts.push(readNote(n, find));
      if (++step % 100 === 0) { await pause(); if (run !== this.run) return; }
    }
    const next = finish(parts, notes, find);
    const mark = JSON.stringify([next.cases, [...next.notes]]);
    if (mark === this.mark) { this.index = next; return; } // nothing that is shown here has changed
    this.mark = mark;
    this.index = next;
    this.redraw();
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
    return at && this.index ? narrow(this.index.shelves[at.shelf], at.filters) : null;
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

  /* ---- drawing ---- */

  build() {
    const root = this.contentEl;
    root.empty();
    root.addClass('lore-mysteries');
    const bar = this.bar = root.createDiv({ cls: 'lm-bar' });
    this.backBtn = bar.createEl('button', { text: 'Back' });
    this.backBtn.onclick = () => this.back();
    this.homeBtn = bar.createEl('button', { text: 'Board' });
    this.homeBtn.onclick = () => this.home();
    this.buildSearch(bar.createDiv({ cls: 'lm-search' }));
    this.randomBtn = bar.createEl('button', { cls: 'lm-main' });
    this.randomBtn.onclick = () => this.random();
    this.main = root.createDiv({ cls: 'lm-page' });
    this.tourEl = root.createDiv({ cls: 'lm-tour' });
    this.tourEl.hide();
    this.tourEl.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.endTour(); } };
  }

  buildSearch(box) {
    const input = box.createEl('input', { type: 'search', placeholder: 'Search a name', attr: {
      'aria-label': 'Search a name', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': 'lm-results' } });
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
        row.createSpan({ text: n.name });
        row.createEl('small', { text: ' ' + ([n.open && `${n.open} open`, n.told && `${n.told} to discover`].filter(Boolean).join(', ') || 'nothing open') });
        row.onmousedown = ev => { ev.preventDefault(); choose(n); };
      });
      if (!found.length) list.createDiv({ cls: 'lm-none', text: 'No name like this' });
      else input.setAttr('aria-activedescendant', 'lm-result-' + on);
      say.setText(found.length ? '' : 'No name like this');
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
    this.randomBtn.disabled = !this.index;
    this.randomBtn.setText(s.type === 'list' || s.list ? 'Random from this list' : 'Random problem');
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
    root.createEl('h2', { text: 'What is still unsolved?' });
    root.createEl('p', { cls: 'lm-soft', text: 'Pick a shelf, search a name or press Random problem. You see the evidence and decide for yourself what to believe.' });
    const shelf = (parent, key) => {
      const count = this.index ? this.index.shelves[key].length : null;
      const b = parent.createEl('button', { cls: `lm-shelf is-${key}` });
      shape(b, SHELF[key].shape);
      b.createSpan({ cls: 'lm-count', text: count === null ? '…' : count.toLocaleString('en') });
      b.createSpan({ cls: 'lm-shelf-name', text: SHELF[key].name });
      b.createSpan({ cls: 'lm-soft', text: count === 0 ? 'Nothing open here.' : SHELF[key].say });
      b.disabled = !count;
      b.onclick = () => this.go({ type: 'list', shelf: key, filters: {}, shown: PAGE });
    };
    const around = root.createEl('button', { cls: 'lm-around', text: 'Show me around' });
    around.disabled = !this.index;
    around.onclick = () => this.startTour();
    const problems = root.createDiv({ cls: 'lm-shelves' });
    for (const key of PROBLEMS) shelf(problems, key);
    root.createEl('h3', { cls: 'lm-apart', text: 'Just to discover' });
    shelf(root.createDiv(), 'discover');
    root.createEl('h3', { cls: 'lm-apart', text: 'On GitHub' });
    root.createEl('p', { cls: 'lm-soft', text: 'See what people are working on, or tell us about a problem. These links open in your browser.' });
    const issues = root.createDiv({ cls: 'lm-actions lm-issues' });
    this.web(issues, 'All open issues', issuesUrl());
    for (const [label, text] of LABELS) this.web(issues, text, issuesUrl(label));
    const report = root.createDiv({ cls: 'lm-actions' }).createEl('button', { text: 'Report a problem' });
    report.title = 'Opens the forms of the project on GitHub in your browser. Nothing is sent until you send it there.';
    report.onclick = () => window.open(`${PROJECT}/issues/new/choose`);
  }

  drawList(root, s) {
    const all = this.index.shelves[s.shelf];
    root.createEl('h2', { text: SHELF[s.shelf].name });
    root.createEl('p', { cls: 'lm-soft', text: SHELF[s.shelf].say });
    const tools = root.createDiv({ cls: 'lm-filters' });
    const count = root.createDiv({ cls: 'lm-soft', attr: { 'aria-live': 'polite' } });
    const rows = root.createDiv({ cls: 'lm-rows' });
    const fill = () => {
      const list = narrow(all, s.filters);
      rows.empty();
      count.setText(list.length === all.length ? `${all.length} in total` : `${list.length} of ${all.length}`);
      for (const c of list.slice(0, s.shown)) this.row(rows, c, () => this.openCase(c, s));
      if (!list.length) rows.createEl('p', { text: all.length ? 'Nothing matches. Try fewer words.' : 'Nothing open here.' });
      if (list.length > s.shown) {
        const more = rows.createEl('button', { cls: 'lm-more', text: `Show ${Math.min(PAGE, list.length - s.shown)} more` });
        more.onclick = () => {
          const first = s.shown;
          s.shown += PAGE;
          fill();
          rows.children[first].focus();
        };
      }
    };
    const change = (key, value) => { s.filters = { ...s.filters, [key]: value }; s.shown = PAGE; fill(); };
    const input = tools.createEl('input', { type: 'search', placeholder: 'Narrow this list', value: s.filters.text || '', attr: { 'aria-label': 'Narrow this list' } });
    input.oninput = () => change('text', input.value);
    const choice = (key, label, name = v => v) => {
      const values = [...new Set(all.map(c => c[key]).filter(Boolean))].sort();
      if (values.length < 2) return;
      const el = tools.createEl('select', { cls: 'dropdown', attr: { 'aria-label': label } });
      el.createEl('option', { text: label, value: '' });
      for (const v of values) el.createEl('option', { text: name(v), value: v });
      el.value = s.filters[key] || '';
      el.onchange = () => change(key, el.value);
    };
    choice('folder', 'All folders');
    choice('kind', 'All kinds', v => KIND[v] || v);
    choice('severity', 'Major and minor', v => v === 'major' ? 'Major' : 'Minor');
    fill();
  }

  row(parent, c, onclick, why = '') {
    const b = parent.createEl('button', { cls: `lm-row is-${c.shelf}` });
    b.createSpan({ cls: 'lm-row-title', text: c.title });
    if (c.sub) b.createSpan({ cls: 'lm-soft', text: c.sub });
    const small = [why && SHELF[c.shelf].one, c.severity === 'major' && 'Major', why && `through ${why}`].filter(Boolean).join(' · ');
    if (small) b.createSpan({ cls: 'lm-tag', text: small });
    b.onclick = onclick;
  }

  drawName(root, s) {
    const { name } = s;
    s.shown = s.shown || {}; // how much of each shelf is open, for coming back
    root.createEl('h2', { text: name });
    const note = this.index.notes.get(name);
    if (note && note.summary) this.rich(root.createEl('p'), note.summary);
    if (note) this.noteButton(root.createDiv({ cls: 'lm-actions' }), note.path);
    const cases = this.index.byName.get(name) || [];
    if (!cases.length) root.createEl('p', { text: 'The vault has nothing open about this name.' });
    for (const key of [...PROBLEMS, 'discover']) {
      const list = cases.filter(c => c.shelf === key);
      if (!list.length) continue;
      root.createEl('h3', { text: `${SHELF[key].name} (${list.length})` });
      const rows = root.createDiv({ cls: 'lm-rows' });
      const fill = () => {
        const shown = s.shown[key] || PAGE;
        rows.empty();
        for (const c of list.slice(0, shown)) this.row(rows, c, () => this.openCase(c));
        if (list.length <= shown) return;
        const more = rows.createEl('button', { cls: 'lm-more', text: `Show ${Math.min(PAGE, list.length - shown)} more` });
        more.onclick = () => { s.shown[key] = shown + PAGE; fill(); rows.children[shown].focus(); };
      };
      fill();
    }
  }

  drawCase(root, s) {
    const c = this.index.cases.find(x => x.id === s.id);
    if (!c) {
      root.createEl('h2', { text: 'This one is no longer open' });
      root.createEl('p', { text: `The notes have changed, and "${s.title}" is not on a shelf any more.` });
      const b = root.createEl('button', { cls: 'lm-main', text: 'Go to the board' });
      b.onclick = () => this.home();
      return;
    }
    this.seen.add(c.id);
    const card = root.createDiv({ cls: `lm-case is-${c.shelf}` + (this.dropIn ? ' is-new' : '') });
    const kind = card.createDiv({ cls: 'lm-kind' });
    shape(kind, SHELF[c.shelf].shape);
    kind.createSpan({ text: [SHELF[c.shelf].one, c.shelf === 'unknown' && c.note, KIND[c.kind], c.severity === 'major' && 'Major'].filter(Boolean).join(' · ') });
    const d = c.data;
    if (d.what) this.rich(card.createEl('h2'), d.what); // facts and questions can hold links to names
    else if (d.question) this.rich(card.createEl('h2'), d.question);
    else card.createEl('h2', { text: c.title });
    this[{ conflict: 'caseConflict', unknown: 'caseUnknown', missing: 'caseMissing', year: 'caseYear', discover: d.person !== undefined ? 'caseQuote' : 'caseFact' }[c.shelf]](card, c, d);

    const actions = card.createDiv({ cls: 'lm-actions' });
    if (c.path) this.noteButton(actions, c.path);
    this.web(actions, 'I know something about this', issueUrl(c)).title = 'Opens a form of the project on GitHub in your browser. Nothing is sent until you send it there.';
    this.steps(root, c, s);

    const near = related(this.index, c);
    if (near.length) {
      root.createEl('h3', { text: 'Where this could lead' });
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
    step('Previous', list[at - 1]);
    nav.createSpan({ cls: 'lm-soft', text: `${at + 1} of ${list.length}` });
    step('Next', list[at + 1]);
  }

  caseConflict(card, c, d) {
    this.rich(card.createEl('p'), d.summary);
    const both = card.createDiv({ cls: 'lm-versions' });
    for (const [name, text, source] of [['Version A', d.version_a, d.source_a], ['Version B', d.version_b, d.source_b]]) {
      const v = both.createDiv({ cls: 'lm-version' });
      v.createEl('h3', { text: name });
      this.rich(v.createEl('p'), text);
      if (source) this.rich(v.createDiv({ cls: 'lm-source' }), 'Source: ' + source);
    }
    this.part(card, 'Official answer', d.official);
    this.part(card, 'Possible explanations', d.explanations);
    this.part(card, 'What could settle it', d.suggestion);
  }

  caseUnknown(card, c, d) {
    this.aboutNote(card, c, d.summary);
    const known = ((this.index.notes.get(c.note) || {}).facts || []);
    if (!known.length) return;
    const box = card.createEl('details');
    box.createEl('summary', { text: known.length === 1 ? 'What we do know: 1 fact' : `What we do know: ${known.length} facts` });
    const list = box.createEl('ul');
    for (const f of known) {
      const li = list.createEl('li');
      this.rich(li, f.what);
      li.createSpan({ cls: 'lm-soft', text: ` (${f.status}) ` });
      if (f.source) this.rich(li.createDiv({ cls: 'lm-source' }), f.source);
    }
  }

  caseMissing(card, c, d) {
    card.createEl('p', { text: d.mentions.length === 1 ? 'One note mentions this name:' : `${d.mentions.length} notes mention this name:` });
    const list = card.createEl('ul');
    const add = m => {
      const li = list.createEl('li');
      const b = li.createEl('button', { cls: 'lm-name', text: m.note });
      b.onclick = () => this.openNote(m.path);
      this.rich(li.createDiv(), m.text);
    };
    d.mentions.forEach(add);
  }

  caseYear(card, c, d) {
    this.rich(card.createEl('p'), d.summary);
    this.table(card, [['What sources say about when', d.when], ['Who', d.who], ['Where', d.where], ['Source', d.source]]);
    this.part(card, 'Why the vault puts it where it is', d.why);
  }

  caseFact(card, c, d) {
    card.createEl('p', { cls: 'lm-calm', text: 'The vault marks this as reported: mostly a wiki or the press tells it, and we have not checked the original.' });
    this.aboutNote(card, c, (this.index.notes.get(c.note) || {}).summary);
    this.table(card, [['Who', d.who], ['Why', d.why], ['When', d.when], ['Source', d.source]]);
  }

  caseQuote(card, c, d) {
    card.createEl('p', { cls: 'lm-calm', text: 'We know these words only through somebody else. We have not read or heard the original.' });
    this.table(card, [['Who said it', d.person], ['When', sayDate(d.date)], ['Where', d.where]]);
    this.part(card, 'What was said', d.said);
    this.part(card, 'How sure we are', d.sure);
    if (/^https?:\/\//i.test(d.url)) this.web(card.createDiv({ cls: 'lm-source' }), 'Where we read it', d.url);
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
      [board, $('.lm-shelves'), 'Four shelves of problems', 'Everything here is still unsolved. The number says how many cases a shelf holds.'],
      [board, $('.lm-shelf.is-discover'), 'Just to discover', 'Nothing is wrong with these. Others tell them, and we have not checked the original yet.'],
      star && [show(list), $('.lm-filters'), 'Inside a shelf', 'Type a word or choose a kind to make the list shorter. Click a row to open its case.'],
      star && [open, $('.lm-versions'), 'Weigh the evidence', 'Each side is shown with its source. Nobody tells you who is right: you decide.'],
      star && [open, $('.lm-actions'), 'Read more, or tell us', 'Open note shows all we have. If you know more, the link opens our form on GitHub, and nothing is sent until you send it there.'],
      star && [open, $('.lm-near'), 'Where this could lead', 'Other cases about the same names. Follow them as far as you like: Back brings you home.'],
      [board, $('.lm-search'), 'Looking for someone?', 'Type a character, place or event to see all that is open about it. Names in other languages work too.'],
      [board, () => this.randomBtn, 'Or let luck decide', 'Random problem picks a case you have not seen yet. That is all: enjoy the mysteries!'],
    ].filter(Boolean);
    this.tour = { steps, at: 0, home: this.screen };
    this.bar.inert = this.main.inert = true; // the keyboard stays with the tour
    this.showStep();
  }

  showStep() {
    const { steps, at } = this.tour;
    const [prepare, target, title, text] = steps[at];
    prepare();
    const part = target();
    if (part && this.main.contains(part)) part.scrollIntoView({ block: part.offsetHeight > this.main.clientHeight * .6 ? 'start' : 'center' });
    const el = this.tourEl;
    el.empty();
    el.show();
    this.spotEl = el.createDiv({ cls: 'lm-spot' });
    this.bubbleEl = el.createDiv({ cls: 'lm-bubble', attr: { role: 'dialog', 'aria-label': title, 'aria-describedby': 'lm-tour-text' } });
    this.bubbleEl.createDiv({ cls: 'lm-soft', text: `${at + 1} of ${steps.length}` });
    this.bubbleEl.createEl('h2', { text: title });
    this.bubbleEl.createEl('p', { text, attr: { id: 'lm-tour-text' } });
    const buttons = this.bubbleEl.createDiv({ cls: 'lm-actions' });
    const go = by => { this.tour.at += by; this.showStep(); };
    const last = at === steps.length - 1;
    const next = buttons.createEl('button', { cls: 'lm-main', text: last ? 'Start exploring' : 'Next' });
    next.onclick = () => last ? this.endTour() : go(1);
    if (at) buttons.createEl('button', { text: 'Back' }).onclick = () => go(-1);
    if (!last) buttons.createEl('button', { text: 'Skip' }).onclick = () => this.endTour();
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
    this.tourEl.empty();
    this.tourEl.hide();
    this.bar.inert = this.main.inert = false;
    this.draw(true);
  }

  /* ---- small parts ---- */

  aboutNote(card, c, summary) {
    const p = card.createEl('p');
    p.appendText('About ');
    this.name(p, c.note, c.note);
    if (summary && plainText(summary) !== c.title) this.rich(p.createSpan(), ': ' + summary);
  }

  noteButton(parent, path) {
    const b = parent.createEl('button', { cls: 'lm-main', text: 'Open note' });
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
    for (const t of tokens(text)) {
      if (t.t === 'text') parent.appendText(t.text);
      else if (t.t === 'web') this.web(parent, t.text, t.to);
      else this.name(parent, t.text, t.to);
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
    const b = parent.createEl('button', { cls: 'lm-name', text });
    b.onclick = () => known ? this.openName(name) : this.openNote(file.path);
  }
}

class LoreMysteries extends Plugin {
  async onload() {
    this.registerView(VIEW, leaf => new MysteriesView(leaf, this));
    this.addRibbonIcon('telescope', 'Open lore mysteries', () => this.open());
    this.addCommand({ id: 'open', name: 'Open lore mysteries', callback: () => this.open() });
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

module.exports = LoreMysteries;
module.exports.logic = logic;
