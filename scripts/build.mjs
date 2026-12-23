import { copyFileSync } from "node:fs";

// Obsidian supplies the runtime modules. The source is already plain CommonJS.
copyFileSync("src/main.js", "main.js");
