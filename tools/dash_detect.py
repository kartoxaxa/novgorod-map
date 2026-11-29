from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

root = Path("C:/Users/Kartoxa/Documents")
proj = next(p for p in root.iterdir() if p.name.startswith(chr(0x41F)))
mapdir = proj / "novgorod-map" / "source-maps"
jpg = next(mapdir.glob("*.jpg"))

img = Image.open(jpg).convert("L")
scale = 4
small = img.resize((img.width // scale, img.height // scale), Image.BILINEAR)
a = np.asarray(small)
mask = a < 100

thick_img = (
    Image.fromarray((mask * 255).astype("uint8"))
    .filter(ImageFilter.MinFilter(3))
    .filter(ImageFilter.MaxFilter(3))
)
thick = np.asarray(thick_img) > 0
thin = mask & ~thick

h, w = thin.shape
visited = np.zeros_like(thin, dtype=bool)
components = []

for y in range(h):
    for x in range(w):
        if not thin[y, x] or visited[y, x]:
            continue
        q = deque([(y, x)])
        visited[y, x] = True
        points = []
        while q:
            cy, cx = q.popleft()
            points.append((cy, cx))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and thin[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        if len(points) < 3:
            continue
        ys = [p[0] for p in points]
        xs = [p[1] for p in points]
        x1, x2, y1, y2 = min(xs), max(xs), min(ys), max(ys)
        bw, bh = x2 - x1 + 1, y2 - y1 + 1
        components.append((len(points), bw, bh, x1, y1, x2, y2))

dash = np.zeros_like(thin, dtype=bool)
candidates = 0
for area, bw, bh, x1, y1, x2, y2 in components:
    aspect = max(bw, bh) / max(1, min(bw, bh))
    if 3 <= area <= 120 and aspect >= 3:
        candidates += 1
        for yy in range(y1, y2 + 1):
            for xx in range(x1, x2 + 1):
                if thin[yy, xx]:
                    dash[yy, xx] = True

base = Image.open(jpg).convert("RGBA")
size = base.size

dash_full = Image.fromarray((dash * 255).astype("uint8")).resize(size, Image.NEAREST)
purple = Image.new("RGBA", size, (138, 43, 226, 110))
purple_overlay = Image.new("RGBA", size, (0, 0, 0, 0))
purple_overlay.paste(purple, (0, 0), dash_full)

gray_full = Image.open(jpg).convert("L")
mask_full = np.asarray(gray_full.point(lambda v: 255 if v < 80 else 0)) > 0
thick_full = (
    np.asarray(
        Image.fromarray((mask_full * 255).astype("uint8"))
        .filter(ImageFilter.MinFilter(7))
        .filter(ImageFilter.MaxFilter(7))
    )
    > 0
)
red = Image.new("RGBA", size, (255, 0, 0, 100))
red_overlay = Image.new("RGBA", size, (0, 0, 0, 0))
red_overlay.paste(red, (0, 0), Image.fromarray((thick_full * 255).astype("uint8")))

preview = proj / "novgorod-map" / "source-maps" / "preview"
preview.mkdir(parents=True, exist_ok=True)

purple_path = preview / "aksioma_demo_dashed_purple.png"
Image.alpha_composite(base, purple_overlay).convert("RGB").save(purple_path)

combined_path = preview / "aksioma_demo_combined.png"
Image.alpha_composite(Image.alpha_composite(base, purple_overlay), red_overlay).convert("RGB").save(combined_path)

print("components", len(components), "candidates", candidates)
print("purple", purple_path)
print("combined", combined_path)
