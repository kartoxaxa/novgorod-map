import json
import math
from pathlib import Path

SOURCE = Path(r"C:\Users\Kartoxa\Desktop\1919_точки.txt")
OUT_DIR = Path(__file__).resolve().parents[1] / "data"
RADIUS = 6378137.0


def mercator_to_lonlat(x: float, y: float) -> tuple[float, float]:
    lon = math.degrees(x / RADIUS)
    lat = math.degrees(math.atan(math.sinh(y / RADIUS)))
    return round(lon, 6), round(lat, 6)


def main() -> None:
    points = []
    for raw in SOURCE.read_text(encoding="utf-8").splitlines():
        parts = raw.split()
        if len(parts) < 2:
            continue
        try:
            x, y = float(parts[0]), float(parts[1])
        except ValueError:
            continue
        points.append(list(mercator_to_lonlat(x, y)))

    if len(points) < 3:
        raise SystemExit("Недостаточно точек")

    if len(points) >= 864 and points[847] == points[862] and points[848] == points[863]:
        points[848:863] = reversed(points[848:863])

    closed = points[0] == points[-1]
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    view = [round(min(xs), 6), round(min(ys), 6), round(max(xs), 6), round(max(ys), 6)]

    data = {
        "year": 1919,
        "yearFrom": 1919,
        "yearTo": 1926,
        "source": "1919_точки.txt: замкнутая граница 1919–1926, MapInfo Earth Projection 10, 104, m (Web Mercator)",
        "boundary": [points],
        "districts": [],
        "patches": [],
        "view": view,
    }

    (OUT_DIR / "archive-1919.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    (OUT_DIR / "archive-1919.js").write_text(
        "window.ARCHIVE_1919 = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )

    seen = {}
    duplicates = []
    for index, point in enumerate(points):
        key = tuple(point)
        if key in seen:
            duplicates.append((seen[key] + 1, index + 1))
        else:
            seen[key] = index

    report = (
        f"points={len(points)}\n"
        f"closed={closed}\n"
        f"first={points[0]}\n"
        f"last={points[-1]}\n"
        f"view={view}\n"
        f"duplicate_pairs={duplicates}\n"
    )
    (Path(__file__).resolve().parent / "_1919_report.txt").write_text(report, encoding="utf-8")
    print(report)


if __name__ == "__main__":
    main()
