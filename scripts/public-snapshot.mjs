import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Input is an editorially reviewed public record, never the NAS database.
const itemFields = [
  "id", "type", "country", "region", "currency", "denomination", "year", "series",
  "issueEndDate", "title", "story", "motifs", "collectionQty", "duplicateQty",
  "condition", "catalogNumber", "stateStatus", "rarityScore", "issueType", "japanIssueId", "referenceId", "cataloguingStatus"
];

function pick(record, fields) {
  return Object.fromEntries(Object.entries(record).filter(([key]) => fields.includes(key)));
}

function scalarFields(record, fields) {
  const projected = pick(record, fields);
  for (const [key, value] of Object.entries(projected)) {
    if (value !== null && !["boolean", "number", "string"].includes(typeof value)) {
      throw new Error(`公開項目の型が不正です (${key})`);
    }
  }
  return projected;
}

function publicImages(images) {
  const projected = scalarFields(images || {}, ["front", "back"]);
  for (const value of Object.values(projected)) {
    if (value && (typeof value !== "string" || !/^media\/[a-z0-9_./-]+$/i.test(value) || value.split("/").some((part) => part === ".."))) {
      throw new Error("公開画像は審査済みの media/ 内の相対パスを指定してください");
    }
  }
  return projected;
}

function publicItem(record) {
  const scalar = scalarFields(record, itemFields);
  const extras = {
    rarityFactors: scalarFields(record.rarityFactors || {}, ["state", "age", "condition", "marketEvidence", "issueVolume"]),
    images: publicImages(record.images),
    tags: Array.isArray(record.tags) && record.tags.every((tag) => typeof tag === "string") ? record.tags : []
  };
  return Object.fromEntries(Object.keys(record).flatMap((key) => {
    if (Object.hasOwn(scalar, key)) return [[key, scalar[key]]];
    if (Object.hasOwn(extras, key)) return [[key, extras[key]]];
    return [];
  }));
}

function publicExhibits(exhibits, items) {
  const ids = new Set(items.map(item => item.id));
  const themes = new Set();
  return exhibits.map(exhibit => {
    if (!/^[a-z0-9-]+$/.test(exhibit.id) || themes.has(exhibit.id) ||
        !exhibit.title || typeof exhibit.title !== "string" || typeof exhibit.description !== "string" ||
        !Array.isArray(exhibit.noteIds) || !exhibit.noteIds.length ||
        new Set(exhibit.noteIds).size !== exhibit.noteIds.length || !exhibit.noteIds.every(id => ids.has(id))) {
      throw Error("実績展示のID・資料を確認してください");
    }
    themes.add(exhibit.id);
    return { ...scalarFields(exhibit, ["id", "title", "description"]), noteIds: exhibit.noteIds };
  });
}

export function projectPublicSnapshot(input) {
  if (input.runtime?.mediaDirectory !== "GitHub Pages（閲覧専用）" ||
      !Array.isArray(input.lots) || input.lots.length || !Array.isArray(input.trades) || input.trades.length) {
    throw new Error("公開向けに編集したスナップショットを指定してください");
  }
  return {
    ...scalarFields(input, ["schemaVersion", "updatedAt"]),
    settings: scalarFields(input.settings, ["archiveName"]),
    sourceSnapshot: scalarFields(input.sourceSnapshot, [
      "importedAt", "countryCount", "detailedNotionCount", "sheetCount", "photoRegistrationCount", "note"
    ]),
    collectionIndex: input.collectionIndex.map((record) => scalarFields(record, ["country", "region"])),
    items: input.items.map(publicItem),
    ...(input.achievementExhibits ? { achievementExhibits: publicExhibits(input.achievementExhibits, input.items) } : {}),
    lots: [],
    trades: [],
    runtime: { mediaDirectory: "GitHub Pages（閲覧専用）" }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = JSON.parse(readFileSync(process.argv[2] || "data/collection.json", "utf8"));
  process.stdout.write(JSON.stringify(projectPublicSnapshot(input), null, 2) + "\n");
}
