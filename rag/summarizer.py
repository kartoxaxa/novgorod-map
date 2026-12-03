import os
import re
from pathlib import Path

try:
    from .search import PARAGRAPHS, find, pattern
except ImportError:  # запуск как отдельного файла
    from search import PARAGRAPHS, find, pattern

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=True)
API_KEY = os.getenv("API_KEY")
ACCOUNT_ID = os.getenv("ACCOUNT_ID")
MODEL = os.environ.get("LLM_MODEL", "@cf/meta/llama-3.3-70b-instruct-fp8-fast")

MAX_CHARS = 20000
MAX_FRAGMENT = 1500
LEAD_CHARS = 300

SYSTEM = (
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


def summarize(name, hint=None):
    result = find(name)
    hits, rows = result[0], result[1]
    loose = len(result) > 2 and bool(result[2])
    if not hits and not rows:
        return {"summary": None, "pages": [], "used": 0, "total": 0}

    rx = pattern(name)
    fragments = [row_fragment(r) for r in rows] + [paragraph_fragment(p, rx) for p in hits]
    context, used = pack(fragments)

    notes = []
    if hint:
        notes.append(
            f"Нужен пункт: {hint}. Фрагменты о других пунктах с таким же названием не учитывай."
        )
    if loose:
        notes.append(
            "Точных упоминаний названия нет, найдены только однокоренные слова "
            "(например, название сельсовета). Не выдавай их за историю самого пункта."
        )
    if len(used) < len(fragments):
        notes.append(
            f"Найдено фрагментов: {len(fragments)}, передано: {len(used)}. "
            "Отметь, что картина может быть неполной."
        )

    user = (
        f"Населённый пункт: {name}\n"
        + "".join(n + "\n" for n in notes)
        + f"\nФрагменты:\n{context}\n\nДай короткую справку: 1–4 пункта, только факты."
    )

    response = _client().chat.completions.create(
        model=MODEL,
        max_tokens=500,
        temperature=0.1,
        messages=[
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": user},
        ],
    )
    return {
        "summary": response.choices[0].message.content,
        "pages": sorted({f["page"] for f in used}),
        "used": len(used),
        "total": len(fragments),
    }
