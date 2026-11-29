#!/usr/bin/env python3
"""Rebuild archive-1789 data from the user's MapInfo files.

Python is used only at this preparation stage: it parses .map/.id files and
writes ../data/archive-1789.json and ../data/archive-1789.js.

The site itself does NOT need Python. Point-in-polygon search is performed in
the browser by ringContains() in ../js/app.js against these prepared rings.

Run:  py -3 tools/build_archive_1789.py
"""

from __future__ import annotations

import json
import math
import struct
from pathlib import Path

SOURCE = Path(r"E:\карта_4\карта_4\файлы аксиомы")
DATA = Path(__file__).resolve().parent.parent / "data"

UEZDS = [
    "белозерский_уезд",
    "боровичский_уезд",
    "валдайский_уезд",
    "кирилловский_уезд",
    "крестецкий_уезд",
    "новгородский_уезд",
    "старорусский_уезд",
    "тихвинский_уезд",
    "устюженский_уезд",
    "череповецкий_уезд",
]
BOUNDARY = "граница"

# У stayed in the red/sand palette, one pair per uezd in UEZDS order.
COLORS = [
    ("#a63e30", "#d8b184"),
    ("#b34a38", "#e0bd96"),
    ("#c45542", "#e6c9a8"),
    ("#8f3125", "#c99b74"),
    ("#a94735", "#dcb18a"),
    ("#8f3125", "#d8b184"),
    ("#b85a42", "#e3c09b"),
    ("#9d3b2c", "#d2a67e"),
    ("#7f2f24", "#c08a67"),
    ("#ab4534", "#d9ae86"),
]

# Which modern oblast to contact for each historical uezd (same order).
MODERN_AREAS = [
    "Вологодская область",
    "Новгородская область",
    "Новгородская область",
    "Вологодская область",
    "Новгородская область",
    "Новгородская область",
    "Новгородская область",
    "Ленинградская область",
    "Вологодская область",
    "Вологодская область",
]

# Точки, присланные пользователем для стыков между линиями граница.map.
# Каждый список добавляется к границе отдельной линией.
BOUNDARY_EXTRA = [
    [
        [30.7206, 57.26395], [30.8643, 57.30236], [30.8942, 57.29225],
        [31.0092, 57.34751], [31.0866, 57.33673], [31.0904, 57.31988],
    ],
    [
        [35.56325, 58.428099], [35.57163, 58.423122], [35.5776, 58.418229],
        [35.58389, 58.417048], [35.59115, 58.417723], [35.59873, 58.41671],
    ],
    [
        [37.11941, 58.710871], [37.13919, 58.710415], [37.14149, 58.709445],
        [37.14237, 58.707163], [37.13952, 58.702828],
    ],
    [
        [38.64101, 59.37909], [38.63023, 59.39309], [38.59842, 59.40995], [38.56889, 59.43623], [38.55356, 59.46765],
        [38.56435, 59.47965], [38.59502, 59.47965], [38.60467, 59.51565], [38.70746, 59.50965],
        [38.7279, 59.49108], [38.74323, 59.48222], [38.80343, 59.46708], [38.81536, 59.4588],
        [38.83012, 59.45994], [38.84659, 59.47794], [38.8642, 59.47937], [38.8801, 59.48537],
        [38.88123, 59.49251], [38.87612, 59.49594], [38.87271, 59.50651], [38.8659, 59.50794],
        [38.85568, 59.49422], [38.82899, 59.49679], [38.82899, 59.50194], [38.8199, 59.51051],
        [38.79548, 59.51365], [38.79662, 59.52536], [38.8216, 59.52965], [38.83126, 59.53536],
        [38.83126, 59.54965], [38.86817, 59.56079], [38.91247, 59.56022], [38.92893, 59.57507],
        [38.92723, 59.60278], [38.89713, 59.62307], [38.90906, 59.63107], [38.90792, 59.6365],
        [38.88578, 59.63849], [38.83978, 59.65078], [38.83126, 59.65735], [38.84716, 59.66906],
        [38.84205, 59.68678], [38.85965, 59.69706], [38.88173, 59.70693], [38.88224, 59.71709],
        [38.86384, 59.72395], [38.86258, 59.73144], [38.87669, 59.74401], [38.85376, 59.76674],
        [38.81999, 59.76737], [38.80865, 59.77512], [38.80733, 59.78673], [38.81875, 59.79169],
        [38.84387, 59.79302], [38.88651, 59.81778], [38.88385, 59.83073], [38.88613, 59.8393],
        [38.89945, 59.84292], [38.93752, 59.84292], [38.96189, 59.84787], [38.98397, 59.84768],
        [38.99653, 59.85054], [38.98473, 59.86235], [38.96988, 59.8852], [38.9558, 59.92691],
        [38.93676, 59.94443], [38.91925, 59.96634], [38.92458, 60.00519],
    ],
    [
        [37.54542, 60.75036], [37.53813, 60.759594], [37.55131, 60.745111],
    ],
    [
        [36.16098, 60.471747], [36.16029, 60.475022], [36.158, 60.477337],
        [36.158, 60.481346], [36.15995, 60.483774], [36.16648, 60.485807],
        [36.16648, 60.485807], [36.18137, 60.486315], [36.18137, 60.486315],
        [36.19191, 60.486541], [36.20004, 60.490663], [36.21161, 60.492696],
        [36.21986, 60.492244], [36.2265, 60.489534], [36.23338, 60.484508],
        [36.24346, 60.47937], [36.24518, 60.477959],
    ],
    [
        [31.7842, 59.27126], [31.7757, 59.27642], [31.7417, 59.27255],
        [31.7054, 59.27642],
    ],
]


def read_offsets(stem: str) -> list[int]:
    id_path = SOURCE / f"{stem}.id"
    map_path = SOURCE / f"{stem}.map"
    if not id_path.exists() or not map_path.exists():
        print(f"ВНИМАНИЕ: нет файлов {id_path.name} / {map_path.name}")
        return []
    raw = id_path.read_bytes()
    count = len(raw) // 4
    return list(struct.unpack(f"<{count}i", raw[: count * 4]))


def parse_objects(stem: str) -> list[dict]:
    """Parse MapInfo objects: 14 = region, 8 = long polyline."""
    offsets = read_offsets(stem)
    if not offsets:
        return []
    data = (SOURCE / f"{stem}.map").read_bytes()
    objects = []
    for offset in offsets:
        obj_type = data[offset]
        coord_pointer = struct.unpack_from("<i", data, offset + 5)[0]
        coord_size = struct.unpack_from("<i", data, offset + 9)[0]
        ints = struct.unpack_from(f"<{coord_size // 4}i", data, coord_pointer)

        # Region has a 6-int header: point count, two points, header size.
        start = 6 if obj_type == 14 else 0
        points: list[list[float]] = []
        for i in range(start, len(ints) - 1, 2):
            x, y = ints[i], ints[i + 1]
            # Drops 512-byte block markers such as 33030147 / 3072 / 3584.
            if 10_000_000 <= x <= 80_000_000 and 10_000_000 <= y <= 80_000_000:
                point = [round(x / 1e6, 5), round(y / 1e6, 5)]
                if not points or point != points[-1]:
                    points.append(point)
        objects.append(
            {
                "type": obj_type,
                "points": points,
                "header": ints[0] if obj_type == 14 else None,
            }
        )
    return objects


def close_ring(points: list[list[float]]) -> list[list[float]]:
    if len(points) >= 3 and points[0] != points[-1]:
        return points + [points[0]]
    return points


def distance(a: list[float], b: list[float]) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def find_on_boundary(point, boundary_lines, tolerance=0.03):
    best = (tolerance + 1, None, None)
    for line_index, line in enumerate(boundary_lines):
        for point_index, other in enumerate(line):
            gap = distance(point, other)
            if gap < best[0]:
                best = (gap, line_index, point_index)
    if best[1] is None or best[0] > tolerance:
        return None
    return best[1], best[2]


def same_boundary_line(a, b, boundary_lines):
    pa = find_on_boundary(a, boundary_lines)
    pb = find_on_boundary(b, boundary_lines)
    return bool(pa and pb and pa[0] == pb[0])


def boundary_interior(a, b, boundary_lines):
    """Intermediate points of the real boundary arc from a to b."""
    pa = find_on_boundary(a, boundary_lines)
    pb = find_on_boundary(b, boundary_lines)
    if not pa or not pb or pa[0] != pb[0]:
        return []
    line = boundary_lines[pa[0]]
    ia, ib = pa[1], pb[1]
    if ia == ib:
        return []
    if ia < ib:
        return line[ia + 1:ib]
    return list(reversed(line[ib + 1:ia]))


def dedupe(points):
    result = []
    for point in points:
        if not result or point != result[-1]:
            result.append(point)
    return result


def stitch_lines(lines, boundary_lines=None, tolerance=0.5):
    """Join MapInfo polylines into one closed ring.

    Source endpoints that lie on the outer boundary are joined by the real
    boundary points instead of a straight chord, so no source point is cut off.
    """
    remaining = [list(line) for line in lines if len(line) >= 2]
    if not remaining:
        return []
    if len(remaining) == 1:
        ring = list(remaining[0])
        if boundary_lines:
            ring = ring + boundary_interior(ring[-1], ring[0], boundary_lines)
        return close_ring(dedupe(ring))

    chain = list(remaining.pop(0))
    while remaining:
        best = None
        for index, line in enumerate(remaining):
            for reverse in (False, True):
                candidate = list(reversed(line)) if reverse else list(line)
                end_gap = distance(chain[-1], candidate[0])
                start_gap = distance(candidate[-1], chain[0])
                end_score = (0 if boundary_lines and same_boundary_line(chain[-1], candidate[0], boundary_lines)
                             else end_gap)
                start_score = (0 if boundary_lines and same_boundary_line(candidate[-1], chain[0], boundary_lines)
                               else start_gap)
                score = min(end_score, start_score)
                if best is None or score < best[0]:
                    best = (score, index, candidate, end_score <= start_score)

        score, index, candidate, append_at_end = best
        if score > tolerance:
            print(f"ВНИМАНИЕ: контур не сомкнулся, зазор {score:.3f}°; соединяем напрямую")
        remaining.pop(index)
        if append_at_end:
            bridge = boundary_interior(chain[-1], candidate[0], boundary_lines) if boundary_lines else []
            chain = chain + bridge + candidate
        else:
            bridge = boundary_interior(candidate[-1], chain[0], boundary_lines) if boundary_lines else []
            chain = candidate + bridge + chain

    if boundary_lines:
        chain = chain + boundary_interior(chain[-1], chain[0], boundary_lines)
    return close_ring(dedupe(chain))


def source_interior(a, b, sources, current_index, tolerance=0.03):
    """Real border arc shared with another uezd or with the outer boundary."""
    best = []
    for source_index, points in sources:
        if source_index == current_index:
            continue
        pa = find_on_boundary(a, [points], tolerance)
        pb = find_on_boundary(b, [points], tolerance)
        if not pa or not pb:
            continue
        ia, ib = pa[1], pb[1]
        if ia == ib:
            continue
        interior = points[ia + 1:ib] if ia < ib else list(reversed(points[ib + 1:ia]))
        if len(interior) > len(best):
            best = interior
    return best


def fill_shared_borders(ring, sources, current_index, gap_threshold=0.1, tolerance=0.03):
    """Replace long straight gaps by the real points of a neighbouring border."""
    result = list(ring)
    i = 0
    while i < len(result) - 1:
        a, b = result[i], result[i + 1]
        if distance(a, b) <= gap_threshold:
            i += 1
            continue
        interior = source_interior(a, b, sources, current_index, tolerance)
        if not interior:
            i += 1
            continue
        result[i + 1:i + 1] = interior
        i += len(interior) + 1
    return result


def main() -> None:
    boundary = [
        obj["points"]
        for obj in parse_objects(BOUNDARY)
        if obj["type"] == 8 and len(obj["points"]) >= 2
    ]
    boundary.extend(dedupe(line) for line in BOUNDARY_EXTRA)
    sources = [(-1, line) for line in boundary]
    for source_index, source_stem in enumerate(UEZDS):
        for obj in parse_objects(source_stem):
            if obj["type"] == 8 and len(obj["points"]) >= 2:
                sources.append((source_index, obj["points"]))
    districts = []
    for index, stem in enumerate(UEZDS):
        objects = parse_objects(stem)
        region = next((obj for obj in objects if obj["type"] == 14 and len(obj["points"]) >= 3), None)
        lines = [obj["points"] for obj in objects if obj["type"] == 8 and len(obj["points"]) >= 2]

        if region:
            ring = close_ring(region["points"])
            kind = "region"
        elif lines:
            ring = stitch_lines(lines, boundary)
            kind = "polyline"
        else:
            print(f"ВНИМАНИЕ: нет геометрии для {stem}")
            continue

        ring = fill_shared_borders(ring, sources, index)

        color, fill = COLORS[index % len(COLORS)]
        name = stem.replace("_уезд", " уезд").capitalize()
        districts.append(
            {
                "name": name,
                "file": stem + ".map",
                "kind": kind,
                "ring": ring,
                "rings": [ring],
                "lines": [] if kind == "region" else lines,
                "color": color,
                "fill": fill,
                "modernArea": MODERN_AREAS[index % len(MODERN_AREAS)],
            }
        )

    if len(districts) != len(UEZDS):
        print(f"ВНИМАНИЕ: собрано {len(districts)} уездов из {len(UEZDS)} ожидаемых")

    all_points = []
    for district in districts:
        all_points.extend(district["ring"])
        for line in district["lines"]:
            all_points.extend(line)
    for line in boundary:
        all_points.extend(line)

    view = [
        round(min(p[0] for p in all_points), 5),
        round(min(p[1] for p in all_points), 5),
        round(max(p[0] for p in all_points), 5),
        round(max(p[1] for p in all_points), 5),
    ]

    data = {
        "year": 1789,
        "yearFrom": 1789,
        "yearTo": 1919,
        "source": f"файлы MapInfo из {SOURCE.as_posix()}: 10 уездов, граница",
        "boundary": boundary,
        "districts": districts,
        "view": view,
    }
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (DATA / "archive-1789.json").write_text(text, encoding="utf-8")
    (DATA / "archive-1789.js").write_text("window.ARCHIVE_1789=" + text + ";", encoding="utf-8")

    print(f"Готово: {len(districts)} уездов, {len(boundary)} линий границы, view={view}")


if __name__ == "__main__":
    main()
