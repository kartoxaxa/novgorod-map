"""Добавляет контуры Старорусского уезда (1919–1926) в данные карты.

Источник: текстовый файл с координатами [долгота, широта].
Пустая строка в источнике означает конец отдельной линии.
"""

import json
import re
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parents[1] / "data"
SOURCE_FILES = sorted((Path.home() / "Desktop").glob("*1919.txt"))
NAME = "Старорусский уезд"


def dedupe(points):
    result = []
    for point in points:
        if not result or result[-1] != point:
            result.append(point)
    return result


def parse_groups(text):
    groups = []
    current = []
    for line in text.splitlines():
        if not line.strip():
            if len(current) >= 2:
                groups.append(dedupe(current))
            current = []
            continue
        numbers = re.findall(r"-?\d+(?:\.\d+)?", line)
        for i in range(0, len(numbers) - 1, 2):
            lng, lat = float(numbers[i]), float(numbers[i + 1])
            if 10 <= lng <= 80 and 10 <= lat <= 80:
                current.append([round(lng, 5), round(lat, 5)])
    if len(current) >= 2:
        groups.append(dedupe(current))
    return groups


def main() -> None:
    if not SOURCE_FILES:
        raise SystemExit("Файл с координатами не найден")
    source = SOURCE_FILES[0]
    groups = parse_groups(source.read_text(encoding="utf-8", errors="replace"))
    if not groups:
        raise SystemExit("В файле не найдено координат")

    json_path = OUT_DIR / "archive-1919.json"
    data = json.loads(json_path.read_text(encoding="utf-8"))
    data["yearFrom"] = 1919
    data["yearTo"] = 1926
    data["source"] = (
        "1919_точки.txt: замкнутая граница 1919–1926, MapInfo Earth Projection 10, 104, m "
        "(Web Mercator); " + source.name + ": контуры Старорусского уезда 1919–1926"
    )

    all_points = []
    for line in data.get("boundary") or []:
        all_points.extend(line)
    for district in data.get("districts") or []:
        if district.get("name") == NAME:
            continue
        for line in district.get("lines") or []:
            all_points.extend(line)
        if district.get("ring"):
            all_points.extend(district["ring"])
    for line in groups:
        all_points.extend(line)

    label = [
        round(sum(point[0] for line in groups for point in line) / sum(len(line) for line in groups), 5),
        round(sum(point[1] for line in groups for point in line) / sum(len(line) for line in groups), 5),
    ]

    district = {
        "name": NAME,
        "shortName": "Старорусск.",
        "modernArea": "Новгородская область",
        "yearFrom": 1919,
        "yearTo": 1926,
        "color": "#3f6f9c",
        "fill": "#c9dcef",
        "ring": [],
        "rings": [],
        "lines": groups,
        "label": label,
    }

    districts = [item for item in data.get("districts") or [] if item.get("name") != NAME]
    districts.append(district)
    data["districts"] = districts

    xs = [point[0] for point in all_points]
    ys = [point[1] for point in all_points]
    data["view"] = [round(min(xs), 5), round(min(ys), 5), round(max(xs), 5), round(max(ys), 5)]

    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    json_path.write_text(payload, encoding="utf-8")
    (OUT_DIR / "archive-1919.js").write_text(
        "window.ARCHIVE_1919 = " + payload + ";\n", encoding="utf-8"
    )

    print(f"source={source.name} groups={len(groups)} points={sum(len(g) for g in groups)}")


if __name__ == "__main__":
    main()
