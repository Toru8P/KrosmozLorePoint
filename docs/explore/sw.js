/*
 * Lets the online version open without internet. It keeps the pages in this browser, and notes and pictures you have
 * opened. Only when you press "Keep" on the home page does it fetch everything. It sends nothing anywhere.
 */
'use strict';
const STAMP = 'a0f52c10bd';
const PAGES = 'lore-pages-' + STAMP; // the page itself and the notes of this version
const PICTURES = 'lore-pictures'; // the pictures from the vault
const KEPT = 'lore-kept'; // one mark: the reader asked for everything
const SHELL = ["./", "app.webmanifest", "app.css?v=a0f52c10bd", "app.js?v=a0f52c10bd", "data/index.json?v=a0f52c10bd", "plugins/lore-home.css?v=a0f52c10bd", "plugins/lore-home.js?v=a0f52c10bd", "plugins/lore-timeline.css?v=a0f52c10bd", "plugins/lore-timeline.js?v=a0f52c10bd", "plugins/lore-map.css?v=a0f52c10bd", "plugins/lore-map.js?v=a0f52c10bd", "plugins/lore-mysteries.css?v=a0f52c10bd", "plugins/lore-mysteries.js?v=a0f52c10bd", "plugins/lore-calendar.css?v=a0f52c10bd", "plugins/lore-calendar.js?v=a0f52c10bd", "plugins/lore-connections.css?v=a0f52c10bd", "plugins/lore-connections.js?v=a0f52c10bd", "plugins/lore-quests.css?v=a0f52c10bd", "plugins/lore-quests.js?v=a0f52c10bd", "plugins/lore-sources.css?v=a0f52c10bd", "plugins/lore-sources.js?v=a0f52c10bd", "plugins/lore-report.css?v=a0f52c10bd", "plugins/lore-report.js?v=a0f52c10bd", "icons/icon-16.png", "icons/icon-32.png", "icons/icon-192.png", "icons/night-16.png", "icons/night-32.png", "icons/night-192.png"];
const NOTES = ["data/Canon-Conflicts.json?v=a0f52c10bd", "data/Characters.json?v=a0f52c10bd", "data/Community.json?v=a0f52c10bd", "data/Companies.json?v=a0f52c10bd", "data/Conflicts.json?v=a0f52c10bd", "data/Creators-and-Companies.json?v=a0f52c10bd", "data/Creators.json?v=a0f52c10bd", "data/Credits.json?v=a0f52c10bd", "data/Events.json?v=a0f52c10bd", "data/Groups.json?v=a0f52c10bd", "data/Items.json?v=a0f52c10bd", "data/Lore-Changes-by-Version.json?v=a0f52c10bd", "data/Maps.json?v=a0f52c10bd", "data/Objects.json?v=a0f52c10bd", "data/Peoples.json?v=a0f52c10bd", "data/Phenomena.json?v=a0f52c10bd", "data/Places.json?v=a0f52c10bd", "data/Quests.json?v=a0f52c10bd", "data/Research-help.json?v=a0f52c10bd", "data/Rules.json?v=a0f52c10bd", "data/Source-Links.json?v=a0f52c10bd", "data/Sources.json?v=a0f52c10bd", "data/Spells.json?v=a0f52c10bd", "data/Statements.json?v=a0f52c10bd", "data/Timeline.json?v=a0f52c10bd", "data/Transcriptions.json?v=a0f52c10bd", "data/Translation-Variants.json?v=a0f52c10bd", "data/Updates.json?v=a0f52c10bd", "data/Version-changes.json?v=a0f52c10bd", "data/World-of-Twelve-Sources.json?v=a0f52c10bd", "data/facts.json?v=a0f52c10bd", "data/index.json?v=a0f52c10bd", "fonts/OpenDyslexic-Bold.woff2", "fonts/OpenDyslexic-Regular.woff2", "fonts/andika-cyrillic-400-normal.woff2", "fonts/andika-cyrillic-700-normal.woff2"];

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
