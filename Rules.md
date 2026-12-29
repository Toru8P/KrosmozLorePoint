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
text of WAKFU), `dub` (the series, by Russian Wikipedia) or `ours` (written by us, may change).
A different spelling is only a `name_xx` property. When a translation changes the **meaning**, explain it in the
dossier's *Names and translations* section.

## 8. Sources and copyright

- **Credit is required.** The wikis are the work of volunteers: link the exact page, never copy its text. [[Credits]] names them all.
- Each fact has a source. The best one or two links are enough.
- Write in your own words. A quote is short (under 15 words), in quotation marks, with its source.
- Every work has a note in `Sources/`, also the short and funny ones. `canon: parody` marks jokes: they can hold real facts.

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

[[Timeline]], [[Canon Conflicts]], [[Creators and Companies]], [[World of Twelve Sources]], [[Source Links]], [[Credits]], [[Translation Variants]], [[Lore Changes by Version]] and
[[Gaps]] are written by a script from the properties of the notes. Change the note, not the page, then run
`python _tools/build_vault.py` in this folder.

## 12. When an AI answers from this vault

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
- Some sources have no page, such as the text inside a game. Name the game, the version and the key instead.
- If a link is gone, tell the reader they can report it with the *Report a mistake* form at <https://github.com/Toru8P/KrosmozLorePoint/issues>.
