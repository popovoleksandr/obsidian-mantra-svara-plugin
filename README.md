# Mantra Svara for Obsidian

Select a verse and apply the Mantra Svara fonts to the whole passage in one step. Each block has its own font size. The fonts are embedded and work offline: Mantra Svara in four styles for transliteration, and Mantra Svara Devanagari and Mantra Svara Bengali for those scripts.

Paste a verse or use the [Mantra Svara keyboards for Keyman](https://github.com/popovoleksandr/keyman-mantra-svara) to type svaras in Latin (IAST), Russian or Ukrainian transliteration, in Devanagari or in Bengali script.

## Install

1. Download and extract the [source ZIP](https://github.com/popovoleksandr/obsidian-mantra-svara-plugin/archive/refs/heads/main.zip), or clone this repository. In the project folder, run `python3 build.py` with Python 3.
2. Unzip `build/mantra-svara.zip` into your vault's `.obsidian/plugins/` folder. The file `.obsidian/plugins/mantra-svara/main.js` should sit beside `manifest.json` and `styles.css`.
3. Restart Obsidian. Under **Settings → Community plugins**, allow community plugins and enable **Mantra Svara**.

No system font, separate CSS snippet, note properties or Keyman installation is required. If you previously enabled a note-wide font snippet, switch it off to limit the font to selections.

## Format a verse

Select one or more lines in an editable Markdown note, then right-click.

| Menu | Command palette | Result |
| --- | --- | --- |
| **Format → Mantra** | **Mantra Svara: Toggle mantra** | Wrap the selection in one block. Run it again inside a block to remove the opening and closing lines. |
| **Insert → Mantra block** | **Mantra Svara: Insert mantra block** | Put the selection in a new block, or start an empty block at the cursor. |

Selecting part of a paragraph puts that passage on its own lines. The plugin preserves spaces and blank lines inside the verse. Use Undo to reverse the edit.

On mobile, use the [command palette](https://obsidian.md/help/command-palette) or add the commands to the mobile toolbar. The exact desktop submenus depend on Obsidian's menu structure.

## Devanagari and Bengali

The Hindi and Bengali keyboards put the svara marks of the transliteration after Devanagari and Bengali letters. Ordinary fonts of these scripts cannot draw that: the mark shows as an empty box or lands on its letter in the wrong place. Inside a mantra block the plugin draws it with Mantra Svara Devanagari or Mantra Svara Bengali.

You do not choose between the fonts. A block may mix transliteration, Devanagari and Bengali, and each syllable is drawn with the font that has its letters. Text outside a mantra block keeps the font of the note, so put every line with such svaras in a block.

## Change the size

Open **Settings → Mantra Svara → Default font size (px)**. Enter a positive number and check the preview. Obsidian saves the value for this vault. The reset button restores 24 px.

Both commands write the current default into the opening line of a [Markdown fenced block](https://obsidian.md/help/syntax).

```md
~~~mantra-svara size=24px
o⁴ ā²⁰
to˹yā˺2i
ā̂̂ р̣̌
~~~
```

Edit the opening line in Live Preview or Source mode. A block with `size=24px` stays at 24 px when you change the default. To have a block follow the plugin setting, remove the size and leave just `~~~mantra-svara` on the opening line.

Use the same number of tildes on both lines. The plugin adds extra tildes when needed to enclose a verse that contains them.

Block content is literal, including any Markdown. The text remains searchable Unicode. If the plugin is disabled, the passage displays as a standard code block. Earlier `mantra` blocks and inline Mantra Svara spans still display. To convert an old inline passage, select the whole phrase and choose **Insert → Mantra block**. The plugin leaves existing notes alone until you edit them.

The font moves superscript digits above the preceding letter, including those in m². Keep overlined syllables together in one script and style, on one line.

## Build and test

To reproduce the release’s `main.js` and run the tests, use Node.js 20 or newer with npm from the project root.

```sh
npm ci
npm run build
npm test
```

The build reads `src/plugin.js`, fills in the version in the copyright header and writes `main.js` at the project root. It needs no external packages. Obsidian supplies the Obsidian and CodeMirror modules at runtime.

To build the complete plugin, run `python3 build.py`. This standalone step uses the Python standard library to package the same JavaScript, manifest and stylesheet with all eight font files in `build/mantra-svara/` and `build/mantra-svara.zip`. See [fonts](fonts/README.md) to update the embedded files.

## License

The plugin is [MIT](LICENSE.md). The fonts are distributed under the [SIL Open Font License 1.1](fonts/OFL.txt): Mantra Svara is derived from Gentium Plus by SIL International, and Mantra Svara Devanagari and Mantra Svara Bengali from Noto Serif Devanagari and Noto Serif Bengali by the Noto Project Authors, with [their own copyright lines](fonts/NOTICE.txt).
