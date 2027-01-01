/*
 * Lets the online version open without internet. It keeps the pages in this browser, and notes and pictures you have
 * opened. Only when you press "Keep" on the home page does it fetch everything. It sends nothing anywhere.
 */
'use strict';
const STAMP = '1833bef070';
const PAGES = 'lore-pages-' + STAMP; // the page itself and the notes of this version
const PICTURES = 'lore-pictures'; // the pictures from the vault
const KEPT = 'lore-kept'; // one mark: the reader asked for everything
const SHELL = ["./", "app.webmanifest", "app.css?v=1833bef070", "app.js?v=1833bef070", "data/index.json?v=1833bef070", "plugins/lore-home.css?v=1833bef070", "plugins/lore-home.js?v=1833bef070", "plugins/lore-timeline.css?v=1833bef070", "plugins/lore-timeline.js?v=1833bef070", "plugins/lore-map.css?v=1833bef070", "plugins/lore-map.js?v=1833bef070", "plugins/lore-mysteries.css?v=1833bef070", "plugins/lore-mysteries.js?v=1833bef070", "plugins/lore-calendar.css?v=1833bef070", "plugins/lore-calendar.js?v=1833bef070", "plugins/lore-connections.css?v=1833bef070", "plugins/lore-connections.js?v=1833bef070", "plugins/lore-quests.css?v=1833bef070", "plugins/lore-quests.js?v=1833bef070", "plugins/lore-sources.css?v=1833bef070", "plugins/lore-sources.js?v=1833bef070", "plugins/lore-report.css?v=1833bef070", "plugins/lore-report.js?v=1833bef070", "icons/icon-16.png", "icons/icon-32.png", "icons/icon-192.png", "icons/night-16.png", "icons/night-32.png", "icons/night-192.png", "icons/wakfu-icon-16.png", "icons/wakfu-icon-32.png", "icons/wakfu-icon-192.png", "icons/wakfu-night-16.png", "icons/wakfu-night-32.png", "icons/wakfu-night-192.png", "icons/dofus-icon-16.png", "icons/dofus-icon-32.png", "icons/dofus-icon-192.png", "icons/dofus-night-16.png", "icons/dofus-night-32.png", "icons/dofus-night-192.png", "icons/waven-icon-16.png", "icons/waven-icon-32.png", "icons/waven-icon-192.png", "icons/waven-night-16.png", "icons/waven-night-32.png", "icons/waven-night-192.png"];
const NOTES = ["data/Canon-Conflicts.json?v=1833bef070", "data/Characters.json?v=1833bef070", "data/Community.json?v=1833bef070", "data/Companies.json?v=1833bef070", "data/Conflicts.json?v=1833bef070", "data/Contributors.json?v=1833bef070", "data/Creators-and-Companies.json?v=1833bef070", "data/Creators.json?v=1833bef070", "data/Credits.json?v=1833bef070", "data/Events.json?v=1833bef070", "data/Groups.json?v=1833bef070", "data/Items.json?v=1833bef070", "data/Lore-Changes-by-Version.json?v=1833bef070", "data/Maps.json?v=1833bef070", "data/Objects.json?v=1833bef070", "data/Peoples.json?v=1833bef070", "data/Phenomena.json?v=1833bef070", "data/Places.json?v=1833bef070", "data/Quests.json?v=1833bef070", "data/Research-help.json?v=1833bef070", "data/Rules.json?v=1833bef070", "data/Source-Links.json?v=1833bef070", "data/Sources.json?v=1833bef070", "data/Spells.json?v=1833bef070", "data/Statements.json?v=1833bef070", "data/Timeline.json?v=1833bef070", "data/Transcriptions.json?v=1833bef070", "data/Translation-Variants.json?v=1833bef070", "data/Updates.json?v=1833bef070", "data/Version-changes.json?v=1833bef070", "data/World-of-Twelve-Sources.json?v=1833bef070", "data/facts.json?v=1833bef070", "data/index.json?v=1833bef070", "data/translated-ru.json?v=1833bef070", "data/translated.json?v=1833bef070", "fonts/OpenDyslexic-Bold.woff2", "fonts/OpenDyslexic-Regular.woff2", "fonts/andika-cyrillic-400-normal.woff2", "fonts/andika-cyrillic-700-normal.woff2"];

const get = async (url, options) => {
  const answer = await fetch(url, { cache: 'no-cache', ...options });
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return answer;
};

/** A copy that knows when it was kept. A page may not read the date that another site sends with a picture. */
const dated = async answer => new Response(await answer.blob(), { status: 200, headers: { 'content-type': answer.headers.get('content-type') || 'image/webp', 'x-kept': String(Date.now()) } });

/** Puts all of these into the cache, a few at a time. What is there already is not fetched again. */
async function fill(name, urls, options, told = () => {}, copy = answer => answer) {
  const cache = await caches.open(name), left = [...urls];
  let done = 0, missed = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (left.length) {
      const url = left.shift();
      try { if (!await cache.match(url)) await cache.put(url, await copy(await get(url, options))); } catch { missed++; }
      told(++done);
    }
  }));
  return missed;
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const kept = await (await caches.open(KEPT)).match('kept');
  if (await fill(PAGES, kept ? [...SHELL, ...NOTES] : SHELL)) { await caches.delete(PAGES); throw new Error('Not everything came'); } // the old version stays
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('lore-pages-') && name !== PAGES) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') {
    if (url.href.startsWith(self.registration.scope)) event.respondWith(page(request));
  } else if (/\.(webp|png|jpe?g|gif)$/i.test(url.pathname) && !url.pathname.includes('/icons/')) event.respondWith(picture(request.url, event));
  else if (url.href.startsWith(self.registration.scope)) event.respondWith(part(request, url));
});

/** The newest page when there is internet, and the kept one when there is none or it takes too long. */
async function page(request) {
  const old = await (await caches.open(PAGES)).match('./');
  const fresh = fetch(request);
  if (!old) return fresh;
  fresh.catch(() => {});
  try { return await Promise.race([fresh.then(a => { if (!a.ok) throw new Error(a.status); return a; }), new Promise((_, no) => setTimeout(no, 4000))]); } catch { return old; }
}

async function part(request, url) {
  const cache = await caches.open(PAGES), old = await cache.match(request);
  if (old) return old;
  const answer = await fetch(request);
  if (answer.ok && url.searchParams.get('v') === STAMP) await cache.put(request, answer.clone());
  return answer;
}

async function picture(url, event) {
  const cache = await caches.open(PICTURES), old = await cache.match(url);
  const age = old && Date.now() - (Number(old.headers.get('x-kept')) || 0);
  if (old && age < 14 * 864e5) return old;
  const fresh = again(cache, url);
  if (old) { event.waitUntil(fresh.catch(() => {})); return old; } // a picture may have been replaced: the next visit shows the new one
  return fresh;
}

async function again(cache, url) {
  const answer = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (answer.ok) await cache.put(url, await dated(answer.clone()));
  return answer;
}

self.addEventListener('message', event => {
  const { ask, pictures = [] } = event.data || {}, [port] = event.ports;
  if (!port) return;
  event.waitUntil((async () => {
    try {
      if (ask === 'forget') {
        await caches.delete(KEPT);
        await caches.delete(PICTURES);
        const cache = await caches.open(PAGES);
        for (const url of NOTES) if (!url.includes('/index.json')) await cache.delete(url);
        return port.postMessage({ end: true, missed: 0, notes: 0 });
      }
      if (ask !== 'keep') return;
      const all = NOTES.length + pictures.length;
      const notes = await fill(PAGES, NOTES, {}, done => port.postMessage({ done, all }));
      if (!notes) await (await caches.open(KEPT)).put('kept', new Response('1')); // a new version then fetches all notes again
      const missed = notes + await fill(PICTURES, pictures, { mode: 'cors', credentials: 'omit', cache: 'default' }, done => port.postMessage({ done: NOTES.length + done, all }), dated);
      port.postMessage({ end: true, missed, notes });
    } catch (error) { port.postMessage({ end: true, missed: -1, notes: -1 }); }
  })());
});
