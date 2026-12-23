// Mantra Svara __VERSION__. Copyright (c) 2026 Oleksandr Popov (Ananta Rāma dāsa). MIT.
"use strict";

const { Plugin, PluginSettingTab, Setting, Notice, editorLivePreviewField } = require("obsidian");
const { Decoration, ViewPlugin } = require("@codemirror/view");
const { syntaxTree } = require("@codemirror/language");

const OPEN = '<span class="mantra-svara-inline">';
const CLOSE = "</span>";
const DEFAULT_FONT_SIZE = 24;
const SIZE_PROPERTY = "--mantra-svara-default-size";

function validSize(value) {
    return Number.isFinite(value) && value > 0;
}

class MantraSettingsTab extends PluginSettingTab {
    constructor(plugin) {
        super(plugin.app, plugin);
        this.plugin = plugin;
    }

    display() {
        const { containerEl, plugin } = this;
        containerEl.empty();
        let field;
        new Setting(containerEl)
            .setName("Default font size (px)")
            .setDesc("Applies to new blocks and blocks without a size.")
            .addText(text => {
                field = text;
                const input = text.inputEl;
                input.type = "number";
                input.step = "any";
                input.inputMode = "decimal";
                input.classList.add("mantra-svara-size-input");
                input.setAttribute("aria-label", "Default font size in pixels");
                text.setValue(String(plugin.settings.defaultFontSize));
                text.onChange(() => {
                    if (validSize(input.valueAsNumber)) {
                        plugin.setDefaultFontSize(input.valueAsNumber);
                    }
                });
                input.addEventListener("blur", () => text.setValue(String(plugin.settings.defaultFontSize)));
            })
            .addExtraButton(button => button.setIcon("rotate-ccw")
                .setTooltip("Reset to 24 px")
                .onClick(() => {
                    field.setValue(String(DEFAULT_FONT_SIZE));
                    plugin.setDefaultFontSize(DEFAULT_FONT_SIZE);
                }));
        containerEl.createDiv({ cls: "mantra-svara-block", text: "kṛṣṇâ̂   ā̂̂   р̣̌   o⁴   ā²⁰   to˹yā˺2i" });
    }
}

function* phrases(line) {
    let start = 0;
    while ((start = line.indexOf(OPEN, start)) !== -1) {
        const from = start + OPEN.length;
        const to = line.indexOf(CLOSE, from);
        if (to === -1) break;
        const end = to + CLOSE.length;
        yield { start, from, to, end };
        start = end;
    }
}

// A single transaction keeps the original text one Undo away.
function apply(editor, changes, cursor) {
    editor.transaction({ changes, selection: { from: cursor } });
    editor.focus();
}

function insideCode(editor) {
    const state = editor.cm?.state;
    if (!state) return false;
    const { from } = state.selection.main;
    const tree = syntaxTree(state);
    const node = tree.resolveInner(from, from === state.doc.lineAt(from).to ? -1 : 1);
    return /codeblock|code-block|inline-code|frontmatter/.test(node.name);
}

// Parse only a positive pixel value. Never copy arbitrary Markdown into CSS.
function parseFence(line) {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!match) return null;
    const [, marker, raw] = match;
    const [language, ...options] = raw.trim().split(/\s+/);
    const mantra = language === "mantra-svara" || language === "mantra";
    const sizeOption = options.find(option => option.startsWith("size="));
    const pixels = /^size=(\d+(?:\.\d+)?)(?:px)?$/.exec(sizeOption)?.[1];
    const size = validSize(Number(pixels)) ? Number(pixels) + "px" : null;
    return { marker, mantra, size };
}

function applySize(block, size) {
    const property = "--mantra-svara-size";
    if (block.style.getPropertyValue(property) !== (size || "")) {
        block.style.setProperty(property, size || "");
    }
}

function renderMantra(source, element, context) {
    const section = context.getSectionInfo(element);
    const header = section?.text.split("\n", section.lineStart + 1)[section.lineStart];
    const size = header && parseFence(header)?.size;
    const block = element.createDiv({ cls: "mantra-svara-block", text: source });
    if (size) applySize(block, size);
}

// Only commands scan for the enclosing fence. Track other languages too, so
// a mantra example nested in a longer Markdown code fence is left alone.
function enclosingBlock(editor, line) {
    let open = null;
    const last = editor.lastLine();
    for (let i = 0; i <= last; i++) {
        if (!open && i > line) break;
        const text = editor.getLine(i);
        if (!open) {
            const fence = parseFence(text);
            if (fence) open = { ...fence, start: i };
        } else if (/^ {0,3}(?:`+|~+)\s*$/.test(text) && text.trimStart().startsWith(open.marker)) {
            if (i >= line) return { ...open, end: i };
            open = null;
        }
    }
    return open;
}

function removeBlock(editor, block) {
    const from = { line: block.start, ch: 0 };
    const to = { line: block.end, ch: editor.getLine(block.end).length };
    const lines = [];
    for (let i = block.start + 1; i < block.end; i++) lines.push(editor.getLine(i));
    apply(editor, [{ from, to, text: lines.join("\n") }], from);
}

function insertBlock(editor, fontSize, toggle = false) {
    const from = { ...editor.getCursor("from") };
    const to = { ...editor.getCursor("to") };
    const block = enclosingBlock(editor, from.line);
    if (block) {
        const last = to.line > from.line && to.ch === 0 ? to.line - 1 : to.line;
        if (toggle && block.mantra && block.end !== undefined && last <= block.end) {
            removeBlock(editor, block);
        } else {
            new Notice("Select text outside an existing block.");
        }
        return;
    }
    if (insideCode(editor) || editor.inTableCell) {
        new Notice("Select text outside code, tables and note properties.");
        return;
    }

    // A Live Preview selection may cover the text of a v1.0 span without
    // including its tags. Expand complete phrases, never split the tags.
    for (const phrase of phrases(editor.getLine(from.line))) {
        if (from.ch === phrase.from) from.ch = phrase.start;
    }
    for (const phrase of phrases(editor.getLine(to.line))) {
        if (to.ch === phrase.to) to.ch = phrase.end;
    }
    for (const pos of [from, to]) {
        for (const phrase of phrases(editor.getLine(pos.line))) {
            if (pos.ch > phrase.start && pos.ch < phrase.end) {
                new Notice("Select the complete inline mantra to convert it to a block.");
                return;
            }
        }
    }
    const selection = editor.getRange(from, to);
    // Shift+Down can include the line break before the following paragraph.
    const body = selection.replace(/\n$/, "").replace(/<span class="mantra-svara-inline">([^<\n]*)<\/span>/g, "$1");
    const prefix = from.ch === 0 ? "" : "\n";
    const suffix = selection.endsWith("\n") || to.ch < editor.getLine(to.line).length ||
        (selection && to.line === editor.lastLine()) ? "\n" : "";
    let fence = "~~~";
    for (const run of body.match(/~{3,}/g) || []) {
        if (run.length >= fence.length) fence = "~".repeat(run.length + 1);
    }
    const text = prefix + fence + "mantra-svara size=" + fontSize + "px\n" + body + "\n" + fence + suffix;
    const first = from.line + (prefix ? 1 : 0);
    // Leave a filled block in preview. For an empty block, start typing inside.
    const line = first + (selection ? body.split("\n").length + 2 : 1);
    apply(editor, [{ from, to, text }], { line, ch: 0 });
}

// Live Preview renders inactive spans and fenced blocks itself. Apply the
// same font while editing their source.
const phraseStyle = Decoration.mark({ class: "mantra-svara-inline" });
const hideTag = Decoration.replace({});
function editorLine(header) {
    const fence = parseFence(header);
    if (!fence?.mantra) return null;
    const attributes = fence.size ? { style: "--mantra-svara-size: " + fence.size } : {};
    return Decoration.line({ class: "mantra-svara-line", attributes });
}

function decorate(view) {
    const { state } = view;
    const { doc } = state;
    const tree = syntaxTree(state);
    const selection = state.selection.main;
    const live = state.field(editorLivePreviewField, false);
    const ranges = [];
    let lastLine = 0;
    for (const range of view.visibleRanges) {
        const first = Math.max(doc.lineAt(range.from).number, lastLine + 1);
        lastLine = doc.lineAt(range.to).number;
        let lineStyle;
        for (let number = first; number <= lastLine; number++) {
            const line = doc.line(number);
            if (!line.length) continue;
            const token = tree.resolveInner(line.from, 1).name;
            if (token.includes("codeblock") || token.includes("code-block")) {
                if (token.includes("formatting-code-block")) {
                    lineStyle = editorLine(line.text);
                    continue;
                }
                // The viewport may start partway through a long code block.
                if (lineStyle === undefined) {
                    for (let i = number - 1; i > 0; i--) {
                        const previous = doc.line(i);
                        if (tree.resolveInner(previous.from, 1).name.includes("formatting-code-block")) {
                            lineStyle = editorLine(previous.text);
                            break;
                        }
                    }
                }
                if (lineStyle) ranges.push(lineStyle.range(line.from));
                continue;
            }
            for (const phrase of phrases(line.text)) {
                const start = line.from + phrase.start;
                if (!tree.resolveInner(start, 1).name.includes("html-begin")) continue;
                const from = line.from + phrase.from;
                const to = line.from + phrase.to;
                const end = line.from + phrase.end;
                // Obsidian exposes the HTML even with the caret just after
                // the closing tag. Show the formatted result immediately.
                const atEdge = live && selection.empty &&
                    (selection.head === start || selection.head === end);
                if (atEdge) ranges.push(hideTag.range(start, from));
                if (from < to) ranges.push(phraseStyle.range(from, to));
                if (atEdge) ranges.push(hideTag.range(to, end));
            }
        }
    }
    return Decoration.set(ranges);
}

const editorStyles = ViewPlugin.fromClass(class {
    constructor(view) {
        this.decorations = decorate(view);
    }
    update(update) {
        if (update.docChanged || update.viewportChanged || update.selectionSet ||
            update.state.field(editorLivePreviewField, false) !== update.startState.field(editorLivePreviewField, false) ||
            syntaxTree(update.state) !== syntaxTree(update.startState)) {
            this.decorations = decorate(update.view);
        }
    }
    docViewUpdate(view) {
        // Live Preview can reuse a widget when the verse stays the same
        // but its opening line changes, for example on Undo or Sync.
        if (!view.state.field(editorLivePreviewField, false)) return;
        for (const block of view.contentDOM.querySelectorAll(".cm-preview-code-block .mantra-svara-block")) {
            const widget = block.closest(".cm-preview-code-block");
            const header = view.state.doc.lineAt(view.posAtDOM(widget));
            const fence = parseFence(header.text);
            if (fence?.mantra) applySize(block, fence.size);
        }
    }
}, { decorations: plugin => plugin.decorations });

function addMenuAction(menu, group, title, icon, action) {
    // Format is an existing submenu. Recent versions build Insert from section
    // names when the menu opens. The public API only exposes addItem/setSection.
    const section = "selection." + group;
    const groupIcon = group === "format" ? "lucide-paintbrush" : "lucide-list-plus";
    const parent = Array.isArray(menu.items) && menu.items.find(item =>
        typeof item.submenu?.addItem === "function" &&
        (item.section === section || item.icon === groupIcon || item.iconEl?.querySelector?.("." + groupIcon)));
    const target = parent ? parent.submenu : menu;
    target.addItem(item => item.setSection(section + ".advanced")
        .setTitle(title).setIcon(icon).onClick(action));
}

module.exports = class MantraSvaraPlugin extends Plugin {
    async loadSettings() {
        const data = await this.loadData();
        const size = data?.defaultFontSize;
        this.settings = { ...data, defaultFontSize: validSize(size) ? size : DEFAULT_FONT_SIZE };
        this.updateWindows();
    }

    updateWindows(clear = false) {
        const docs = new Set([this.app.workspace.containerEl.ownerDocument]);
        this.app.workspace.iterateAllLeaves(leaf => docs.add(leaf.view.containerEl.ownerDocument));
        for (const doc of docs) {
            if (clear) doc.body.style.removeProperty(SIZE_PROPERTY);
            else doc.body.style.setProperty(SIZE_PROPERTY, this.settings.defaultFontSize + "px");
        }
    }

    setDefaultFontSize(size) {
        if (!validSize(size) || size === this.settings.defaultFontSize) return;
        this.settings.defaultFontSize = size;
        this.updateWindows();
        // A slow vault may still be writing the first digit when the next is typed.
        this.pendingSave = (this.pendingSave || Promise.resolve())
            .then(() => this.saveData({ ...this.settings }))
            .catch(() => new Notice("Mantra Svara could not save the font size. Check the vault's write permissions."));
        return this.pendingSave;
    }

    onExternalSettingsChange() {
        return this.loadSettings();
    }

    async onload() {
        await this.loadSettings();
        this.register(() => this.updateWindows(true));
        this.registerEvent(this.app.workspace.on("window-open", (_, win) => {
            win.document.body.style.setProperty(SIZE_PROPERTY, this.settings.defaultFontSize + "px");
        }));
        this.addSettingTab(new MantraSettingsTab(this));

        const toggle = editor => insertBlock(editor, this.settings.defaultFontSize, true);
        const insert = editor => insertBlock(editor, this.settings.defaultFontSize);
        this.addCommand({ id: "toggle-mantra", name: "Toggle mantra", icon: "type",
            editorCallback: toggle });
        this.addCommand({ id: "insert-mantra-block", name: "Insert mantra block", icon: "text-quote",
            editorCallback: insert });

        this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor) => {
            addMenuAction(menu, "format", "Mantra", "type", () => toggle(editor));
            addMenuAction(menu, "insert", "Mantra block", "text-quote", () => insert(editor));
        }));
        this.registerMarkdownCodeBlockProcessor("mantra-svara", renderMantra);
        this.registerMarkdownCodeBlockProcessor("mantra", renderMantra); // v1.0 blocks
        this.registerEditorExtension(editorStyles);
    }
};
