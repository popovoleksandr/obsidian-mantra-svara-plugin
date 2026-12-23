# Mantra Svara

These four WOFF2 files contain the complete [Mantra Svara fonts](https://github.com/popovoleksandr/keyman-mantra-svara/tree/main/fonts) based on Gentium Plus 6.200 by SIL International, with additions for Sāma Veda gāna. They are licensed under the [SIL Open Font License 1.1](OFL.txt).

The plugin builds from the included files. To refresh them from a sibling checkout of the keyboard project, install fontTools with Brotli support and run this from the plugin project root.

```sh
python3 - <<'PY'
from pathlib import Path
from fontTools.ttLib import TTFont

for path in Path("../keyman-mantra-svara/fonts").glob("MantraSvara-*.ttf"):
    font = TTFont(path, recalcTimestamp=False)
    font.flavor = "woff2"
    font.save(Path("fonts") / path.with_suffix(".woff2").name)
PY
```
