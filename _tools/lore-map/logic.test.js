// Tests of the Lore Map plugin (.obsidian/plugins/lore-map). Run: node --test _tools/lore-map/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');

const load = Module._load;
Module._load = function (id, ...rest) {
  if (id === 'obsidian') return { Plugin: class {}, ItemView: class {}, PluginSettingTab: class {}, Setting: class {}, Notice: class {}, debounce: f => f, setIcon() {} };
  return load.call(this, id, ...rest);
};
const VAULT = path.join(__dirname, '..', '..');
const PLUGIN = path.join(VAULT, '.obsidian/plugins/lore-map');
const { logic: L } = require(path.join(PLUGIN, 'main.js'));

/** The map notes as Obsidian would hand them over. */
const maps = fs.readdirSync(path.join(VAULT, 'Maps')).filter(f => !f.includes('.')).flatMap(game => fs.readdirSync(path.join(VAULT, 'Maps', game)).filter(f => f.endsWith('.md')).map(f => {
  const text = fs.readFileSync(path.join(VAULT, 'Maps', game, f), 'utf8');
  const fm = {};
  for (const [, key, value] of text.matchAll(/^(\w+): ?(.*)$/gm)) if (!(key in fm)) fm[key] = value.replace(/^"(.*)"$/, '$1');
  fm.points = [...text.matchAll(/^ {2}- "(.*)"$/gm)].map(m => m[1]);
  return L.readMap({ path: `Maps/${game}/${f}`, name: f.slice(0, -3), fm });
}));
const world = maps.find(m => m.name === 'Map of the World of Twelve (WAKFU)');

test('a point is read, and a broken one is left out', () => {
  assert.deepEqual(L.readPoint('Forfut | Katrepat | Map of Forfut (WAKFU) | 42.7 | 55.3 | 6.7 | 11.1'), { name: 'Forfut', place: 'Katrepat', map: 'Map of Forfut (WAKFU)', x: 42.7, y: 55.3, w: 6.7, h: 11.1 });
  assert.equal(L.readPoint('Moon Beach |  |  | 1 | 2 | 3 | 4 | La plage de Moon').fr, 'La plage de Moon');
  assert.equal(L.readPoint('Tower |  | Map of Tower | 1 | 2 | 3 | 4').place, '');
  for (const bad of ['', 'Bonta', 'Bonta | Bonta | Map | 1 | 2 | 3', 'Bonta | Bonta | Map | a | 2 | 3 | 4', 'Bonta | Bonta | Map | 1 |  | 3 | 4', ' | Bonta | Map | 1 | 2 | 3 | 4', 'Bonta | Bonta | Map | 1 | 2 | 0 | 4', null]) assert.equal(L.readPoint(bad), null, String(bad));
});

test('every map and every point of the vault can be read', () => {
  assert.equal(maps.length, 138);
  assert.equal(maps.reduce((n, m) => n + m.points.length, 0), 354);
  for (const m of maps) {
    assert.ok(m.picture && m.game && m.title, m.name);
    for (const p of m.points) assert.ok(!p.map || maps.some(o => o.name === p.map), p.name);
  }
});

test('a click in the middle of a place picks it, although boxes overlap', () => {
  for (const m of maps) for (const p of m.points) assert.equal(L.pointAt(m.points, p.x, p.y).name, p.name, m.name);
  const small = { name: 'small', x: 50, y: 50, w: 10, h: 10 }, big = { name: 'big', x: 50, y: 50, w: 60, h: 60 };
  assert.equal(L.pointAt([small, big], 52, 52), small);
  assert.equal(L.pointAt([big, small], 52, 52), small);
  assert.equal(L.pointAt([small, big], 30, 30), big);
  assert.equal(L.pointAt([small, big], 1, 1), null);
});

test('a click on a name counts for that name, also where it moved away from its place', () => {
  const name = { p: 'Monk Island', x: 100, y: 80, w: 60, h: 20 }, dot = { p: 'Bilbiza', x: 140, y: 95, w: 11, h: 11 };
  assert.equal(L.markAt([name, dot], 75, 75, 2), name);
  assert.equal(L.markAt([name, dot], 138, 97, 2), dot);
  assert.equal(L.markAt([name, dot], 128, 92, 8), dot); // a finger between both: the nearer middle
  assert.equal(L.markAt([name, dot], 10, 10, 8), null);
});

test('a finger beside a place still finds the nearest one', () => {
  const a = { name: 'a', x: 20, y: 50, w: 10, h: 10 }, b = { name: 'b', x: 40, y: 50, w: 10, h: 10 };
  assert.equal(L.nearPoint([a, b], 27, 50, 400, 200, 24), a); // 8 pixels from a, 32 from b
  assert.equal(L.nearPoint([a, b], 33, 50, 400, 200, 24), b);
  assert.equal(L.nearPoint([a, b], 80, 50, 400, 200, 24), null);
});

test('the way up, and a circle does not hang', () => {
  assert.deepEqual(L.wayUp(maps, 'Map of Bonta (WAKFU)').map(m => m.title), ['Krosmoz', 'World of Twelve', 'Bonta']);
  assert.deepEqual(L.wayUp(maps, 'Map of Bonta (Waven)').map(m => m.name), ['Map of the World of Twelve (Waven)', 'Map of Bonta (Waven)']);
  assert.deepEqual(L.wayUp([{ name: 'a', inside: 'b' }, { name: 'b', inside: 'a' }], 'a').map(m => m.name), ['b', 'a']);
  assert.deepEqual(L.wayUp([{ name: 'a', inside: 'gone' }], 'a').map(m => m.name), ['a']);
  assert.deepEqual(L.wayUp(maps, 'nothing'), []);
});

test('where a place is shown: as a point first, else its own map', () => {
  const at = (place, game) => { const s = L.whereShown(maps, place, game); return s && [s.map.name, s.point && s.point.name]; };
  assert.deepEqual(at('Bonta'), ['Map of the World of Twelve (WAKFU)', 'Bonta']);
  assert.deepEqual(at('Bonta', 'Waven'), ['Map of the World of Twelve (Waven)', 'Bonta']);
  assert.deepEqual(at('Bonta', 'DOFUS'), ['Map of the World of Twelve in 2012 (DOFUS)', 'Bonta']);
  assert.deepEqual(at('Frigost Island', 'DOFUS'), ['Map of the World of Twelve in 2012 (DOFUS)', 'Frigost Island']);
  assert.deepEqual(at('Aerdala', 'DOFUS'), ['Map of Pandala (DOFUS)', 'Aerdala']);
  assert.deepEqual(at('Vili Colony'), ['Map of the round world (Islands of Wakfu)', 'Vili Valley']);
  assert.deepEqual(at('Katrepat'), ['Map of the World of Twelve (WAKFU)', 'Forfut']);
  assert.deepEqual(at('Huppermagic School')[1], null);
  assert.equal(at('Nowhere'), null);
});

test('older maps of a land stand in one list, the newest first', () => {
  const list = name => L.versionsOf(maps, maps.find(m => m.name === name)).map(L.callVersion);
  const astrub = ['Today (WAKFU 1.94)', '2014 (WAKFU 1.37)', '2009 (WAKFU 0.107)'];
  for (const name of ['Map of Astrub (WAKFU)', 'Map of Astrub, 2014 (WAKFU)', 'Map of the island of Astrub, 2009 (WAKFU)']) assert.deepEqual(list(name), astrub);
  for (const name of ['Amakna', 'Bonta', 'Brakmar', 'Sufokia', 'Kelba', 'Incarnam Plains', 'Wabbit Island', 'Shhhudoku Kingdom']) assert.deepEqual(list(`Map of ${name} (WAKFU)`), astrub.slice(0, 2), name);
  assert.deepEqual(list('Map of the World of Twelve (DOFUS)'), ['2012 (DOFUS 2.7.6)', '2008 (DOFUS 1.24)']);
  assert.equal(list('Map of Forfut (WAKFU)').length, 1);
  for (const m of maps.filter(o => o.versionOf)) {
    const top = maps.find(o => o.name === m.versionOf);
    assert.ok(top && !top.versionOf && top.game === m.game && top.place === m.place, m.name);
  }
  assert.equal(L.whereShown(maps, 'Kelba', 'WAKFU').map.versionOf, '');
});

test('the start is the world, and the games are never mixed', () => {
  assert.equal(L.startOf(maps), world);
  assert.equal(L.startOf(maps.filter(m => m.game === 'Waven')).name, 'Map of the World of Twelve (Waven)');
  assert.equal(L.startOf(maps.filter(m => m.game === 'DOFUS')).name, 'Map of the World of Twelve in 2012 (DOFUS)'); // not Amakna, which has more places
  assert.equal(L.startOf([]), null);
  assert.equal(maps.find(m => m.name.includes('(Islands of Wakfu)')).from, 'Islands of Wakfu Xbox 360, 2011'); // the credit names the right game
  for (const m of maps) for (const up of L.wayUp(maps, m.name)) assert.equal(up.game, m.game, m.name);
});

test('all maps stand in one group', () => {
  const groups = L.groupsOf(maps);
  assert.deepEqual(groups.map(g => g.id), ['large', 'lands', 'under', 'DOFUS', 'Waven']);
  assert.equal(groups.reduce((n, g) => n + g.maps.length, 0), 138);
  assert.equal(groups[0].maps.length, 10);
  assert.equal(groups[3].maps.length, 16);
  assert.equal(groups[4].maps.length, 15);
  const of = name => groups.find(g => g.maps.some(m => m.name === name)).id;
  for (const name of ['Bonta Sewers', 'Amakna Mine', 'Schnek Cave', 'Wabbit Tunnels', 'Mineral Tower', 'Rushu\'s Palace']) assert.equal(of(`Map of ${name} (WAKFU)`), 'under', name);
  for (const name of ['Bonta', 'Forfut', 'Misty Isle', 'Wild Beach']) assert.equal(of(`Map of ${name} (WAKFU)`), 'lands', name);
});

test('the lore of a place: what happened, who, quests', () => {
  const note = (name, type, fm = {}) => ({ path: name, name, type, fm });
  const notes = [note('Late', 'event', { where: '[[Bonta]]', sort_year: 900 }), note('Early', 'event', { where: ['[[Bonta|the city]]', '[[Brakmar]]'], sort_year: 1 }), note('Undated', 'event', { where: '[[Bonta]]' }),
    note('Elsewhere', 'event', { where: '[[Brakmar]]', sort_year: 5 }), note('Bill', 'character'), note('Anna', 'character'), note('Zoe', 'character'), note('Hunt', 'quest'), note('Book', 'source')];
  const links = { Bill: { Bonta: 1 }, Zoe: { Bonta: 2 }, Bonta: { Bill: 1, Zoe: 3, Anna: 1, Book: 4 }, Hunt: { Bonta: 1 }, Elsewhere: { Bonta: 1 }, Book: { Bonta: 1 } };
  const got = L.loreOf('Bonta', notes, links, name => name);
  assert.deepEqual(got.events.map(n => n.name), ['Early', 'Late', 'Undated']);
  assert.deepEqual(got.who.map(n => n.name), ['Zoe', 'Bill', 'Anna']);
  assert.deepEqual(got.quests.map(n => n.name), ['Hunt']);
  assert.deepEqual(L.loreOf('Nowhere', notes, links, name => name), { events: [], who: [], quests: [] });
  const { before, after, undated } = L.splitEvents(got.events, 790);
  assert.deepEqual([before, after, undated].map(l => l.map(n => n.name)), [['Early'], ['Late'], ['Undated']]);
});

test('the map cannot leave the screen, and zoom keeps the spot under the pointer', () => {
  const box = { w: 800, h: 400 }, pic = { w: 1600, h: 800 };
  assert.deepEqual(L.frame(box, pic, { z: 1, cx: .1, cy: .9 }), { k: .5, x: 0, y: 0, cx: .5, cy: .5, z: 1 });
  const f = L.frame(box, pic, { z: 2, cx: 0, cy: 1 });
  assert.deepEqual([f.k, f.x, f.y], [1, 0, -400]);
  const tall = L.frame(box, { w: 400, h: 800 }, { z: 1, cx: .5, cy: .5 });
  assert.deepEqual([tall.k, tall.x, tall.y], [.5, 300, 0]);
  assert.equal(L.frame(box, pic, { z: 99, cx: .5, cy: .5 }).z, 4);
  const a = L.frame(box, pic, { z: 2, cx: .5, cy: .5 }), b = L.frame(box, pic, L.zoomed(box, pic, a, 1.5, 300, 200));
  const under = q => [(300 - q.x) / q.k, (200 - q.y) / q.k].map(Math.round);
  assert.deepEqual(under(b), under(a));
});

test('names do not cover each other', () => {
  const at = (x, y, tries = [0, 30, -30]) => ({ x, y, w: 60, h: 20, tries });
  const room = { w: 200, h: 200 };
  assert.deepEqual(L.freeSpots([at(100, 100), at(110, 100), at(100, 100), at(105, 100)], room).map(b => b && b.y), [100, 130, 70, null]);
  assert.deepEqual(L.freeSpots([at(10, 100)], room), [null]); // it would leave the map
});

test('it never writes a note and never goes online', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  for (const word of ['fetch(', 'requestUrl', 'XMLHttpRequest', 'vault.modify', 'vault.create', 'vault.delete', 'processFrontMatter', 'innerHTML', 'require(\'fs\')']) assert.ok(!code.includes(word), word);
});

test('every text of the screen has French and Russian', () => {
  const code = fs.readFileSync(path.join(PLUGIN, 'main.js'), 'utf8');
  for (const [, key] of code.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) assert.ok(L.WORDS[key.replace(/\\'/g, "'")], key);
  for (const g of L.groupsOf(maps)) assert.ok(L.WORDS[g.title], g.title);
  for (const key in L.WORDS) assert.ok(L.WORDS[key].length === 2 && L.WORDS[key].every(Boolean), key);
});
