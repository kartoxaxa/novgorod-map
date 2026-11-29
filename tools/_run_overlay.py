from pathlib import Path
import traceback

root = Path("C:/Users/Kartoxa/Documents")
proj = next(p for p in root.iterdir() if (p / "novgorod-map").exists())
script = proj / "novgorod-map" / "tools" / "overlay_lines.py"
try:
    exec(compile(script.read_text(encoding="utf-8"), str(script), "exec"))
except Exception:
    (proj / "novgorod-map" / "tools" / "_overlay_err.txt").write_text(
        traceback.format_exc(), encoding="utf-8"
    )
