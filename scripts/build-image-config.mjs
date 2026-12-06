import fs from "node:fs";
const root = new URL("../", import.meta.url);
const config = new URL("_config.yml", root);
const marker = "# Generated from data/museum.json by scripts/build-image-config.mjs";
const museum = JSON.parse(fs.readFileSync(new URL("data/museum.json", root)));
const files = Object.values(museum.imageRecords).flatMap(Object.values)
  .filter(record => record.display || record.print).map(record => record.file.slice("media/".length)).sort();
const base = fs.readFileSync(config, "utf8").split(marker)[0].trimEnd();
fs.writeFileSync(config, base + "\n\n" + marker + "\nexclude:\n  - 'media/*'\ninclude:\n  - SOURCE.md\n" +
  files.map(file => "  - " + file + "\n").join(""));
