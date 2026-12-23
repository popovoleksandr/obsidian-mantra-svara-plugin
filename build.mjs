import { readFileSync, writeFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const source = readFileSync("src/plugin.js", "utf8");
writeFileSync("main.js", source.replace("__VERSION__", version));
