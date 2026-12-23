"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Load the public plugin entry point with just the APIs used in these tests.
const modules = {
    obsidian: { Plugin: class {}, PluginSettingTab: class {}, Notice: class {} },
    "@codemirror/view": {
        Decoration: { mark() {}, line() {}, replace() {} },
        ViewPlugin: { fromClass: plugin => plugin }
    },
    "@codemirror/language": {}
};
const entry = {};
vm.runInNewContext(fs.readFileSync(require.resolve("../src/plugin.js"), "utf8"), {
    module: entry, require: id => modules[id]
});
const plugin = new entry.exports();
const commands = {};
const props = new Map();
const doc = { body: { style: {
    setProperty: (key, value) => props.set(key, value),
    removeProperty: key => props.delete(key)
} } };
plugin.app = { workspace: {
    containerEl: { ownerDocument: doc },
    iterateAllLeaves() {},
    on(name, callback) {
        if (name === "editor-menu") plugin.menu = callback;
        if (name === "window-open") plugin.windowOpen = callback;
    }
} };
let saved = null;
plugin.loadData = async () => saved;
plugin.saveData = async data => { saved = { ...data }; };
plugin.addSettingTab = tab => { plugin.tab = tab; };
plugin.register = clean => { plugin.cleanup = clean; };
plugin.addCommand = command => { commands[command.id] = command.editorCallback; };
plugin.registerEvent = () => {};
plugin.registerEditorExtension = () => {};
plugin.registerMarkdownCodeBlockProcessor = (language, render) => {
    plugin[language] = render;
};
test.before(async () => { await plugin.onload(); });
const toggle = editor => commands["toggle-mantra"](editor);
const block = editor => commands["insert-mantra-block"](editor);
const wrap = text => '<span class="mantra-svara-inline">' + text + '</span>';
const header = "~~~mantra-svara size=24px";
const verse = text => header + "\n" + text + "\n~~~";

class Editor {
    constructor(text, start = 0, end = text.length) {
        this.text = text;
        this.select(start, end);
        this.edits = 0;
    }
    select(start, end = start) {
        this.from = this.position(start);
        this.to = this.position(end);
    }
    position(offset) {
        const lines = this.text.slice(0, offset).split("\n");
        return { line: lines.length - 1, ch: lines.at(-1).length };
    }
    offset({line, ch}) {
        assert.ok(ch <= this.getLine(line).length);
        return this.text.split("\n").slice(0, line).reduce((n, s) => n + s.length + 1, ch);
    }
    getCursor(side) { return this[side]; }
    getLine(line) { return this.text.split("\n")[line]; }
    lastLine() { return this.text.split("\n").length - 1; }
    getRange(from, to) { return this.text.slice(this.offset(from), this.offset(to)); }
    transaction({changes, selection}) {
        this.edits++;
        for (const {from, to, text} of [...changes].reverse()) {
            this.text = this.text.slice(0, this.offset(from)) + text + this.text.slice(this.offset(to));
        }
        this.select(this.offset(selection.from));
    }
    focus() {}
}

test("a partial overlap never clips a tag or changes an earlier line", () => {
    const editor = new Editor("a\nb " + wrap("ṛ̌"));
    editor.select(0, editor.text.indexOf("ṛ̌") + 1);
    toggle(editor);
    assert.equal(editor.edits, 0);
});

test("a block splits a paragraph at exactly the selected characters", () => {
    const editor = new Editor("left o⁴ ā²⁰ right", 5, 11);
    block(editor);
    assert.equal(editor.text, "left \n~~~mantra-svara size=24px\no⁴ ā²⁰\n~~~\n right");
    assert.deepEqual(editor.from, { line: 4, ch: 0 });
});

test("line selection works with or without its final newline", () => {
    for (const end of [3, 4]) {
        const editor = new Editor("a\nb\nc", 0, end);
        block(editor);
        assert.equal(editor.text, "~~~mantra-svara size=24px\na\nb\n~~~\nc");
        assert.deepEqual(editor.from, { line: 4, ch: 0 });
    }
});

test("empty block starts inside, a completed block leaves the cursor outside", () => {
    const empty = new Editor("");
    block(empty);
    assert.equal(empty.text, "~~~mantra-svara size=24px\n\n~~~");
    assert.deepEqual(empty.from, { line: 1, ch: 0 });
    const filled = new Editor("o⁴");
    block(filled);
    assert.equal(filled.text, "~~~mantra-svara size=24px\no⁴\n~~~\n");
    assert.deepEqual(filled.from, { line: 3, ch: 0 });
});

function menu(items = []) {
    return { items, addItem(create) {
        const item = {
            setTitle(title) { this.title = title; return this; },
            setSection(section) { this.section = section; return this; },
            setIcon() { return this; },
            onClick(callback) { this.click = callback; }
        };
        create(item);
        items.push(item);
    } };
}

test("use the existing localized Format submenu and the native Insert section", () => {
    const format = menu();
    const root = menu([{ section: "selection.format", title: "Формат", submenu: format }]);
    const editor = new Editor("ā²⁰");
    plugin.menu(root, editor);
    assert.equal(format.items[0].title, "Mantra");
    format.items[0].click();
    assert.equal(editor.text, verse("ā²⁰") + "\n");
    assert.equal(root.items[1].section, "selection.insert.advanced");
    assert.equal(root.items[1].title, "Mantra block");
});

test("fall back to public menu methods when submenus are unavailable", () => {
    const root = menu();
    plugin.menu({ addItem: root.addItem.bind(root) }, new Editor(""));
    assert.deepEqual(root.items.map(x => x.title), ["Mantra", "Mantra block"]);
});

test("convert complete inline mantras to plain block content without splitting tags", () => {
    const text = wrap("o⁴") + "\n" + wrap("ā²⁰");
    const editor = new Editor(text);
    editor.select(text.indexOf("o⁴"), text.indexOf("ā²⁰"));
    block(editor);
    assert.equal(editor.text, text);
    editor.select(0, text.length);
    block(editor);
    assert.equal(editor.text, "~~~mantra-svara size=24px\no⁴\nā²⁰\n~~~\n");
});

test("an older menu can identify Insert by its icon", () => {
    const insert = menu();
    const root = menu([{ icon: "lucide-list-plus", submenu: insert }]);
    plugin.menu(root, new Editor(""));
    assert.equal(insert.items[0].title, "Mantra block");
});

test("Format creates one block for all selected lines, including blank lines", () => {
    const text = "ā̂̂ р̣̌ о⁴\n\n  to˹yā˺2i";
    const editor = new Editor("before\n" + text + "\nafter", 7, 7 + text.length);
    toggle(editor);
    assert.equal(editor.text, "before\n" + verse(text) + "\nafter");
    assert.equal(editor.edits, 1);
    editor.select(editor.text.indexOf("о⁴"));
    toggle(editor);
    assert.equal(editor.text, "before\n" + text + "\nafter");
});

test("Format converts even one selected phrase to a block", () => {
    const editor = new Editor("a ṛ̌ b", 2, 4);
    toggle(editor);
    assert.equal(editor.text, "a \n" + verse("ṛ̌") + "\n b");
});

test("Format and Insert both put the caret inside a new empty block", () => {
    const editor = new Editor("");
    toggle(editor);
    assert.equal(editor.text, verse(""));
    assert.deepEqual(editor.from, { line: 1, ch: 0 });
    block(editor);
    assert.equal(editor.edits, 1);
    toggle(editor);
    assert.equal(editor.text, "");
});

test("a complete v1.0 span can be selected by its visible text", () => {
    const editor = new Editor(wrap("o⁴"));
    const start = editor.text.indexOf("o⁴");
    editor.select(start, start + 2);
    toggle(editor);
    assert.equal(editor.text, verse("o⁴") + "\n");
});

test("a longer fence preserves literal tildes and backticks", () => {
    const text = "o⁴\n~~~\n```\nend";
    const editor = new Editor(text);
    toggle(editor);
    assert.equal(editor.text, "~~~~mantra-svara size=24px\n" + text + "\n~~~~\n");
    editor.select(editor.text.indexOf("end"));
    toggle(editor);
    assert.equal(editor.text, text + "\n");
});

test("do not unwrap examples nested inside other code, partial blocks or an unclosed block", () => {
    for (const text of ["````md\n" + verse("o⁴") + "\n````", header + "\no⁴", "~~~js\no⁴\n~~~"]) {
        const editor = new Editor(text);
        editor.select(text.indexOf("o⁴"));
        toggle(editor);
        assert.equal(editor.edits, 0);
    }
    const editor = new Editor(verse("o⁴") + "\ntrailing text");
    toggle(editor);
    assert.equal(editor.edits, 0);
});

test("remove precisely the selected block when other blocks share its contents", () => {
    const editor = new Editor(verse("a") + "\n" + verse("a") + "\nend");
    editor.select(verse("a").length + 1, editor.text.indexOf("end"));
    toggle(editor);
    assert.equal(editor.text, verse("a") + "\na\nend");
});

test("old and new blocks render literally with independent optional sizes", () => {
    const body = "   ā²⁰\n<b>o⁴</b>\n";
    assert.equal(plugin.mantra, plugin["mantra-svara"]);
    for (const [option, expected] of [["24px","24px"], ["32","32px"], ["22.5px","22.5px"],
        ["0px",undefined], ["-2",undefined], ["24px;color:red",undefined], ["",undefined]]) {
        let size;
        const el = { createDiv({cls, text}) {
            assert.equal(cls, "mantra-svara-block");
            assert.equal(text, body);
            return { style: { getPropertyValue() { return ""; }, setProperty(name, value) {
                assert.equal(name, "--mantra-svara-size");
                size = value;
            } } };
        } };
        const text = "~~~mantra-svara size=16px\nfirst\n~~~\n~~~mantra-svara size=" + option + "\n" + body + "\n~~~";
        plugin["mantra-svara"](body, el, { getSectionInfo: () => ({ text, lineStart: 3 }) });
        assert.equal(size, expected);
    }
    plugin.mantra(body, {createDiv: () => ({})}, {getSectionInfo: () => null});
});

test("settings persist across reloads and both menu entries use the current default", async () => {
    assert.equal(plugin.tab.plugin, plugin);
    assert.equal(plugin.settings.defaultFontSize, 24);
    const editor = new Editor("o⁴");
    const root = menu();
    plugin.menu(root, editor);
    await plugin.setDefaultFontSize(32);
    assert.equal(saved.defaultFontSize, 32);
    assert.equal(props.get("--mantra-svara-default-size"), "32px");
    root.items[0].click();
    assert.equal(editor.text, "~~~mantra-svara size=32px\no⁴\n~~~\n");
    plugin.settings.defaultFontSize = 16;
    await plugin.loadSettings();
    assert.equal(plugin.settings.defaultFontSize, 32);
    editor.select(editor.text.length);
    root.items[1].click();
    assert.ok(editor.text.endsWith("~~~mantra-svara size=32px\n\n~~~"));
    await plugin.setDefaultFontSize(24);
});

test("invalid sizes do not replace valid settings and invalid saved data falls back to 24px", async () => {
    await plugin.setDefaultFontSize(28.5);
    for (const size of [0, -10, NaN, Infinity, "18px", null]) {
        await plugin.setDefaultFontSize(size);
        assert.equal(plugin.settings.defaultFontSize, 28.5);
    }
    saved = { defaultFontSize: "unsafe", unrelated: 1 };
    await plugin.onExternalSettingsChange();
    assert.equal(plugin.settings.defaultFontSize, 24);
    assert.equal(plugin.settings.unrelated, 1);
    plugin.cleanup();
    assert.equal(props.has("--mantra-svara-default-size"), false);
});
