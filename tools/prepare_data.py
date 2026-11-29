#!/usr/bin/env python3
"""Prepare editable data files for the Novgorod map site.

Sources:
  * district polygons — OSM boundaries gist (admin_level 6, parent = Novgorod Oblast);
  * settlements — atd.openstreetmap.ru region/district pages + OSM node coordinates.

Run:  py -3 tools/prepare_data.py
The script is safe to re-run: it overwrites only generated files in ../data.
"""

from __future__ import annotations

import html
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
CACHE = ROOT / "tools" / ".cache"
UA = "NovgorodMapDemo/1.0 (educational local project)"

BOUNDARY_SOURCE = (
    "https://gist.githubusercontent.com/heaviss/7432d4fcb5e920324551cab143ec986a/"
    "raw/d247d8911f2f9b4d7f3f2bbd71b583e432f5959a/OSM_russian_boundaries.geojson"
)
REGION_PAGE = "https://atd.openstreetmap.ru/r89331.html"
OSM_NODE_URL = "https://api.openstreetmap.org/api/0.6/nodes?nodes={ids}"


def fetch(url: str, tries: int = 4) -> str:
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(request, timeout=90) as response:
                return response.read().decode("utf-8")
        except Exception:
            if attempt == tries - 1:
                raise
            time.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")


def strip_tags(value: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", value)).strip()


def round_coordinates(geometry: dict, digits: int = 5) -> dict:
    if geometry["type"] == "Polygon":
        rings = [geometry["coordinates"]]
        out_rings = [[[round(x, digits), round(y, digits)] for x, y in ring] for ring in rings]
        return {"type": "Polygon", "coordinates": out_rings[0]}
    if geometry["type"] == "MultiPolygon":
        return {
            "type": "MultiPolygon",
            "coordinates": [
                [[[round(x, digits), round(y, digits)] for x, y in ring] for ring in polygon]
                for polygon in geometry["coordinates"]
            ],
        }
    return geometry


def build_districts() -> list[dict]:
    raw_path = CACHE / "ru_boundaries.geojson"
    if not raw_path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        raw_path.write_text(fetch(BOUNDARY_SOURCE), encoding="utf-8")
    collection = json.loads(raw_path.read_text(encoding="utf-8"))
    result = []
    for feature in collection["features"]:
        props = feature["properties"]
        if str(props.get("admin_level")) != "6":
            continue
        if "-89331" not in str(props.get("parents", "")):
            continue
        name = props.get("local_name") or props.get("name") or ""
        result.append(
            {
                "type": "Feature",
                "properties": {
                    "name": name,
                    "name_en": props.get("name", ""),
                    "osm_id": props.get("osm_id"),
                },
                "geometry": round_coordinates(feature["geometry"]),
            }
        )
    result.sort(key=lambda f: f["properties"]["name"])
    return result


def build_oblast() -> dict | None:
    raw_path = CACHE / "ru_boundaries.geojson"
    collection = json.loads(raw_path.read_text(encoding="utf-8"))
    for feature in collection["features"]:
        if feature["properties"].get("osm_id") == -89331:
            return {
                "type": "Feature",
                "properties": {"name": "Новгородская область"},
                "geometry": round_coordinates(feature["geometry"]),
            }
    return None


def parse_settlement_rows(page_html: str, district_name: str) -> list[dict]:
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", page_html, flags=re.S | re.I)
    items = []
    for row in rows:
        node_match = re.search(r"/node/(\d+)", row)
        if not node_match:
            continue
        cells = re.findall(r"<td[^>]*>(.*?)</td>", row, flags=re.S | re.I)
        if len(cells) < 5:
            continue
        name = strip_tags(cells[2])
        kind = strip_tags(cells[4])
        if not name:
            continue
        items.append(
            {
                "name": name,
                "kind": kind,
                "district": district_name,
                "node_id": int(node_match.group(1)),
            }
        )
    return items


def parse_district_pages() -> list[dict]:
    page = fetch(REGION_PAGE)
    links = re.findall(r'href="(r\d+\.html)">([^<]+)</a>', page)
    settlements = []
    for href, district_name in links:
        if not district_name.strip():
            continue
        district_name = strip_tags(district_name)
        page_url = urllib.parse.urljoin(REGION_PAGE, href)
        page_html = fetch(page_url)
        found = parse_settlement_rows(page_html, district_name)
        print(f"  {district_name}: {len(found)}")
        settlements.extend(found)
        time.sleep(0.15)
    return settlements


def fetch_node_coordinates(settlements: list[dict]) -> None:
    ids = sorted({item["node_id"] for item in settlements})
    coords: dict[int, tuple[float, float]] = {}
    batch_size = 80
    for offset in range(0, len(ids), batch_size):
        batch = ids[offset : offset + batch_size]
        xml = fetch(OSM_NODE_URL.format(ids=",".join(map(str, batch))))
        for node in re.finditer(r"<node\s([^>]+)/?>", xml):
            attrs = dict(re.findall(r'(\w+)="([^"]+)"', node.group(1)))
            if "lat" in attrs and "lon" in attrs:
                coords[int(attrs["id"])] = (round(float(attrs["lat"]), 6), round(float(attrs["lon"]), 6))
        print(f"  coordinates: {min(offset + batch_size, len(ids))}/{len(ids)}")
        time.sleep(0.2)
    for item in settlements:
        point = coords.get(item["node_id"])
        if point:
            item["lat"], item["lon"] = point
    settlements[:] = [item for item in settlements if "lat" in item]


def write_js(name: str, variable: str, payload) -> None:
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    (DATA / f"{name}.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA / f"{name}.js").write_text(f"window.{variable} = {text};\n", encoding="utf-8")


def main() -> None:
    DATA.mkdir(exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)

    print("District polygons...")
    districts = build_districts()
    write_js("districts", "NOVGOROD_DISTRICTS", districts)
    oblast = build_oblast()
    if oblast:
        write_js("oblast", "NOVGOROD_OBLAST", oblast)
    print(f"  {len(districts)} districts + region outline")

    print("Settlements...")
    settlements = parse_district_pages()
    print(f"  {len(settlements)} rows, loading coordinates")
    fetch_node_coordinates(settlements)
    excluded = {"ж/д станция", "разъезд", ""}
    settlements[:] = [item for item in settlements if item["kind"] not in excluded]
    settlements.sort(key=lambda item: (item["name"], item["district"]))
    write_js("settlements", "NOVGOROD_SETTLEMENTS", settlements)
    print(f"  {len(settlements)} settlements with coordinates")


if __name__ == "__main__":
    main()
