import json
import re
from pathlib import Path

import pymorphy3

morph = pymorphy3.MorphAnalyzer()
LETTER = "А-Яа-яЁё"

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "ate.json"
DATA = json.loads(DATA_PATH.read_text(encoding="utf-8"))
PARAGRAPHS = DATA["paragraphs"]
TABLES = DATA["tables"]


def words_of(name):
    return [w for w in re.split(r"[\s\-]+", name.strip()) if w]


def pattern(name):
    parts = []
    for w in words_of(name):
        yo = "ё" in w.lower()
        variants = {w.lower()}
        for f in morph.parse(w)[0].lexeme:
            if ("ё" in f.word) == yo:
                variants.add(f.word)
        parts.append("(?:" + "|".join(sorted(map(re.escape, variants), key=len, reverse=True)) + ")")
    body = r"[\s\-]*".join(parts)
    return re.compile(rf"(?<![{LETTER}]){body}(?![{LETTER}])", re.IGNORECASE)


def stem(word):
    s = re.sub(r"[аеёиоуыэюяьй]+$", "", word, flags=re.IGNORECASE)
    return s if len(s) >= 4 else word


def loose_pattern(name):
    parts = [re.escape(stem(w)) + rf"[{LETTER}]*" for w in words_of(name)]
    return re.compile(rf"(?<![{LETTER}])" + r"[\s\-]*".join(parts), re.IGNORECASE)


def row_text(r):
    return " | ".join(r["cells"])


def search_with(rx):
    hits = [p for p in PARAGRAPHS if rx.search(p["text"])]
    rows = [r for r in TABLES if rx.search(row_text(r))]
    return hits, rows


def find(name):
    hits, rows = search_with(pattern(name))
    if hits or rows:
        return hits, rows, False
    hits, rows = search_with(loose_pattern(name))
    return hits, rows, True


def candidates(name):
    rx = pattern(name)
    return [r for r in TABLES if len(r["cells"]) == 4 and rx.search(r["cells"][0])]


def narrow(hits, cand):
    stems = [c[:-3].lower() for c in cand["cells"][1:3] if len(c) > 4]
    if not stems:
        return hits
    result = [
        p for p in hits
        if any(s in (p["section"] + " " + p["text"]).lower() for s in stems)
    ]
    return result or hits
