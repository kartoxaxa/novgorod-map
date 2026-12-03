import os
import re
from pathlib import Path

try:
    from .search import PARAGRAPHS, TABLES, find, pattern
except ImportError:  # запуск как отдельного файла
    from search import PARAGRAPHS, TABLES, find, pattern

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=True)
API_KEY = os.getenv("API_KEY")
ACCOUNT_ID = os.getenv("ACCOUNT_ID")
MODEL = os.environ.get("LLM_MODEL", "@cf/meta/llama-3.3-70b-instruct-fp8-fast")

MAX_CHARS = 20000
MAX_FRAGMENT = 1500
LEAD_CHARS = 300

SYSTEM_RU = (
    "Ты редактор краткой исторической справки. "
    "По фрагментам справочника дай только точные факты об указанном населённом пункте. "
    "Формат: 1–4 пункта, каждый с новой строки и с года или даты. "
    "В каждом пункте: что произошло, документ с датой и номером, страница в формате (стр. N). "
    "Без вступления, без выводов, без общих слов и без пересказа всего справочника. "
    "Не добавляй ничего, чего нет во фрагментах. "
    "Если фрагменты относятся к разным пунктам с одинаковым названием, укажи в скобках сельсовет или район. "
    "Если фактов мало, дай 1–2 пункта. Если точных сведений нет, напиши: «Точных сведений не найдено». "
    "Пиши по-русски, максимально коротко."
)

SYSTEM_EN = (
    "You are an editor of a concise historical reference. "
    "Using only the reference fragments, give exact facts about the requested settlement. "
    "Format: 1–4 bullet points, one per line, each starting with a year or date. "
    "Each point must state what happened, the document with its date and number, and the page as (p. N). "
    "No introduction, no conclusions, no general wording, and no retelling of the whole reference book. "
    "Do not add anything that is not in the fragments. "
    "If the fragments concern different places with the same name, put the selsoviet or district in brackets. "
    "If facts are few, give 1–2 points. If no exact information is found, write: “No exact information found.” "
    "Write in English, as briefly as possible."
)


LAT_TO_CYR = [
    ("shch", "щ"), ("sch", "щ"), ("zh", "ж"), ("kh", "х"), ("ts", "ц"),
    ("ch", "ч"), ("sh", "ш"), ("yu", "ю"), ("ya", "я"), ("yo", "ё"),
    ("ye", "е"), ("iy", "ий"), ("ay", "ай"), ("ey", "ей"), ("oy", "ой"),
    ("uy", "уй"), ("a", "а"), ("b", "б"), ("c", "к"), ("d", "д"), ("e", "е"),
    ("f", "ф"), ("g", "г"), ("h", "х"), ("i", "и"), ("j", "й"), ("k", "к"),
    ("l", "л"), ("m", "м"), ("n", "н"), ("o", "о"), ("p", "п"), ("q", "к"),
    ("r", "р"), ("s", "с"), ("t", "т"), ("u", "у"), ("v", "в"), ("w", "в"),
    ("x", "кс"), ("y", "й"), ("z", "з")
]


def transliterate_to_cyrillic(value):
    source = str(value or "").lower()
    result = []
    index = 0
    while index < len(source):
        pair = next((item for item in LAT_TO_CYR if source.startswith(item[0], index)), None)
        if pair:
            result.append(pair[1])
            index += len(pair[0])
        else:
            result.append(source[index])
            index += 1
    return "".join(result)


def edit_distance(left, right):
    left = str(left or "")
    right = str(right or "")
    if not left:
        return len(right)
    if not right:
        return len(left)
    previous = list(range(len(right) + 1))
    for i, left_char in enumerate(left, 1):
        diagonal = previous[0]
        previous[0] = i
        for j, right_char in enumerate(right, 1):
            above = previous[j]
            cost = 0 if left_char == right_char else 1
            previous[j] = min(previous[j] + 1, previous[j - 1] + 1, diagonal + cost)
            diagonal = above
    return previous[-1]


def english_find(name):
    target = transliterate_to_cyrillic(name).strip()
    target_name = target.split()[0] if target else ""
    scored = []
    for row in TABLES:
        cells = row.get("cells") or []
        source = " ".join(str(cell or "") for cell in cells[:1]).lower().replace("ё", "е")
        source_name = source.split(",")[0].strip()
        if not source_name or not target_name:
            continue
        if target_name in source_name:
            score = 0
        elif abs(len(source_name) - len(target_name)) <= 2:
            distance = edit_distance(source_name, target_name)
            score = distance if distance <= 2 else None
        else:
            score = None
        if score is not None:
            scored.append((score, row))
    rows = []
    if scored:
        best = min(item[0] for item in scored)
        rows = [row for score, row in scored if score == best]
    hits = [
        paragraph for paragraph in PARAGRAPHS
        if target and target in str(paragraph.get("text", "")).lower().replace("ё", "е")
    ]
    return hits, rows, not bool(hits or rows)


def page_of(item):
    return item.get("book_page") or item["page"]


def clip(text, rx, limit):
    if len(text) <= limit:
        return text
    m = rx.search(text)
    center = m.start() if m else 0
    start = max(0, center - limit // 2)
    end = min(len(text), start + limit)
    start = max(0, end - limit)
    cut = text[start:end]
    if start > 0:
        cut = "…" + cut
    if end < len(text):
        cut = cut + "…"
    return cut


def paragraph_fragment(p, rx):
    text = p["text"]
    if p.get("lead") is not None:
        text = PARAGRAPHS[p["lead"]]["text"][:LEAD_CHARS] + " " + text
    return {"page": page_of(p), "section": p["section"], "text": clip(text, rx, MAX_FRAGMENT)}


def row_fragment(r):
    cells = [re.sub(r"\s*\n\s*", " ", c).strip() for c in r["cells"]]
    return {"page": page_of(r), "section": r["section"], "text": " | ".join(c for c in cells if c)}


def pack(fragments):
    lines = []
    used = []
    seen = set()
    total = 0
    for f in fragments:
        if f["text"] in seen:
            continue
        seen.add(f["text"])
        section = re.sub(r"\s+", " ", f["section"])[:90]
        line = f"[стр. {f['page']}; {section}] {f['text']}"
        if total + len(line) > MAX_CHARS:
            break
        lines.append(line)
        used.append(f)
        total += len(line)
    return "\n\n".join(lines), used


def _client():
    if not API_KEY or not ACCOUNT_ID:
        raise RuntimeError("Не заданы API_KEY и ACCOUNT_ID для Cloudflare AI")
    return OpenAI(
        api_key=API_KEY,
        base_url=f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1",
        timeout=120.0,
    )


def summarize(name, hint=None, lang='ru'):
    is_en = str(lang or 'ru').lower() == 'en'
    result = find(name)
    hits, rows = result[0], result[1]
    loose = len(result) > 2 and bool(result[2])
    fragment_query = name
    if is_en and not hits and not rows:
        hits, rows, loose = english_find(name)
        fragment_query = transliterate_to_cyrillic(name)
    if not hits and not rows:
        return {"summary": None, "pages": [], "used": 0, "total": 0}

    rx = pattern(fragment_query)
    fragments = [row_fragment(r) for r in rows] + [paragraph_fragment(p, rx) for p in hits]
    context, used = pack(fragments)

    notes = []
    if hint:
        notes.append(
            f"Нужен пункт: {hint}. Фрагменты о других пунктах с таким же названием не учитывай."
            if not is_en else
            f"Required place: {hint}. Ignore fragments about other places with the same name."
        )
    if loose:
        notes.append(
            "Точных упоминаний названия нет, найдены только однокоренные слова "
            "(например, название сельсовета). Не выдавай их за историю самого пункта."
            if not is_en else
            "There are no exact mentions of the name; only words with the same root were found. "
            "Do not present them as the history of the settlement itself."
        )
    if len(used) < len(fragments):
        notes.append(
            f"Найдено фрагментов: {len(fragments)}, передано: {len(used)}. "
            "Отметь, что картина может быть неполной."
            if not is_en else
            f"Fragments found: {len(fragments)}, passed to the model: {len(used)}. "
            "Note that the picture may be incomplete."
        )

    user = (
        (f"Населённый пункт: {name}\n" if not is_en else f"Settlement: {name}\n")
        + "".join(n + "\n" for n in notes)
        + (f"\nФрагменты:\n{context}\n\nДай короткую справку: 1–4 пункта, только факты."
           if not is_en else
           f"\nFragments:\n{context}\n\nGive a short reference: 1–4 points, facts only, in English.")
    )

    response = _client().chat.completions.create(
        model=MODEL,
        max_tokens=500,
        temperature=0.1,
        messages=[
            {"role": "system", "content": SYSTEM_EN if is_en else SYSTEM_RU},
            {"role": "user", "content": user},
        ],
    )
    return {
        "summary": response.choices[0].message.content,
        "pages": sorted({f["page"] for f in used}),
        "used": len(used),
        "total": len(fragments),
    }
