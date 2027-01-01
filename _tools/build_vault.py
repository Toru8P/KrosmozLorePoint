"""Checks every note and writes the generated pages.

Run in the vault folder: python _tools/build_vault.py [--check]
--check only reports problems. PyYAML is needed.
"""
import collections
import datetime
import hashlib
import os
import re
import sys
import urllib.parse

import yaml

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import translations  # noqa: E402  the notes in other languages

VAULT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOLDERS = {
    "Characters": "character", "Peoples": "people", "Groups": "group", "Places": "place", "Events": "event",
    "Objects": "object", "Phenomena": "phenomenon", "Sources": "source", "Statements": "statement",
    "Conflicts": "conflict", "Version changes": "version-change", "Community": "community",
    "Creators": "creator", "Companies": "company", "Transcriptions": "transcription", "Quests": "quest", "Items": "item", "Spells": "spells",
    "Maps": "map",
}
DOSSIERS = {"character", "people", "group", "place", "event", "object", "phenomenon", "creator", "company"}
NEEDED = {
    "event": ["sort_year", "when", "precision", "who", "where", "why", "status", "source"],
    "source": ["medium", "canon", "release"],
    "statement": ["person", "role", "date", "where_said", "checked", "saved_on", "source_state"],
    "conflict": ["about", "version_a", "source_a", "version_b", "source_b", "official_answer", "ruling"],
    "version-change": ["game", "version", "date", "kind", "before", "after"],
    "community": ["kind", "author", "official_reaction"],
    "creator": ["kind", "role", "works"],
    "company": ["kind", "role", "works"],
    "transcription": ["kind", "part", "language", "status"],
    "quest": ["work", "part", "when", "status"],
    "item": ["work", "kind", "when", "status"],
    "spells": ["work", "people", "status"],
    "map": ["work", "version", "kind", "picture", "status"],
    "character": ["in_wakfu", "in_dofus"],
}
SPOKEN = ["work", "speakers", "speakers_from"]
NEEDED_BY_KIND = {
    "scene": SPOKEN, "game dialogue": SPOKEN, "music": ["work", "performers"],
    "stream": ["date", "speakers", "saved_on", "source_state"], "document": ["work", "author"],
}
MARKS = {"not canon", "removed from game", "alternative story"}
LANGS = ["fr", "es", "de", "pt", "ja"]
FACT_STATUS = {"official", "staff", "reported"}
LINK = re.compile(r"\[\[([^\]|#\\]+)(?:#[^\]|\\]*)?(?:\\?\|[^\]]*)?\]\]")
CELL = re.compile(r"(?<!\\)\|")
PICTURE = re.compile(r"!\[[^\]]*\]\((?:<([^>\n]+)>|((?:[^\s()<>]|\([^\s()]*\))+))(?:\s+\"[^\"\n]*\")?\)")
PICTURE_FILES = (".png", ".jpg", ".jpeg", ".webp", ".gif")


def props_of(text):
    """The properties of a text, or nothing when they cannot be read."""
    match = re.match(r"---\r?\n(.*?)\r?\n---\r?\n?", text, re.S)
    try:
        return (yaml.safe_load(match.group(1)) if match else None) or {}
    except yaml.YAMLError:
        return {}


def load():
    notes, problems = {}, []
    for root, dirs, files in os.walk(VAULT):
        dirs[:] = [d for d in dirs if not d.startswith((".", "_"))]
        for file in files:
            if not file.endswith(".md"):
                continue
            path = os.path.join(root, file)
            rel = os.path.relpath(path, VAULT).replace(os.sep, "/")
            with open(path, encoding="utf-8-sig") as handle:
                text = handle.read()
            if rel.startswith(("Templates/", translations.FOLDER + "/")):  # translations are checked by translations.py
                continue
            props, body = {}, text
            match = re.match(r"---\r?\n(.*?)\r?\n---\r?\n?", text, re.S)
            if match:
                body = text[match.end():]
                try:
                    props = yaml.safe_load(match.group(1)) or {}
                except yaml.YAMLError as error:
                    problems.append((rel, "bad properties: " + str(error).replace("\n", " ")[:160]))
            elif "/" in rel:
                problems.append((rel, "no properties"))
            name = file[:-3]
            if name in notes:
                problems.append((rel, f"same name as {notes[name]['rel']}"))
            notes[name] = {"rel": rel, "props": props, "body": body, "text": text}
    return notes, problems


def check(notes, problems):
    known = {n.lower() for n in notes}
    owners = {}
    for name, note in notes.items():
        for alias in note["props"].get("aliases") or []:
            owners.setdefault(str(alias).lower(), name)
    banned = {n: site_of(str(x["props"].get("url"))) for n, x in notes.items() if x["props"].get("use") == "never"}
    missing = collections.Counter()
    unknown = collections.Counter()
    facts = 0
    for name, note in notes.items():
        rel, props, body = note["rel"], note["props"], note["body"]
        top = rel.split("/")[0]
        if top not in FOLDERS:
            continue
        kind = props.get("type")
        if kind != FOLDERS[top]:
            problems.append((rel, f"type is {kind}, the folder needs {FOLDERS[top]}"))
        if kind in DOSSIERS and rel != f"{top}/{name}/{name}.md":
            problems.append((rel, "a dossier must be in a folder with its own name"))
        by_kind = NEEDED_BY_KIND.get(str(props.get("kind")), []) if kind == "transcription" else []
        for field in ["summary"] + NEEDED.get(kind, []) + by_kind:
            if props.get(field) in (None, "", []):
                problems.append((rel, f"property {field} is empty"))
        for field, value in props.items():
            for item in value if isinstance(value, list) else [value]:
                if isinstance(item, str) and re.match(r"\[\[.*\[\[.*\]\]$", item.strip(), re.S):
                    problems.append((rel, f"property {field} has several links in one text, make it a list"))
        for field in ("in_wakfu", "in_dofus") if kind == "character" else ():
            if props.get(field) not in ("met", "only named", "named", "not named", "not checked"):
                problems.append((rel, f"{field} must be met, only named, named, not named or not checked"))
        marks = props.get("mark") or []
        if not set(marks if isinstance(marks, list) else [marks]) <= MARKS:
            problems.append((rel, "mark must be not canon, removed from game or alternative story"))
        if "not canon" in marks and (props.get("mark_by") not in ("official", "opinion") or not props.get("mark_reason")):
            problems.append((rel, "not canon needs mark_by, official or opinion, and mark_reason"))
        if kind == "event" and not isinstance(props.get("sort_year"), (int, float)):
            problems.append((rel, "sort_year must be a number"))
        if kind == "event" and props.get("precision") not in ("exact", "approx", "placed"):
            problems.append((rel, "precision must be exact, approx or placed"))
        for site, host in banned.items():
            if name != site and (host in note["text"].lower() or f"[[{site}" in note["text"]):
                problems.append((rel, f"cites {site}, a site we do not use (Rules, section 8)"))
        if "http" not in note["text"] and "(game files, no web page)" not in note["text"]:
            problems.append((rel, "no source link"))
        if "\\\\|" in note["text"]:
            problems.append((rel, "a link has two backslashes before |, needs one"))
        if "One line" == props.get("summary") or "[title](url)" in note["text"]:
            problems.append((rel, "template text left in"))
        if kind in DOSSIERS:
            section = re.search(r"^## Facts\s*\n(.*?)(?=^## |\Z)", body, re.S | re.M)
            rows = [r for r in (section.group(1).splitlines() if section else []) if re.match(r"\|\s*\d+", r)]
            table = re.search(r"^\| # \|.*\n\|.*\n((?:\|.*\n?)*)", section.group(1) if section else "", re.M)
            for row in table.group(1).splitlines() if table else []:
                if not re.match(r"\|\s*\d+\s*\|", row):
                    problems.append((rel, "a fact has no number: " + row[:60]))
            numbers = [re.match(r"\|\s*(\d+)", r).group(1) for r in rows]
            if len(set(numbers)) != len(numbers):
                problems.append((rel, "two facts have the same number"))
            if not rows:
                problems.append((rel, "no facts table"))
            for row in rows:
                cells = [c.strip() for c in CELL.split(row.strip().strip("|"))]
                facts += 1
                if len(cells) != 7:
                    problems.append((rel, f"fact {cells[0]} has {len(cells)} cells, needs 7"))
                    continue
                if not all(cells):
                    problems.append((rel, f"fact {cells[0]} has an empty cell"))
                if cells[5].strip("`").lower() not in FACT_STATUS:
                    problems.append((rel, f"fact {cells[0]} has status '{cells[5]}'"))
                unknown[name] += sum(c.lower().startswith("unknown") for c in cells[2:5])
        for target in LINK.findall(note["text"]):
            target = target.strip().split("/")[-1]
            if target.lower() not in known and not target.endswith(".base"):
                missing[target] += 1
    check_dialogues(notes, problems, owners)
    check_quests(notes, problems)
    check_documents(notes, problems)
    check_maps(notes, problems)
    check_pictures(notes, problems)
    return missing, owners, unknown, facts


def linked(text):
    return {target.strip().split("/")[-1].lower() for target in LINK.findall(text)}


def names_in(value):
    """The names a property links to. YAML reads [[Ann]] without quotes as a list in a list."""
    if isinstance(value, list):
        if len(value) == 1 and isinstance(value[0], list):
            return {str(item).lower() for item in value[0]}
        return set().union(*(names_in(item) for item in value))
    return linked(str(value or ""))


def check_dialogues(notes, problems, owners):
    """Characters and creators link to the transcriptions they speak in, and the transcriptions name them."""
    speakers = {}
    real = {name.lower(): name for name in notes}
    for name, note in notes.items():
        props = note["props"]
        if props.get("type") != "transcription":
            continue
        speakers[name.lower()] = {who if who in real else owners.get(who, who).lower() for who in names_in(props.get("speakers"))}
        if props.get("kind") and str(props["kind"]) not in NEEDED_BY_KIND:
            problems.append((note["rel"], "kind must be scene, game dialogue, music, stream or document"))
        if str(props.get("speakers_from") or "shown") not in ("shown", "inferred"):
            problems.append((note["rel"], "speakers_from must be shown or inferred"))
        if props.get("status") and str(props["status"]) not in FACT_STATUS:
            problems.append((note["rel"], "status must be official, staff or reported"))
    for name, note in notes.items():
        if note["props"].get("type") not in ("character", "creator"):
            continue
        listed = linked(section_of(note["body"], "Dialogues")) & set(speakers)
        spoken = {talk for talk, people in speakers.items() if name.lower() in people}
        for talk in sorted(spoken - listed):
            problems.append((note["rel"], f"speaks in [[{real[talk]}]], but has no link to it under Dialogues"))
        for talk in sorted(listed - spoken):
            problems.append((note["rel"], f"Dialogues links [[{real[talk]}]], but it does not name {name} in speakers"))


def check_quests(notes, problems):
    """A quest has its reason, task and reward, and a table that names a quest links to its note."""
    for name, note in notes.items():
        if note["props"].get("type") == "quest":
            if not name.endswith(" (quest)"):
                problems.append((note["rel"], "the name of a quest note ends with (quest)"))
            rows = [r for r in section_of(note["body"], "The quest").splitlines() if r.startswith("| ")][1:]
            if len(rows) != 1 or len(CELL.split(rows[0].strip().strip("|"))) != 3:
                problems.append((note["rel"], "The quest needs one row: the reason, the task, the reward"))
            if str(note["props"].get("status")) not in FACT_STATUS:
                problems.append((note["rel"], "status must be official, staff or reported"))
        for row, back in (("Comes after", "Leads to"), ("Leads to", "Comes after")):
            line = re.search(rf"^\| {row} \|(.*)$", note["body"], re.M) if note["props"].get("type") == "quest" else None
            for other in linked(line.group(1)) if line else ():
                found = next((n for n in notes if n.lower() == other), None)
                answer = re.search(rf"^\| {back} \|(.*)$", notes[found]["body"], re.M) if found else None
                if found and (not answer or name.lower() not in linked(answer.group(1))):
                    problems.append((note["rel"], f"{row} names [[{found}]], but that note does not say {back} this one"))
        for table in re.findall(r"^\| Quest \|.*\n\|[-| ]+\n((?:\|.*\n?)+)", note["body"], re.M):
            for row in table.strip().splitlines():
                if "(quest)" not in CELL.split(row.strip().strip("|"))[0] and "|" in row:
                    problems.append((note["rel"], f"this quest has no link to its note: {row[:60]}"))


def check_documents(notes, problems):
    """A character who wrote a book, diary or letter links to it under Documents."""
    real = {name.lower(): name for name in notes}
    for name, note in notes.items():
        if note["props"].get("type") != "transcription" or note["props"].get("kind") != "document":
            continue
        for who in names_in(note["props"].get("author")):
            writer = notes.get(real.get(who))
            if writer and writer["props"].get("type") in ("character", "creator") \
                    and name.lower() not in linked(section_of(writer["body"], "Documents")):
                problems.append((writer["rel"], f"wrote [[{name}]], but has no link to it under Documents"))


def check_maps(notes, problems):
    """Every point of a map has a name, a known place, a known map and four numbers in percent of the picture."""
    known = {name.lower(): note["props"] for name, note in notes.items()}
    for note in notes.values():
        if note["props"].get("type") != "map":
            continue
        rel, props = note["rel"], note["props"]
        if not os.path.isfile(os.path.join(VAULT, os.path.dirname(rel), str(props.get("picture")))):
            problems.append((rel, f"picture {props.get('picture')} does not exist"))
        for name in names_in(props.get("version_of")):
            newer = known.get(name, {})
            if newer.get("type") != "map" or newer.get("version_of") or newer.get("work") != props.get("work"):
                problems.append((rel, f"version_of must name the newest map of the same game: {name}"))
        for point in props.get("points") or []:
            cells = [c.strip() for c in str(point).split("|")]
            if len(cells) not in (7, 8) or not cells[0]:
                problems.append((rel, f"a point needs name, place, map, x, y, width, height: {point}"))
                continue
            for name, kind in ((cells[1], "place"), (cells[2], "map")):
                if name and notes.get(name, {"props": {}})["props"].get("type") != kind:
                    problems.append((rel, f"point {cells[0]}: there is no {kind} called {name}"))
            try:
                inside = all(0 <= float(c) <= 100 for c in cells[3:5]) and all(0 < float(c) <= 100 for c in cells[5:7])
            except ValueError:
                inside = False
            if not inside:
                problems.append((rel, f"point {cells[0]}: the four numbers must be percent of the picture"))


def check_pictures(notes, problems):
    """Every picture a note shows exists, and every picture beside a character is shown."""
    shown = set()
    for note in notes.values():
        folder = os.path.dirname(os.path.join(VAULT, note["rel"]))
        if len(PICTURE.findall(note["text"])) < len(re.findall(r"!\[[^\]]*\]\(", note["text"])):
            problems.append((note["rel"], "a picture link with spaces needs < > around the path"))
        for target in (a or b for a, b in PICTURE.findall(note["text"])):
            if target.startswith("http"):
                continue
            path = os.path.normpath(os.path.join(folder, urllib.parse.unquote(target)))
            shown.add(os.path.normcase(path))
            if not os.path.isfile(path):
                problems.append((note["rel"], f"picture {target} does not exist"))
            elif os.path.basename(os.path.realpath(path)) != os.path.basename(path):  # Windows does not mind, GitHub does
                problems.append((note["rel"], f"picture {target} is written {os.path.basename(os.path.realpath(path))} on disk"))
    for root, _, files in os.walk(os.path.join(VAULT, "Characters")):
        for file in files:
            path = os.path.normpath(os.path.join(root, file))
            if file.lower().endswith(PICTURE_FILES) and os.path.normcase(path) not in shown:
                problems.append((os.path.relpath(path, VAULT).replace(os.sep, "/"), "no note shows this picture"))


def link(name, text=None):
    return f"[[{name}\\|{text}]]" if text else f"[[{name}]]"


def cell(value):
    if value is None or value == "" or value == []:
        return "Unknown"
    if isinstance(value, list):
        value = ", ".join(str(v) for v in value)
    value = str(value).replace("\n", " ").replace("\r", "")
    return re.sub(r"(?<!\\)\|", r"\\|", value)


def table(head, rows):
    return "\n".join(["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
                     + ["| " + " | ".join(row) + " |" for row in rows])


def page(name, intro, body, folder=""):
    text = ("---\ntags: [generated]\ntype: generated\n---\n"
            f"# {name}\n\n{intro}\n\n*Written by `_tools/build_vault.py`. Change the notes, not this page.*\n\n{body}\n")
    with open(os.path.join(VAULT, folder, name + ".md"), "w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)


ERAS = [(-1e12, "Before the calendar: creation and the first peoples"), (-9999.5, "Primitive Age (-10000 to -1)"),
        (0, "Age of the Dofus (year 0 to 649)"), (650, "Ogrest's Chaos and after (650 to 968)"),
        (969, "Era of Wakfu (969 and later)")]


def write_pages(notes, missing, unknown, translated=()):
    of = lambda kind: [(n, x["props"]) for n, x in notes.items() if x["props"].get("type") == kind]

    events = sorted((e for e in of("event") if isinstance(e[1].get("sort_year"), (int, float))),
                    key=lambda e: (e[1]["sort_year"], e[0]))
    parts = []
    for i, (start, title) in enumerate(ERAS):
        end = ERAS[i + 1][0] if i + 1 < len(ERAS) else 1e12
        rows = [[cell(p.get("when")), cell(p.get("precision")), link(n), cell(p.get("summary")), cell(p.get("who")),
                 cell(p.get("where")), cell(p.get("why")), cell(p.get("status")), cell(p.get("source"))]
                for n, p in events if start <= p["sort_year"] < end]
        if rows:
            parts.append(f"## {title}\n\n" + table(
                ["When", "Precision", "Event", "What", "Who", "Where", "Why", "Status", "Source"], rows))
    page("Timeline", "Every event of the vault in order of in-world time. `exact`: a source gives the year. `approx`: a "
         "rough date from a source. `placed`: **no source gives a year**, we put it here by what comes before and after; "
         "the event's note says why.", "\n\n".join(parts))

    conflicts = sorted(of("conflict"), key=lambda c: (c[1].get("ruling") != "open", c[1].get("severity") != "major", c[0]))
    rows = [[link(n), cell(p.get("kind")), cell(p.get("severity")), cell(p.get("about")),
             f"{cell(p.get('version_a'))} ({cell(p.get('source_a'))})", f"{cell(p.get('version_b'))} ({cell(p.get('source_b'))})",
             cell(p.get("official_answer")), cell(p.get("suggestion")), f"**{cell(p.get('ruling'))}** {p.get('ruling_note') or ''}"]
            for n, p in conflicts]
    page("Canon Conflicts", "Places where sources disagree. **To rule on one:** type in the *ruling* and *ruling_note* "
         "columns of the first table; they are saved in the conflict's note.\n\n![[Conflicts to rule on.base]]",
         "## Full table\n\n" + table(["Conflict", "Kind", "Severity", "About", "Version A", "Version B",
                                      "Official answer", "What would solve it", "Ruling"], rows))

    order = {"main": 0, "side": 1, "unclear": 2, "parody": 3}
    works = sorted(of("source"), key=lambda s: (str(s[1].get("release") or "9999"), s[0]))
    rows = [[cell(p.get("release")), link(n), cell(p.get("name_fr")), cell(p.get("medium")), cell(p.get("canon")),
             cell(p.get("in_world")), cell(p.get("summary")), cell(p.get("official_url"))] for n, p in works if p.get("canon") != "outside"]
    outside = [[cell(p.get("release")), link(n), cell(p.get("name_fr")), cell(p.get("medium")), cell(p.get("summary"))]
               for n, p in works if p.get("canon") == "outside"]
    counts = collections.Counter(p.get("canon") for _, p in works if p.get("canon") != "outside")
    page("World of Twelve Sources", "Every work set in the World of Twelve, with a link to its specification. Canon level: "
         + ", ".join(f"{k} {v}" for k, v in sorted(counts.items(), key=lambda x: order.get(x[0], 9)))
         + ". The canon level is our reading unless the note names an official statement.",
         table(["Released", "Work", "French title", "Medium", "Canon level", "Set in", "What it is", "Official page"], rows)
         + ("\n\n## Not part of the lore\n\nWorks by Ankama that are not set in the World of Twelve. Never take a lore fact from them.\n\n"
            + table(["Released", "Work", "French title", "Medium", "What it is"], outside) if outside else ""))

    parts = []
    for title, kind in (("Characters", "character"), ("Places", "place"), ("Peoples", "people"), ("Groups", "group"),
                        ("Objects", "object"), ("Phenomena", "phenomenon"), ("Works", "source")):
        rows = []
        for n, x in sorted(notes.items(), key=lambda t: t[0].lower()):
            p = x["props"]
            if p.get("type") != kind:
                continue
            section = re.search(r"^## Names and translations\s*\n(.*?)(?=^## |\Z)", x["body"], re.S | re.M)
            explained = section and not section.group(1).strip().lower().startswith("none found")
            others = ", ".join(f"{l}: {p['name_' + l]}" for l in LANGS if l != "fr" and p.get("name_" + l))
            rows.append([link(n), cell(p.get("name_fr") or "?"), cell(p.get("name_ru") or "?"), cell(p.get("name_ru_from") or "-"),
                         cell(others or "-"), "yes" if explained else "-"])
        parts.append(f"## {title}\n\n" + table(["English", "French", "Russian", "Russian from", "Other languages", "Explained"], rows))
    if translated:
        who = lambda p: cell(p.get("by") or ("written by us, may change" if p.get("from") == "ours" else p.get("from")))
        parts.insert(0, "## Translated notes\n\n" + table(["Note", "Language", "Written by", "Checked by", "Parts in this language", "English changed since"], [
            [link(of), translations.NATIVE.get(lang, lang), who(p), cell(p.get("checked_by") or "Nobody yet"), cell(list(have)), cell(late or "-")]
            for _, of, lang, p, have, late in sorted(translated, key=lambda t: (t[2], t[1].lower()))]))
    page("Translation Variants", "Every name in English, French and Russian. **?** = no source found yet. "
         "**Russian is a label, not a source of knowledge:** *game* = the community Russian text of WAKFU, *dub* = the series and "
         "works, by Russian Wikipedia, *mail.ru* = the official Russian text of DOFUS with its many jokes ([[DOFUS in Russian (Mail.Ru)]]), *ours* = written by us, may change. "
         "The first name is the main one; the sources stand in the same order. The game text writes Элиотроп for both Eliatrope and Eliotrope. *Explained* means that the dossier's section "
         "*Names and translations* says how the meaning or the name differs.", "\n\n".join(parts))

    changes = sorted(of("version-change"), key=lambda c: (str(c[1].get("game")), str(c[1].get("date")), c[0]))
    parts = []
    for game in dict.fromkeys(str(p.get("game")) for _, p in changes):
        rows = [[cell(p.get("version")), cell(p.get("date")), link(n), cell(p.get("kind")), cell(p.get("before")),
                 cell(p.get("after")), cell(p.get("about")), cell(p.get("status")), cell(p.get("source"))]
                for n, p in changes if str(p.get("game")) == game]
        parts.append(f"## {game}\n\n" + table(["Version", "Real date", "Change", "Kind", "Before", "After", "About",
                                               "Status", "Source"], rows))
    page("Lore Changes by Version", "Lore that Ankama added, changed or removed in a game version, by real date.",
         "\n\n".join(parts))

    people = sorted(of("creator"), key=lambda c: c[0].lower())
    firms = sorted(of("company"), key=lambda c: c[0].lower())
    said = collections.Counter(str(p.get("person")).lower() for _, p in of("statement"))
    rows = [[link(n), cell(p.get("kind")), cell(p.get("role")), cell(p.get("works")), cell(p.get("companies")), cell(p.get("active")),
             str(sum(count for who, count in said.items()
                     if any(re.search(rf"\b{re.escape(str(x).lower())}\b", who) for x in [n] + (p.get("aliases") or []))) or "-")]
            for n, p in people]
    firm_rows = [[link(n), cell(p.get("kind")), cell(p.get("country")), cell(p.get("role")), cell(p.get("works")), cell(p.get("active"))]
                 for n, p in firms]
    page("Creators and Companies", "The real people and companies behind the World of Twelve: public work only. *Own comments* counts "
         "the notes in `Statements/`.",
         "## Creators\n\n" + table(["Name", "Kind", "Role", "Works", "Companies", "Active", "Own comments"], rows)
         + "\n\n## Companies\n\n" + table(["Name", "Kind", "Country", "Role", "Works", "Active"], firm_rows))

    page("Gaps", "What is still open, one row per name, the biggest gaps first. The numbers under *who*, *why* and *when* "
         "are the rows of the dossier's Facts table where the answer is `Unknown`.",
         table(["Name", "Folder", "Gap", "Who is unknown", "Why is unknown", "When is unknown", "Open questions",
                "Links to it"], gap_rows(notes, missing)), "Research help")


def section_of(body, title):
    found = re.search(rf"^## {title}\s*\n(.*?)(?=^## |\Z)", body, re.S | re.M)
    return found.group(1) if found else ""


def gap_rows(notes, missing):
    links = collections.Counter(t.strip().split("/")[-1].lower() for x in notes.values() for t in LINK.findall(x["text"]))
    rows = [(1000 + count, [link(name), "-", "**No dossier yet**", "-", "-", "-", "-", str(count)])
            for name, count in missing.items()]
    for name, note in notes.items():
        props = note["props"]
        if props.get("type") not in DOSSIERS:
            continue
        unknown = {2: [], 3: [], 4: []}
        for line in section_of(note["body"], "Facts").splitlines():
            cells = [c.strip() for c in CELL.split(line.strip().strip("|"))]
            if len(cells) == 7 and cells[0].isdigit():
                for column, numbers in unknown.items():
                    if cells[column].lower().startswith("unknown"):
                        numbers.append(cells[0])
        questions = [q.strip(" -*") for q in section_of(note["body"], "Not known").splitlines() if q.strip().startswith(("-", "*"))]
        questions = [q for q in questions if q and not q.lower().startswith("none")]
        kinds = ["no year in any source"] if props.get("precision") == "placed" else []
        kinds += ["facts not complete"] if any(unknown.values()) else []
        kinds += ["open questions"] if questions else []
        if kinds:
            size = sum(map(len, unknown.values())) + len(questions) + (1 if "no year in any source" in kinds else 0)
            rows.append((size, [link(name), note["rel"].split("/")[0], ", ".join(kinds)]
                         + [", ".join(unknown[c]) or "-" for c in (2, 3, 4)]
                         + [cell("<br>".join(questions) or "-"), str(links[name.lower()])]))
    return [row for _, row in sorted(rows, key=lambda r: (-r[0], r[1][0]))]


URL = r"https?://(?:[^\s()<>\"|\]\\]|\([^\s()<>|]*\))+"
TITLED = re.compile(r"\[([^\[\]]+)\]\((" + URL + r")\)")
ARCHIVE = re.compile(r"https?://web\.archive\.org/web/[^/]+/(.+)")
ANKAMA_SITES = ("ankama.com", "ankama-shop.com", "dofus.com", "wakfu.com", "krosmoz.com", "waven-game.com")


def site_of(url):
    copy = ARCHIVE.match(url)
    host = re.sub(r"^https?://", "", copy.group(1) if copy else url).split("/")[0].split(":")[0].lower()
    return re.sub(r"^www\.", "", host)


def of_site(host, site):
    return host == site or host.endswith("." + site)


WIKIPEDIA = [("Wikipedia (French)", "fr.wikipedia.org"), ("Wikipedia (English)", "en.wikipedia.org"),
             ("Wikipedia (Russian)", "ru.wikipedia.org")]
CC = "https://creativecommons.org/licenses/"


# Readers who helped, in the order they came: name, their page (may be empty), what they sent, their issues on GitHub (may be empty).
CONTRIBUTORS = [
    ("kayner1004", "https://github.com/kayner1004", "Another date for the creation of the Primordial Dofus, three sources about the lore, and two songs, [[Goddess (song)]] and [[Osamodas (song)]], with the place where Goddess plays in Waven. Links to 16 music albums, which led to [[Waven soundtracks]] and to the songs of [[Dove]], [[Mandhal]] and the [[Wabbits]]. Also the order of the page \"Where to start\" on the home page: what to watch and read first, and which works go with each other", [1, 2]),
]


def contributors_page():
    """Contributors: the readers who sent something, each with what it was."""
    page("Contributors", "Readers who sent us a find, a correction or a translation. Thank you!",
         table(["Who", "What they sent", "Where"],
               [[f"[{cell(n)}]({u})" if u else cell(n), cell(w),
                 ", ".join(f"[Issue {i}](https://github.com/Toru8P/KrosmozLorePoint/issues/{i})" for i in found) or "Told us directly"]
                for n, u, w, found in CONTRIBUTORS])
         + "\n\n## How to join\n\n[Open an issue](https://github.com/Toru8P/KrosmozLorePoint/issues/new/choose) or use the plugin Lore Report. "
           "If you are on this list and want your name changed or removed, please tell us.\n\n"
           "The wikis, sites and works behind this vault are in [[Credits]].")


def credits_page(sites, notes, fan_sites):
    """Credits: everybody whose pages the notes use. The wikis come first, because their licence asks for credit."""
    language = lambda url: (re.search(r"fandom\.com/(fr|es|de)/", url) or [None, "en"])[1]
    cited = lambda entries: (len(entries), len(set().union(*(e["notes"] for e in entries))) if entries else 0)
    rows = []
    for name, props in fan_sites.items():
        if "**Licence:** CC" not in notes[name]["text"]:
            continue
        home, host = str(props.get("url")), site_of(str(props.get("url")))
        entries = [e for e in sites.get(host, []) if "fandom.com" not in host or language(e["url"]) == language(home)]
        licence = f"[CC BY-SA 3.0]({CC}by-sa/3.0/)" if "fandom.com" in host else f"[CC BY-SA 4.0]({CC}by-sa/4.0/)"
        rows.append((cited(entries), name, home, str(props.get("author")), licence))
    for name, host in WIKIPEDIA:
        rows.append((cited(sites.get(host, [])), name, f"https://{host}/", "Wikipedia volunteers", f"[CC BY-SA 4.0]({CC}by-sa/4.0/)"))
    rows.append((cited(sites.get("tvtropes.org", [])), "TV Tropes", "https://tvtropes.org/", "TV Tropes volunteers",
                 f"[CC BY-NC-SA 3.0]({CC}by-nc-sa/3.0/)"))
    rows = sorted((r for r in rows if r[0][0]), key=lambda r: (-r[0][1], r[1]))
    done = {site_of(r[2]) for r in rows}
    fan_hosts = {site_of(str(p.get("url") or "")) for p in fan_sites.values()}
    fans = [f"- [{cell(n)}]({p.get('url')}): {p.get('author')}" for n, p in sorted(fan_sites.items())
            if "**Licence:** CC" not in notes[n]["text"] and p.get("author") not in (None, "", "Unknown") and p.get("use") != "never"]
    never = [f"- [{cell(n)}]({p.get('url')})" for n, p in sorted(fan_sites.items()) if p.get("use") == "never"]
    groups = {"ankama": [], "fan": [], "other": []}
    for host, entries in sorted(sites.items()):
        if host in done:
            continue
        group = "ankama" if any(of_site(host, a) for a in ANKAMA_SITES) or host == "totaime.wordpress.com" else \
            "fan" if any(h and of_site(host, h) for h in fan_hosts) else "other"
        if not entries or host == "github.com":  # github.com is only the data of the Dofus Ingame Library
            continue
        direct = [e["url"] for e in entries if not ARCHIVE.match(e["url"])]
        home = "/".join(direct[0].split("/")[:3]).lower() if direct else f"http://www.{host}"
        groups[group].append(f"[{host}]({home}/)")
    said = {g: ", ".join(found) for g, found in groups.items()}
    page("Credits", "This vault stands on other people's work. Thank you to everyone listed here.",
         "## The wikis\n\nVolunteers wrote these wikis over many years. Many facts and dates in this vault come from them. "
         "We retold them in short form, translated them and combined them with other sources, so any mistakes are ours. "
         "Each fact links to the wiki page it came from, and that page's history names its authors. Text from these wikis stays under the wiki's own license.\n\n"
         + table(["Wiki", "Made by", "License", "Pages used", "Notes that use it"],
                 [[f"[{cell(n)}]({u})", cell(a), l, str(c[0]), str(c[1])] for c, n, u, a, l in rows])
         + "\n\n### A note about the French Krosmoz wiki\n\nIn 2026 its volunteers removed pages because AI-generated sites had copied their work without credit. "
         "AI helped write this vault, and the vault uses their wiki a lot, so we want to be open about it. **For the full story, please read "
         "[their wiki](https://krosmoz.fandom.com/fr/wiki/Wiki_Krosmoz).** Do not use this vault to replace it or to copy their pages.\n\n"
         "If you wrote for any of these wikis and want something credited differently, changed or removed, please open an issue.\n\n"
         "## Contributors\n\nReaders who sent us a find, a correction or a translation have a page of their own: [[Contributors]].\n\n"
         "## Ankama and its team\n\nWAKFU, DOFUS and the World of Twelve are Ankama's creation. Names, characters, artwork and quoted texts belong to Ankama or their other owners. "
         "The people behind the works are in [Creators and Companies](Creators%20and%20Companies.md).\n\n"
         "**Pictures from the games**, in the notes and on the maps, are screenshots or renders of Ankama's art. They belong to Ankama and are not under this vault's license. "
         "If Ankama asks us to remove one, we will.\n\nPages used: " + said["ankama"]
         + ".\n\n## Fan databases, forums and sites\n\nUsed as a source, or checked during the research:\n\n" + "\n".join(fans)
         + "\n\nSpecial thanks to DofusDB and the Dofus Ingame Library, which make the in-game books and quests readable outside the games.\n\n"
         "## Press, shops, databases and personal pages\n\n" + said["other"]
         + (".\n\n## Not used, and not linked to us\n\nWe do not use these sites as a source, now or later. No fact in this vault rests on them, and we are not linked "
            "to them in any way. This is only a choice about our sources, not a judgement of their work.\n\n" + "\n".join(never) if never else ".")
         + "\n\n## Every single page\n\n[Source Links](Source%20Links.md) lists every page we used and the notes that use it.")


def links_page(notes):
    """Source Links: every web page the notes cite, clickable, with the notes that cite it."""
    pages, plain = {}, collections.defaultdict(set)
    fan_sites = {n: x["props"] for n, x in notes.items() if x["props"].get("kind") == "fan site"}
    for name, note in notes.items():
        if name in fan_sites or note["props"].get("type") in (None, "doc", "generated"):
            continue
        titles = {url: text for text, url in TITLED.findall(note["text"])}
        for url in re.findall(URL, note["text"]):
            url = url if url in titles else url.rstrip(".,;:'*`")
            key = re.sub(r"^https?://(www\.)?", "", url).rstrip("/")
            entry = pages.setdefault(key, {"url": url, "titles": collections.Counter(), "notes": set()})
            entry["notes"].add(name)
            if url in titles:
                entry["titles"][titles[url].strip()] += 1
        cited = [line.strip()[1:] for line in section_of(note["body"], "Sources").splitlines() if line.strip().startswith("-")]
        for line in section_of(note["body"], "Facts").splitlines():
            cells = [c.strip() for c in CELL.split(line.strip().strip("|"))]
            if len(cells) == 7 and cells[0].isdigit():
                cited.append(cells[6])
        for text in cited:
            if "http" in text:
                continue
            text = re.split(r":\s", text.strip())[0].strip(" .")
            if text and not text.lower().startswith(("none", "unknown")):
                plain[text.replace("\\|", "|")].add(name)

    sites = collections.defaultdict(list)
    for entry in pages.values():
        sites[site_of(entry["url"])].append(entry)
    fan_hosts = {n: site_of(str(p.get("url") or "")) for n, p in fan_sites.items()}
    for host in fan_hosts.values():
        if host and not any(of_site(h, host) for h in sites):
            sites[host] = []

    names = lambda found: ", ".join(link(n) for n in sorted(found, key=str.lower))
    rows, parts = [], []
    for host, entries in sorted(sites.items(), key=lambda s: (-len(s[1]), s[0])):
        about = sorted(n for n, h in fan_hosts.items() if h and of_site(host, h))
        kind = "Ankama" if any(of_site(host, a) for a in ANKAMA_SITES) else "not used" if any(fan_sites[n].get("use") == "never" for n in about) else "fan site" if about else "other"
        users = set().union(*(e["notes"] for e in entries))
        kind = "staff blog" if host == "totaime.wordpress.com" else kind
        direct = [e["url"] for e in entries if not ARCHIVE.match(e["url"])] or [str(fan_sites[n].get("url")) for n in about]
        home = "/".join(direct[0].split("/")[:3]) + "/" if direct else f"http://www.{host}/"
        if kind in ("fan site", "not used") and len(about) == 1:
            home = str(fan_sites[about[0]].get("url"))
        rows.append([f"[{host}]({home})", kind, names(about) or "-",
                     f"[[#{host}\\|{len(entries)}]]" if entries else "0", str(len(users)),
                     cell("; ".join(str(fan_sites[n].get("summary")) for n in about) or "-")])
        lines = []
        for e in sorted(entries, key=lambda e: e["url"].lower()):
            title = e["titles"].most_common(1)[0][0] if e["titles"] else e["url"]
            target = e["url"].replace("(", "%28").replace(")", "%29")
            lines.append([f"[{cell(title)}]({target})" + (" (archived copy)" if ARCHIVE.match(e["url"]) else ""), names(e["notes"])])
        if lines:
            parts.append(f"## {host}\n\n" + table(["Page", "Cited in"], lines))
    rest = [[cell(text), "through its note" if "[[" in text else "game files, no web page" if re.search(r"WAKFU \d|\bkeys? |game files, no web page|Waven game files", text) else "**missing**", names(found)]
            for text, found in sorted(plain.items(), key=lambda t: t[0].lower())]
    page("Source Links", f"Every web page that the notes cite: {len(pages)} pages on {sum(map(bool, sites.values()))} sites. Click a "
         "page to open it, or a note to see what was taken from it. Look here first to see whether a site was used before. *Kind*: `Ankama` = "
         "a site of the publisher, `staff blog` = Tot's own blog, `fan site` = has a note in `Community/`, `not used` = a site we chose not to use, `other` = not sorted by us. For the works themselves see "
         "[[World of Twelve Sources]].",
         "## Sites\n\n" + table(["Site", "Kind", "Our note", "Pages cited", "Notes that cite it", "What we know"], rows)
         + "\n\n" + "\n\n".join(parts)
         + "\n\n## Without a web link\n\nMostly texts from the game files, which have no web page of their own. `through its note` = click the note, its own source is there. "
         "`missing` = we have no link yet.\n\n"
         + table(["Source", "Link", "Cited in"], rest))
    credits_page(sites, notes, fan_sites)
    contributors_page()
    return len(pages), len(rest)


def outdated():
    """Translated pages whose English page has changed since. Each one names the English version it was made from."""
    late = []
    for lang in ("fr", "ru"):
        for english, page_name in (("README.md", f"README.{lang}.md"), ("docs/index.html", f"docs/{lang}.html")):
            texts = []
            for rel in (english, page_name):
                with open(os.path.join(VAULT, rel), encoding="utf-8-sig") as handle:
                    texts.append(handle.read())
            now = hashlib.sha256(texts[0].encode("utf-8")).hexdigest()[:12]
            if f"<!-- translated from {english} {now} -->" not in texts[1]:
                late.append((page_name, english, now))
    return late


def main():
    import build_site  # the website is made from the same notes

    sys.stdout.reconfigure(encoding="utf-8")
    notes, problems = load()
    generated = {n for n, x in notes.items() if x["props"].get("type") == "generated"}
    for name in generated:
        notes[name]["text"] = notes[name]["body"] = ""
    missing, owners, unknown, facts = check(notes, problems)
    alias_hits = {t: owners[t.lower()] for t in missing if t.lower() in owners}
    if "--check" not in sys.argv:
        translations.stamp(VAULT, translations.every(VAULT, props_of), notes)
    translated = translations.check(translations.every(VAULT, props_of), notes, problems)
    if "--check" not in sys.argv:
        write_pages(notes, missing, unknown, translated)
        links_page(notes)
        build_site.write()
    kinds = collections.Counter(x["props"].get("type") for x in notes.values())
    print(datetime.date.today(), dict(kinds), "facts:", facts)
    for target, owner in sorted(alias_hits.items()):
        print(f"ALIAS [[{target}]] should be [[{owner}|{target}]]")
    for rel, text in sorted(problems):
        print(f"PROBLEM {rel}: {text}")
    for page_name, english, now in outdated():
        print(f"OUTDATED {page_name}: {english} has changed. Update the translation, then write {now} in its 'translated from' line")
    for rel, _, _, _, _, late in translated:
        if late:
            print(f"OUTDATED {rel}: English changed since in {', '.join(late)}. Update it, then delete those fingerprints")
    if "--check" in sys.argv:
        for name in build_site.late():
            problems.append(("docs/explore/" + name, "out of date"))
            print(f"PROBLEM docs/explore/{name}: out of date. Run python _tools/build_vault.py")
    print(f"{len(problems)} problems, {len(missing)} names without a note, {len(alias_hits)} links by alias")
    if "--check" in sys.argv and problems:
        sys.exit(1)  # so that a script that runs the check sees it


if __name__ == "__main__":
    main()
