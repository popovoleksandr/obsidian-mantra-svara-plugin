"""Build an offline Obsidian plugin using only the Python standard library."""
import base64
import json
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
FONTS = ROOT / "fonts"
MANIFEST = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
PLUGIN = MANIFEST["id"]
OUTPUT = ROOT / "build" / PLUGIN


def stylesheet():
    yield (ROOT / "src/plugin.css").read_text(encoding="utf-8")
    yield "/*\n" + (FONTS / "OFL.txt").read_text(encoding="utf-8") + "\n*/\n"
    for face, weight, style in (
        ("Regular", 400, "normal"),
        ("Italic", 400, "italic"),
        ("Bold", 700, "normal"),
        ("BoldItalic", 700, "italic"),
    ):
        font = (FONTS / f"MantraSvara-{face}.woff2").read_bytes()
        data = base64.b64encode(font).decode("ascii")
        yield f"""@font-face {{
  font-family: "Mantra Svara";
  font-style: {style};
  font-weight: {weight};
  font-display: swap;
  src: url("data:font/woff2;base64,{data}") format("woff2");
}}
"""


def build():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    copyfile(ROOT / "manifest.json", OUTPUT / "manifest.json")
    source = (ROOT / "src/plugin.js").read_text(encoding="utf-8")
    script = source.replace("__VERSION__", MANIFEST["version"], 1)
    (OUTPUT / "main.js").write_bytes(script.encode("utf-8"))
    (OUTPUT / "styles.css").write_bytes("\n".join(stylesheet()).encode("utf-8"))
    archive = OUTPUT.with_suffix(".zip")
    with ZipFile(archive, "w", compression=ZIP_DEFLATED) as package:
        for name in ("manifest.json", "main.js", "styles.css"):
            package.write(OUTPUT / name, f"{PLUGIN}/{name}")
    print(archive)


if __name__ == "__main__":
    build()
