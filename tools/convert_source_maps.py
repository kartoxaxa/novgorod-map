#!/usr/bin/env python3
"""Convert source TIFF atlas plates to PNG previews for Figma/inspection.

Run: py -3 tools/convert_source_maps.py
Output: source-maps/preview/*.png (max side 2200 px)
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "source-maps"
OUTPUT = SOURCE / "preview"
MAX_SIDE = 2200


def main() -> None:
    OUTPUT.mkdir(exist_ok=True)
    for path in sorted(SOURCE.glob("*.tif")):
        with Image.open(path) as image:
            print(f"{path.name}: {image.size} {image.mode}")
            image = image.convert("RGB")
            image.thumbnail((MAX_SIDE, MAX_SIDE))
            target = OUTPUT / f"{path.stem}.png"
            image.save(target, optimize=True)
            print(f"  -> {target.name} {image.size}")


if __name__ == "__main__":
    main()
