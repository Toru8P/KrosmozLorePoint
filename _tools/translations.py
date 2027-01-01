"""Translated notes: Translations/<language>/<Name> (<language>).md. build_vault.py and build_site.py use this.

A translation has the headings of its English note, in its own language. Under each heading stands a hidden line with the
English heading and a short fingerprint of the English text it was made from:

    ## История
    <!-- Story 1a2b3c4d -->

Write only <!-- Story -->: the builder adds the fingerprint. When the English changes later, the builder names the part under
"English changed since". Bring the translation up to date, then delete the fingerprint, and the next run writes the new one.
A heading that is missing is not translated yet: readers of the website see the English there.
"""
import hashlib
import os
import re

FOLDER = "Translations"
NATIVE = {"fr": "Français", "ru": "Русский", "es": "Español", "de": "Deutsch", "pt": "Português", "it": "Italiano", "pl": "Polski", "nl": "Nederlands",
          "tr": "Türkçe", "uk": "Українська", "ja": "日本語", "ko": "한국어", "zh": "中文"}
FROM = {"official", "mail.ru", "reader", "ours"}
NEVER = {"Sources"}  # addresses and titles, the same in every language
STATUS = {"ru": {"official": "официально", "staff": "сотрудник Ankama", "reported": "с чужих слов"},
          "fr": {"official": "officiel", "staff": "équipe d'Ankama", "reported": "rapporté"}}
SOURCE = {"ru": "Источник"}
CHANGED = {"ru": "английский текст с тех пор изменился", "fr": "le texte anglais a changé depuis", "en": "the English has changed since"}
HEADINGS = {
    "ru": {"Profile": "Кратко", "In the games": "В играх", "Music": "Музыка", "As a Krosmaster figure": "Фигурка Krosmaster", "Story": "История", "History": "История",
           "Description and history": "Описание и история", "Facts": "Факты", "Documents": "Документы", "Dialogues": "Диалоги",
           "Names and translations": "Имена и переводы", "Changes by version": "Изменения по версиям", "Canon conflicts": "Противоречия",
           "The quest": "Квест", "How it ends": "Чем всё кончается", "Who and where": "Кто и где", "Community": "Сообщество", "Not known": "Что неизвестно", "Sources": "Источники"},
    "fr": {"Profile": "En bref", "In the games": "Dans les jeux", "Music": "Musique", "As a Krosmaster figure": "En figurine Krosmaster", "Story": "Histoire", "History": "Histoire",
           "Description and history": "Description et histoire", "Facts": "Faits", "Documents": "Documents", "Dialogues": "Dialogues",
           "Names and translations": "Noms et traductions", "Changes by version": "Changements selon les versions", "Canon conflicts": "Contradictions",
           "The quest": "La quête", "How it ends": "La fin", "Who and where": "Qui et où", "Community": "Communauté", "Not known": "Ce qu'on ignore", "Sources": "Sources"},
}
LINK = re.compile(r"\[\[([^\]|#\\]+)(?:#[^\]|\\]*)?(?:\\?\|[^\]]*)?\]\]")
CELL = re.compile(r"(?<!\\)\|")
READ_IN = re.compile(r"^\*Read in: .*\*\n\n?", re.M)
MARK = re.compile(r"^<!--\s*(.*?)\s*-->[ \t]*$", re.M)
NOTHING = re.compile(r"^-?\s*(none found|none recorded|none)?\.?$", re.I)


def plain(text):
    return re.sub(r"^---\r?\n.*?\r?\n---\r?\n?", "", text, count=1, flags=re.S).replace("\r\n", "\n")


def mark_of(text, size=8):
    return hashlib.sha256(" ".join(text.split()).encode("utf-8")).hexdigest()[:size]


def cells(row):
    return [c.strip() for c in CELL.split(row.strip().removeprefix("|").removesuffix("|"))]


def rows(part):
    """The numbered rows of a table of facts: {number: cells}."""
    return {found[1]: cells(row) for row in part.splitlines() if (found := re.match(r"\|\s*(\d+)\s*\|", row))}


def split(text):
    """(title, text above the first heading, [(heading, text under it)])"""
    text = READ_IN.sub("", plain(text))
    bits = re.split(r"^## +(.+?) *$", text, flags=re.M)
    title = re.search(r"^# +(.+?) *$", bits[0], re.M)
    return title[1] if title else "", re.sub(r"^# .*$", "", bits[0], count=1, flags=re.M).strip("\n"), \
        [(bits[i], bits[i + 1].strip("\n")) for i in range(1, len(bits), 2)]


def parts_of(text):
    """An English note in parts: {"Summary": text, "Story": text, ...}"""
    _, top, parts = split(text)
    return {"Summary": top, **dict(parts)}


def marks_of(name, part):
    """The fingerprint line of an English part. Facts have one for each row, so that one new word does not touch the rest."""
    if name != "Facts":
        return mark_of(part)
    return {n: mark_of("|".join(row[1:5]), 6) for n, row in rows(part).items()}


def read(text):
    """A translation: (title, {English heading: {"title", "text", "marks"}}, [what is wrong])"""
    title, top, parts = split(text)
    out, wrong = {}, []
    for heading, body in [("", top), *parts]:
        found = MARK.search(body)
        name, _, rest = (found[1] if found else "").partition(" ")
        if found:  # the English heading may have several words; what follows are the fingerprints
            bits = re.fullmatch(r"(.*?)((?:\s+(?:\d+:[0-9a-f]{6}|[0-9a-f]{8}))*)", found[1])
            name, rest = bits[1], bits[2]
        if not found:
            if heading or body.strip():
                wrong.append(f"no hidden line with the English heading under {heading or 'the title'}")
            continue
        if name in out:
            wrong.append(f"the part {name} stands twice")
        marks = dict(bit.split(":") for bit in rest.split()) if name == "Facts" else rest.strip()
        out[name] = {"title": heading, "text": (body[:found.start()] + body[found.end():]).strip("\n"), "marks": marks}
    return title, out, wrong


def name_of(value):
    found = LINK.search(str(value or ""))
    return found[1].strip() if found else ""


def every(vault, props_of):
    """Every translation file: [(path in the vault, language, properties, text)]"""
    out = []
    top = os.path.join(vault, FOLDER)
    for root, dirs, files in os.walk(top):
        dirs.sort()
        for file in sorted(files):
            if file.endswith(".md"):
                path = os.path.join(root, file)
                with open(path, encoding="utf-8-sig") as handle:
                    text = handle.read()
                out.append((os.path.relpath(path, vault).replace(os.sep, "/"), os.path.relpath(root, top).replace(os.sep, "/"), props_of(text), text))
    return out


def old_parts(english, parts):
    """What changed in English since: ["Story", "Facts 3", ...]"""
    late = []
    for name, part in parts.items():
        if name not in english or not part["marks"]:
            continue
        now = marks_of(name, english[name])
        if name == "Facts":
            late += [f"Facts {n}" for n, mark in part["marks"].items() if n in now and now[n] != mark]
        elif part["marks"] != now:
            late.append(name)
    return late


def check(files, notes, problems):
    """Every translation fits its English note. Returns [(path, note, language, properties, parts, changed since)]."""
    known = {n.lower() for n in notes}
    out = []
    for rel, lang, props, text in files:
        say = lambda words: problems.append((rel, words))
        of, file = name_of(props.get("of")), rel.split("/")[-1][:-3]
        if props.get("type") != "translation":
            say("type must be translation")
        if not re.fullmatch(r"[a-z]{2,3}", lang) or props.get("lang") != lang:
            say("lang must be the name of the folder, such as ru")
        if of not in notes:
            say(f"of must link to an English note, there is no {of or 'name'}")
            continue
        if file != f"{of} ({lang})":
            say(f"the file must be called {of} ({lang}).md")
        if props.get("from") not in FROM:
            say("from must be official, mail.ru, reader or ours")
        if props.get("from") == "reader" and not props.get("checked_by"):
            say("a translation from a reader needs checked_by")
        if not props.get("date"):
            say("property date is empty")
        title, parts, wrong = read(text)
        for words in wrong:
            say(words)
        if not title:
            say("no title")
        if "Summary" not in parts:
            say("the summary is not translated: it is the least a translation has")
        english = parts_of(notes[of]["text"])
        for name, part in parts.items():
            if name in NEVER or name not in english:
                say(f"the English note has no part {name}" if name not in NEVER else f"{name} is never translated")
                continue
            if not part["marks"]:
                say(f"{name} has no fingerprint yet. Run python _tools/build_vault.py")
            if name != "Facts":
                continue
            have, words = rows(english[name]), STATUS.get(lang, {})
            for n, row in rows(part["text"]).items():
                if n not in have:
                    say(f"fact {n} is not in the English note")
                elif len(row) != 6 or not all(row):
                    say(f"fact {n} needs six full cells: number, what, who, why, when, status")
                elif row[5] != words.get(have[n][5].strip("`").lower(), have[n][5].strip("`").lower()):
                    say(f"fact {n} has the status '{row[5]}', in English it is {have[n][5]}")
                elif n not in part["marks"]:
                    say(f"fact {n} has no fingerprint yet. Run python _tools/build_vault.py")
        for target in LINK.findall(text):
            if target.strip().lower() not in known:
                say(f"link to [[{target}]], which has no note")
        for quote in re.findall(r"[«“]([^»”]*)[»”]", text):
            if len(quote.split()) >= 15:
                say(f"a quote of 15 words or more: {quote[:50]}")
        out.append((rel, of, lang, props, parts, old_parts(english, parts)))
    return out


def save(path, text):
    with open(path, encoding="utf-8", newline="") as handle:
        old = handle.read()
    text = text.replace("\r\n", "\n")
    if "\r\n" in old:
        text = text.replace("\n", "\r\n")
    if text != old:
        with open(path, "w", encoding="utf-8", newline="") as handle:
            handle.write(text)


def stamp(vault, files, notes):
    """Writes the fingerprints that are missing, and the line "Read in" into the English notes."""
    spoken = {}
    for rel, lang, props, text in files:
        of = name_of(props.get("of"))
        if of not in notes:
            continue
        spoken.setdefault(of, []).append((NATIVE.get(lang, lang), rel))
        english = parts_of(notes[of]["text"])
        for name, part in read(text)[1].items():
            if name not in english:
                continue
            now = marks_of(name, english[name])
            if name == "Facts":
                line = " ".join(f"{n}:{part['marks'].get(n, now[n])}" for n in rows(part["text"]) if n in now)
            else:
                line = part["marks"] or now
            text = re.sub(rf"^<!--\s*{re.escape(name)}(?:\s+[0-9a-f: ]*)?\s*-->", lambda _: f"<!-- {name} {line} -->", text, count=1, flags=re.M)
        save(os.path.join(vault, rel), text)
    for name, note in notes.items():
        if name not in spoken and "*Read in: " not in note["text"]:
            continue
        text = READ_IN.sub("", note["text"])
        if name in spoken:
            up = "../" * note["rel"].count("/")
            line = "*Read in: " + ", ".join(f"[{native}](<{up}{rel}>)" for native, rel in sorted(spoken[name])) + "*\n\n"
            at = re.search(r"^## ", text, re.M)
            text = text[:at.start()] + line + text[at.start():] if at else text.rstrip("\n") + "\n\n" + line
        save(os.path.join(vault, note["rel"]), text)


def merged(lang, english, translation):
    """The note as a reader of this language sees it: translated where it is translated, else English under a heading
    with {en}. Sources are the same for every reader: {same}."""
    _, top, parts = split(english)
    title, mine, _ = read(translation)
    names, changed = HEADINGS.get(lang, {}), CHANGED.get(lang, CHANGED["en"])
    source = {"Summary": top, **dict(parts)}
    old = set(old_parts(source, mine))
    out = [f"# {title}", mine["Summary"]["text"] if "Summary" in mine else top]
    if "Summary" in old:
        out.append(f"*({changed})*")
    for name, body in parts:
        part = mine.get(name)
        if not part:
            if not NOTHING.match(body.strip()):
                out.append(f"## {names.get(name, name)} {{{'same' if name in NEVER else 'en'}}}\n\n{body}")
            continue
        out.append(f"## {part['title']}")
        if name in old:
            out.append(f"*({changed})*")
        if name != "Facts":
            out.append(part["text"])
            continue
        have, table = rows(part["text"]), []
        for row in body.splitlines():
            found = re.match(r"\|\s*(\d+)\s*\|", row)
            if re.match(r"\|\s*#\s*\|", row):
                row = "| " + " | ".join(cells(part["text"].strip().splitlines()[0])[:6] + [SOURCE.get(lang, "Source")]) + " |"
            if found and found[1] in have:
                both = have[found[1]][:6] + cells(row)[6:]
                if f"Facts {found[1]}" in old:
                    both[1] += f" *({changed})*"
                row = "| " + " | ".join(both) + " |"
            table.append(row)
        out.append("\n".join(table))  # the source always comes from the English note
    return "\n\n".join(out) + "\n"
