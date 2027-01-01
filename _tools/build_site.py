"""Builds the online version of the lore plugins in docs/explore/. build_vault.py runs this by itself.

The website has no Obsidian, so _tools/site/app.js stands in for the few parts the plugins ask of it. The plugins
themselves are the same files as in .obsidian/plugins. The notes become data files, one line for each note, so that
two people who change two notes do not get in each other's way.

Run: python _tools/build_site.py          (writes docs/explore/)
     python _tools/build_site.py --check  (only says what is out of date)
"""
import hashlib
import json
import os
import re
import sys
from urllib.parse import unquote

import yaml

import translations

VAULT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(VAULT, "_tools", "site")
TARGET = os.path.join(VAULT, "docs", "explore")
PLUGINS = ["home", "timeline", "map", "mysteries", "calendar", "connections", "quests", "sources", "report"]
LEFT_OUT = {"Templates", "docs", translations.FOLDER, "AGENTS.md", "README.md", "README.fr.md", "README.ru.md"}
PICTURE = re.compile(r"!\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))\)")
MANIFEST = {
    "id": "./", "name": "KrosmozLorePoint", "short_name": "Lore Point", "description": "The lore of WAKFU, DOFUS and Waven, with a source for each fact.",
    "start_url": "./#home", "scope": "./", "display": "standalone", "background_color": "#edf4f2", "theme_color": "#1f5b54",
    "icons": [
        {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
        {"src": "icons/icon-full-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}
FACTS = re.compile(r"^## Facts *\n+((?:\|.*\n?)+)", re.M)
LINK = re.compile(r"\[\[([^\]|#\\]+)(?:#[^\]|\\]*)?(?:\\?\|[^\]]*)?\]\]")


class Plain(yaml.SafeLoader):
    """Dates stay words, as in Obsidian."""


Plain.yaml_implicit_resolvers = {
    first: [(tag, pattern) for tag, pattern in rules if tag != "tag:yaml.org,2002:timestamp"]
    for first, rules in yaml.SafeLoader.yaml_implicit_resolvers.items()
}


def read(path):
    with open(path, encoding="utf-8-sig") as handle:
        return handle.read().replace("\r\n", "\n")


def notes():
    """Every note a visitor can open: [(path, properties, links, text)]."""
    found = []
    for root, dirs, files in os.walk(VAULT):
        dirs[:] = sorted(d for d in dirs if not d.startswith((".", "_")) and not (root == VAULT and d in LEFT_OUT))
        for file in sorted(files):
            if not file.endswith(".md") or (root == VAULT and file in LEFT_OUT):
                continue
            path = os.path.join(root, file)
            text = translations.READ_IN.sub("", read(path))  # the website has its own switch
            head = re.match(r"---\n(.*?)\n---\n?", text, re.S)
            props = (yaml.load(head.group(1), Plain) if head else None) or {}
            links = {}
            for name in LINK.findall(text):
                name = name.strip()
                links[name] = links.get(name, 0) + 1
            kept = {key: value for key, value in props.items() if value not in (None, "", [])}
            found.append((os.path.relpath(path, VAULT).replace(os.sep, "/"), kept, links, text))
    return sorted(found)


def lines(rows):
    pack = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return "[\n" + ",\n".join(pack(row) for row in rows) + "\n]\n"


def build():
    """All files of the website: {path in docs/explore: text}."""
    out, parts = {}, {}
    every = notes()
    for path, _, _, text in every:
        parts.setdefault(path.split("/")[0].removesuffix(".md"), []).append([path, text])
    out["data/index.json"] = lines([path, props, links, *([shown] if (shown := [a or b for a, b in PICTURE.findall(text)]) else [])] for path, props, links, text in every)
    for part, rows in parts.items():
        out[f"data/{part.replace(' ', '-')}.json"] = lines(rows)
    # Only the rows of the facts, for the search inside them.
    out["data/facts.json"] = lines([path, "## Facts\n" + found[1].strip()] for path, _, _, text in every if (found := FACTS.search(text)))
    # The notes in other languages: which note has which, then one file for each language.
    texts, spoken = {path.split("/")[-1][:-3]: (path, text) for path, _, _, text in every}, {}
    for _, lang, props, text in translations.every(VAULT, lambda text: yaml.load(text.split("---")[1], Plain) or {}):
        of = translations.name_of(props.get("of"))
        if of in texts:
            told = {key: props[key] for key in ("from", "by", "checked_by") if props.get(key)}
            spoken.setdefault(lang, []).append([texts[of][0], told, translations.merged(lang, texts[of][1], text)])
    for lang, rows in spoken.items():
        out[f"data/translated-{lang}.json"] = lines(sorted(rows, key=lambda row: row[0]))
    out["data/translated.json"] = lines([[lang, translations.NATIVE.get(lang, lang), sorted(row[0] for row in rows)] for lang, rows in sorted(spoken.items())])
    for name in PLUGINS:
        code = read(os.path.join(VAULT, ".obsidian", "plugins", f"lore-{name}", "main.js"))
        out[f"plugins/lore-{name}.js"] = f"loreSite.plugin('lore-{name}', (require, module) => {{\n{code}\n}});\n"
        out[f"plugins/lore-{name}.css"] = read(os.path.join(VAULT, ".obsidian", "plugins", f"lore-{name}", "styles.css"))
    out["app.js"] = read(os.path.join(SOURCE, "app.js")).replace("/*ICONS*/{}", json.dumps(json.loads(read(os.path.join(SOURCE, "icons.json"))), separators=(",", ":")))
    out["app.css"] = read(os.path.join(SOURCE, "app.css"))
    out["app.webmanifest"] = json.dumps(MANIFEST, ensure_ascii=False, indent=2) + "\n"
    # A new version gets a new address, so that nobody sees half of the old one.
    stamp = hashlib.sha256(("".join(name + out[name] for name in sorted(out)) + read(os.path.join(SOURCE, "page.html")) + read(os.path.join(SOURCE, "sw.js"))).encode("utf-8")).hexdigest()[:10]
    styles = "\n".join(f'<link rel="stylesheet" href="plugins/lore-{name}.css?v={stamp}">' for name in PLUGINS)
    scripts = "\n".join(f'<script src="plugins/lore-{name}.js?v={stamp}" defer></script>' for name in PLUGINS)
    out["index.html"] = read(os.path.join(SOURCE, "page.html")).replace("{styles}", styles).replace("{scripts}", scripts).replace("{stamp}", stamp).replace("{size}", str(len(out["data/index.json"].encode("utf-8"))))
    # What the browser keeps to open the page without internet, and what more it keeps when the reader asks for everything.
    shell = ["./", "app.webmanifest", *(f"{name}?v={stamp}" for name in ["app.css", "app.js", "data/index.json", *(f"plugins/lore-{p}.{end}" for p in PLUGINS for end in ("css", "js"))]), *(f"icons/{look}-{size}.png" for look in ("icon", "night", *(f"{game}-{look}" for game in ("wakfu", "dofus", "waven") for look in ("icon", "night"))) for size in (16, 32, 192))]
    more = [f"{name}?v={stamp}" for name in sorted(out) if name.startswith("data/")] + sorted(name for name in fonts() if name.endswith(".woff2"))
    out["sw.js"] = read(os.path.join(SOURCE, "sw.js")).replace("{stamp}", stamp).replace("{shell}", json.dumps(shell)).replace("{notes}", json.dumps(more))
    shown = {re.sub(r"[^/]+$", "", path) + file for path, _, _, text in every for file in (a or b for a, b in PICTURE.findall(text)) if "://" not in file}
    size = lambda numbers: str(max(1, round(sum(numbers) / 1e6)))
    out["index.html"] = out["index.html"].replace("{notes}", size(len(out[name].encode("utf-8")) for name in out if name.startswith("data/")))
    out["index.html"] = out["index.html"].replace("{pictures}", size(os.path.getsize(os.path.join(VAULT, name)) for name in map(unquote, shown) if os.path.exists(os.path.join(VAULT, name))))
    return out


def fonts():
    """The fonts for readers with dyslexia, unchanged and with their licenses, and our icons: {path in docs/explore: bytes}."""
    folder = os.path.join(VAULT, ".obsidian", "plugins", "lore-home", "fonts")
    out = {}
    for name in sorted(os.listdir(folder)):
        with open(os.path.join(folder, name), "rb") as handle:
            out[f"fonts/{name}"] = handle.read()
    for name in sorted(os.listdir(os.path.join(SOURCE, "icons"))): # drawn for this vault
        with open(os.path.join(SOURCE, "icons", name), "rb") as handle:
            out[f"icons/{name}"] = handle.read()
    return out


def same(name, wanted):
    path = os.path.join(TARGET, name)
    if isinstance(wanted, str):
        return read(path) == wanted
    with open(path, "rb") as handle:
        return handle.read() == wanted


def late():
    """The files that differ from what the vault would give now."""
    want, have = {**build(), **fonts()}, set()
    for root, _, files in os.walk(TARGET):
        have |= {os.path.relpath(os.path.join(root, file), TARGET).replace(os.sep, "/") for file in files}
    return sorted((have - set(want)) | {name for name in want if name not in have or not same(name, want[name])})


def write():
    want, changed = {**build(), **fonts()}, late()
    for name in changed:
        path = os.path.join(TARGET, name)
        if name not in want:
            os.remove(path)
            continue
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as handle:
            handle.write(want[name].encode("utf-8") if isinstance(want[name], str) else want[name])
    return changed


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    only_look = "--check" in sys.argv
    files = late() if only_look else write()
    print(f"docs/explore: {len(files)} files {'out of date' if only_look else 'written'}")
    sys.exit(1 if only_look and files else 0)
