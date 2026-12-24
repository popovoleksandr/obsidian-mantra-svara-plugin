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
# The embedded fonts: file, family, weight and style. Mantra Svara has the Latin
# and Cyrillic letters; the other two have the letters of their script.
FACES = (
    ("MantraSvara-Regular", "Mantra Svara", 400, "normal"),
    ("MantraSvara-Italic", "Mantra Svara", 400, "italic"),
    ("MantraSvara-Bold", "Mantra Svara", 700, "normal"),
    ("MantraSvara-BoldItalic", "Mantra Svara", 700, "italic"),
    ("MantraSvaraDevanagari-Regular", "Mantra Svara Devanagari", 400, "normal"),
    ("MantraSvaraDevanagari-Bold", "Mantra Svara Devanagari", 700, "normal"),
    ("MantraSvaraBengali-Regular", "Mantra Svara Bengali", 400, "normal"),
    ("MantraSvaraBengali-Bold", "Mantra Svara Bengali", 700, "normal"),
)


def stylesheet():
    yield (ROOT / "src/plugin.css").read_text(encoding="utf-8")
    yield "/*\n" + (FONTS / "OFL.txt").read_text(encoding="utf-8") + "\n*/\n"
    yield "/*\n" + (FONTS / "NOTICE.txt").read_text(encoding="utf-8") + "*/\n"
    for file, family, weight, style in FACES:
        font = (FONTS / f"{file}.woff2").read_bytes()
        data = base64.b64encode(font).decode("ascii")
        yield f"""@font-face {{
  font-family: "{family}";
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
