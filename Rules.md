---
tags: [doc]
type: doc
---
# Rules of the lore vault

Only lore of the World of Twelve and the Krosmoz lives here.

## 1. One folder per name

- Every character, people, group, place, event, object and phenomenon has its own folder with a dossier of the same
  name: `Characters/Yugo/Yugo.md`. Pictures or extra notes about it go in the same folder.
- Every name in any note is a link: `[[Yugo]]`. Inside a table, write a link with other text as `[[Yugo\|he]]`.
- A property with several links is a list, one link per line. Obsidian reads `"[[Yugo]], [[Az]]"` as one link, and a click on it makes an empty note.
- The note name is the official **English** name. Other languages go in `name_fr`, `name_es`, `name_de`, `name_pt`,
  `name_ja`, `name_ru`, and in `aliases` so that Obsidian finds them.
- A god and the class named after them are two notes: `Iop (god)` and `Iops`.

## 2. Every fact answers four questions

The Facts table has **What, Who, Why, When**. When no answer was found, the cell says `Unknown`. Never guess and
never leave a cell empty.

## 3. How sure we are

| Status | Meaning |
|---|---|
| `official` | Read directly in something Ankama published: game text, game data, an Ankama page |
| `staff` | Said by an Ankama employee outside a work. Has a note in `Statements/` with who, where, when |
| `reported` | A wiki or the press says that an official work shows it. The work itself was not checked by us |
| `community` | A theory, opinion or guess by fans. Allowed **only** inside `Community/` |

A dossier may point to a theory in its *Community* section, with a link and one line. It never states it as a fact.

## 4. Dates

Years use the calendar of the Twelve: `-10000` is before year 0. Every event has `sort_year`, a number, so that it has a
place in the [[Timeline]], and `precision`:

- `exact`: a source gives the year
- `approx`: a source gives a rough date
- `placed`: **no source gives a year**; we placed it by what comes before and after, and the note says why

A "When" cell may hold a setting instead of a year: *Primitive Age* (before -211), *Age of the Dofus* (-211 to 789), *Era of Wakfu*
(from 789), *MMO present* (the time in which WAKFU is played, from 969). These labels are **ours**; they do not claim that the source names the age.

Many facts from the series carry 981 (season 1) or 982 (season 2) although the page they cite gives no year. The year then comes from
[[Ankama timeline board]], which dates both seasons.

Real-world dates (a release, a patch, an interview) are written `YYYY-MM-DD` and never mixed with in-world years.

## 5. When sources disagree

Make a note in `Conflicts/`. Do not choose a winner. The owner fills `ruling`.
One exception, by the owner on 2026-12-28: when nothing really disagrees (a name changed by translation, or a creator or an Ankama text has since
explained it), set `ruling: explained` with the reason and its source in `ruling_note`. A guess is not an explanation: those stay `open`.

## 6. When Ankama changes the lore

Make a note in `Version changes/` with the game, the version, the date, the lore before and after. In a dossier, say which
version a fact comes from when it matters.

## 7. Translations

**Russian is a label, never a source of knowledge** (by the owner, 2026-12-28). `name_ru_from` says where the name comes from: `game` (the community Russian
text of WAKFU), `dub` (the series, by Russian Wikipedia), `mail.ru` (the official Russian text of DOFUS, which adds many jokes: see [[DOFUS in Russian (Mail.Ru)]]) or `ours` (written by us, may change).

**One main name, then the others, in every language.** When a language has several names, write them in one property with ` / ` between them, the main one first: `name_ru: "Гултард / Голтард / Барабек"`. `name_ru_from` holds their sources in the same order: `"game / dub / mail.ru"`. A comma means that two sources use the same name: `"ours, mail.ru"`. The same works for `name_fr` with `name_fr_from`, and so on. The main name is the title that readers see; all the others are found by the search. To change the main name later, move the better one to the front. A joking name comes first only while there is no other.

Readers may offer translations of names, lines and whole notes through the plugin Lore Report; they come in as issues with the label `translation`.

**A translated note is a file of its own**, in any language: `Translations/ru/Yugo (ru).md`, made from the *Translation template*. A new language is a new folder.

- The English note stays the original. New facts go there first, never only into a translation.
- `from` says whose text it is: `official`, `mail.ru` (jokes, never as a fact), `reader` or `ours`. A text from a reader needs a second person who knows the language (`checked_by`).
- Under each heading a hidden line names the English part, such as `<!-- Story -->`. A part that is not translated is left out, and readers see the English there. *Sources* is never translated.
- Facts keep their English numbers and their status. The website takes the source from the English note.
- `python _tools/build_vault.py` adds a fingerprint of the English text to each hidden line and the line *Read in* to the English note. When the English changes later, it lists the part in [[Translation Variants]] under *English changed since*.
- Whole books and talks of the games stay out in every language. What can stand here is names, one line under 15 words, and our own account.

A different spelling is only a `name_xx` property. When a translation changes the **meaning**, explain it in the
dossier's *Names and translations* section.

## 8. Sources and copyright

- **Credit is required.** The wikis are the work of volunteers: link the exact page, never copy its text. [[Credits]] names them all.
- Each fact has a source. The best one or two links are enough.
- Write in your own words. A quote is short (under 15 words), in quotation marks, with its source.
- **Pictures from the games** are allowed beside a character: one of the model, one of the talk with them. A screenshot, or the picture
  from the files of an official client. Name them `Name - GAME model.webp` and
  `Name - GAME dialogue.webp`, at most 1280 pixels wide and about 300 KB, without player names or chat. The caption gives the game, the version and
  © Ankama, because these pictures are not under the vault's license. If Ankama asks us to remove one, we do. Scans, frames of episodes and
  official artwork stay out. Fourteen exceptions: the small pictures of the months and star signs from Ankama's Almanax page, in [[Calendar of the Twelve]], the small item pictures of the Krosmaster figurines
  in WAKFU, in [[Krosmaster (game in the World of Twelve)]] and beside a character who has no model, cards of the [[Wakfu TCG]] whose text tells a fact about the person, thing or event of the note. A card names its set, its year and who drew it. The fourth is the drawings of the [[Krosmaster]] figures whose text tells a fact. The fifth is pictures from the files of a game that the owner approved one by one: the ten gods of [[Krosmaga]], the goddess [[Pandawa (god)|Pandawa]] from her finisher in WAKFU, the five paintings at the end of [[Savara (video game)]], three scenes from the third browser game of [[MaxiMini]], the five characters cut out of the loading pictures of [[Wakfu The Guardians]], the class pictures of WAKFU on the pages of the twelve classes, the thirteen places in the background of [[Dofus Pets (game)]], and the people of [[Wakfu The Guardians]]. Those come from the version that the fan project [[ASHES]] rebuilt, and every caption says so. The sixth is maps from the files of a game, in `Maps/`. The seventh is [[Krosmaster]] cards made by Ankama whose text tells something about the person of the note, approved one by one by the owner. A card names its set, its year, who drew it and the site it comes from. Cards made by fans stay out. The eighth is the drawings of Ankama's story [[Yakusha - The Birth of a Dimension]], on the pages of the people, the place and the event that they show. The ninth is four drawings that Ankama showed in 2016 for the game that became [[Waven]]: [[Bouillon]], [[Aton]], Sidaire and Ripulse, one figure cut out of each. The tenth is the drawings on the cards of [[Krosmaga]], on the page of the character they show, with the name of the card. The owner approved them all together on 31 December 2026. The [[Eliacube]] shows its card too. The eleventh is one drawing by Ankama of the [[Krosmoz]] as an egg, chosen by the owner on 1 January 2027. The twelfth is the quest badges of [[Waven]], on the page of the game, on the quests that carry them and in the quest list; the owner approved them on 1 January 2027. The thirteenth is drawings cut from photos of the printed [[Wakfu (novels)]], on the pages of seven members of the [[Smisse family]], of [[Bizu]] and of the [[Floating Island]]. The owner approved them one by one on 1 January 2027, and every caption names the book and the page. The fourteenth is pictures from the books of [[DOFUS (MMORPG)|DOFUS]] 2.7.6 of August 2012: the paintings of the gods, the wanted posters, and the drawings from the books about [[Jeff Stobbs]], [[Goultard]], [[Sakai Island]] and [[Dyhas]]. They stand on the page of the one they show. The owner approved them on 1 January 2027.
- Say how a character takes part in a game. In Waven, a companion is summoned in a fight by the hero of the player; in WAKFU, a sidekick fights in the group of the hero. Do not call them playable characters: only write "you play as them" when the game says so.
- **Game text comes from the game itself**: from a client made by Ankama, with its version. Do not write internal text keys in new notes.
- **Explain the quest.** When a quest involves the character or the dialogue, say why it happens, what you are asked to do and what you get. Take the reward from the game, and write Unknown when the
  game gives no reason. No quest, no quest table.
- **Maps have their real name**, as the game writes it, and there can be more than one. Write Unknown when the game does not say.
- **Monsters** get a picture of the model in the note of their people, or in their own note. They need no picture of a talk.
- Every work has a note in `Sources/`, also the short and funny ones. `canon: parody` marks jokes: they can hold real facts.
  `canon: outside` marks works by Ankama that are not part of the lore, such as [[Princess Dragon]]. Never take a lore fact from them.

### Sites we do not use

By the owner, 2026-12-29: **[Univers Krosmoz](https://univers-krosmoz.fr/) is not a source for this vault, now or later.** Do not cite it, copy from it,
translate it or use it to check a fact. We are not linked to that project in any way: it is not our site, and we do not work with the people who run it. This is only a choice about our sources, not a judgement of their work.

If you find something there, look for the original work or another source and cite that instead. A note in `Community/Fan sites` with `use: never` marks
such a site, and the script reports every other note that cites it.

## 9. Only lore goes into this vault

Research or notes about any other project do not belong here. The people and companies behind the works do.

## 10. Real people and companies

`Creators/` and `Companies/` hold who makes the works. Only public work and public statements: no private life, family, health or home.
What a person said is a note in `Statements/`, read in the original where possible. What others say about them stands under
*Said about them*, as opinion with its source. A strange claim is not corrected in the note: it is quoted, dated and compared with the works.

### If a comment is deleted

By the owner, 2026-12-28: a comment is written down so that it survives its page. The note says all that matters in our own words, with a short quote in the
original language, who, when, the link and `saved_on` (the day we read it). When the page or comment goes, the note **stays**: set
`source_state: deleted` and `deleted_seen`, keep the old link, and keep every fact that rests on it. A deletion is not a denial.

## 11. Generated pages

[[Timeline]], [[Canon Conflicts]], [[Creators and Companies]], [[World of Twelve Sources]], [[Source Links]], [[Credits]], [[Contributors]], [[Translation Variants]], [[Lore Changes by Version]] and
[[Gaps]] are written by a script from the properties of the notes. Change the note, not the page, then run
`python _tools/build_vault.py` in this folder.

## 12. When an AI answers from this vault

[AGENTS.md](AGENTS.md) tells an AI how to answer: where to look, how long, when to show a picture and what to mention. This section holds the rules for sources.

The wikis and fan sites did the work, so an answer should send readers back to them.

- **End every answer with a list called *Sources*.** Link the exact pages behind the facts you used, as written in the note. Use the site's name in
  the link text, for example `Krosmoz wiki (French): Nox`. List only pages that support this answer, not every link in the note.
- **If you can open web pages, open each of those links once first.** This only checks that the page is still there and is the right one. The answer itself still comes
  from the notes. Then say what you found:
  - *opened*: the page is there and is about the subject.
  - *gone*: the page is missing ("not found") or now shows something else. Still name the source, say that the link is dead, and give a saved copy on
    [web.archive.org](https://web.archive.org/) if you found one and opened it. The fact stays: a dead link does not make it wrong.
  - *not checked*: you cannot open pages, or the site refused you, asked for a login or did not load. This does **not** mean the link is dead. Give it anyway. If a site
    does not allow AI tools, respect that and do not look for a way around it.
- **Never say you checked a link that you did not open**, and never invent or guess an address.
- Some sources have no page, such as the text inside a game. Name the game and the version instead.
- If a link is gone, tell the reader they can report it with the *Report a mistake* form at <https://github.com/Toru8P/KrosmozLorePoint/issues>.

## 13. Transcriptions

`Transcriptions/` holds what is said in the works, with its context: `Series` (also films and specials), `Games`, `Documents`, `Music` and `Streams`. One note per scene, song, stream, or book.

- Say what happened before, where and when it takes place, who speaks, and what each one says **in our own words**. One key line under 15 words may stay in the
  original language. No full scripts and no lyrics.
- `speakers` lists everyone who speaks. Each of them with a note in `Characters/` or `Creators/` links back under *Dialogues*. The script reports a missing side.
- **Who speaks is often not written in game text.** `speakers_from: shown` means that we saw it in the game or video, that an official text names the speaker, or that the words themselves leave no doubt.
  Otherwise write "a speaker without a name". Do not guess. `inferred` stays only where the owner agreed to it, and `(?)` stands after the name.
  An inferred speaker never supports an `official` fact in a dossier.
- **Documents** are the books, diaries, letters, notices and graves that can be read in a game. The note says what kind of text it is, who wrote it (`author`), when it is set,
  and what each part tells, in our own words. An author with a note in `Characters/` links back under *Documents*. What a book claims is the word of its author, not proof.
- Music names its `performers`. Those links go one way only.
- A stream has the time of each point. Where the exact words carry the meaning, it may keep several short quotes in the original language, each under 15 words (by the owner, 2026-12-31). One claim that matters gets its own note in `Statements/`, and the two link to each other. Section 10 applies: public work only.

## 14. Quests

`Quests/` has one note per quest of a game. Its name ends with `(quest)`, because many quests are called like a person or a place.

- The table says the reason, what you are asked to do, and what you get. Name the people: nobody knows who "he" is in a note that stands alone.
- *Who and where* links the people, the places and the scene where the quest is told. That is what draws the lines in Lore Connections.
- *Comes after* and *Leads to* give the order, only when the game shows it. The two notes name each other, and the script reports a missing side.
- A page of a character may list its quests in a table too. The name in that table links to the note of the quest. The script reports a missing link.
- Tasks that only ask for a number of monsters or items, and tell nothing, need no note.

## 15. Items

`Items/` has one note per thing in a game that tells something about a person, a place or the past. Most descriptions of items are jokes: those need no note.
A great object of the story, such as a Dofus with its own history, has a dossier in `Objects/` instead. Say if the game tells it as a fact or as a legend.

## 16. Marks

- `in_wakfu` and `in_dofus` stand on every character, because each game has its own answer. `met`: you meet them there, and the note says where.
  `only named`: a quest, talk, book or item names them, and we looked and found no meeting. `named`: a text names them, but nobody has looked for a meeting.
  `not checked`: nobody has looked at all. When in doubt, write `not checked`.
- `monster: true` stands on a character that is a monster or a boss, not a person of the story. Lore Connections shows them apart. When in doubt, leave it out.
- `mark` can stand on any note: `mark: [not canon]`, `mark: [removed from game]`, `mark: [alternative story]`, or several. Set it only when a source says so, and name the source in the note.
- `alternative story` stands on works, events and places of another world or another course of history, such as [[Etatim]] in [[Wakfu Raiders]]. What happens there is no proof for the main [[World of Twelve]]. A character who also lives in the main world does not get it.
- `big: true` in a note in `Version changes/` marks a big change of the lore: a new people, a new or rewritten origin, a world event, or a story that was dropped. The timeline shows these first.
  `not canon` also needs `mark_by`, which is `official` or `opinion`, and `mark_reason`, which names the source or says why.
  In Lore Connections a right click on a circle sets the mark or takes it off.

## 17. Spells

`Spells/` has one note per class, with the spells from a game that tell something about it.

- Say what the class does with the spell. When the text itself tells something about the god, the class or its past, add that and write "The text says". No damage, costs or levels.
- Write only what the game says. Leave out what we think a spell means for the class.
- A spell is also a rule of a game. It is not an event of the story.
- Always name the game and its version. Spells change often.

## 18. Maps

`Maps/` has one note per map of a game, with its picture. The name says the game: `Map of Bonta (WAKFU)`, `Map of Bonta (Waven)`. Each game draws the world in its own way, so maps of two games are never joined into one.

- `kind` is `world map`, which leads to other maps, or `area map`. `place` links the note of the place it shows. `inside` links the larger map on which it is found.
- `version_of` stands only on an older map. It links the newest map of the same land in the same game, and the plugin Lore Map then shows both in one list of versions. The name of the older map ends with its year: `Map of Bonta, 2014 (WAKFU)`.
- `points` lists what stands on the map, one line each: `name | note of the place | its own map | x | y | width | height`. The numbers are percent of the picture. `x` and `y` are the middle. The French name may stand at the end, after one more `|`, when the place has no map of its own.
- Take a position from the files of the game. If the game does not give one, leave the point out. Never guess it.
- A place without a note keeps its name, and the second part stays empty.
- Pictures: at most 1600 pixels wide and about 400 KB, with the game, the version and © Ankama under them. Homes of players and arenas for fights between players are left out.

## 19. Music of a place

A place may have the part *Music*, before *Facts*: where a tune plays, how long it is and where else it is heard. A class has it for its temple.

- Take it from the files of the game and name the game and its version. Tunes without a title get none from us.
- Only words. The music itself stays out of the vault.
