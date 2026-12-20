import { isDeepStrictEqual } from "node:util";
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { japanBanknotes, summarizeJapanBanknotes } from "../japan-banknotes.mjs";
import { projectPublicSnapshot } from "./public-snapshot.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const data = JSON.parse(read("data/collection.json"));
const app = read("app.js");
const mediaSource = read("media/SOURCE.md");
const flagSprite = read("flags/country-flags.svg");
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

function expressionAfter(marker, nextMarker) {
  const start = app.indexOf(marker);
  check(start >= 0, `${marker} が見つかりません`);
  if (start < 0) return "[]";
  const valueStart = start + marker.length;
  const end = app.indexOf(nextMarker, valueStart);
  check(end >= 0, `${marker} の終端が見つかりません`);
  return app.slice(valueStart, end).trim().replace(/;$/, "");
}

const atlas = vm.runInNewContext(`(${expressionAfter("const historicalAtlas = ", "const atlasCollectionScopes")})`);
const scopes = vm.runInNewContext(`(${expressionAfter("const atlasCollectionScopes = ", "const atlasRegionOverrides")})`);
const imageRightsReviewIds = vm.runInNewContext(`(${expressionAfter("const imageRightsReviewIds = ", "const historicalAtlas")})`);
const timelineEras = vm.runInNewContext(`(${expressionAfter("const atlasTimelineEras = ", "const historicalMapCache")})`);
const flagSymbols = vm.runInNewContext(`(${expressionAfter("const atlasFlagSymbolByCountry = ", "function atlasFlagMarkup")})`);
const itemIds = new Set(data.items.map((item) => item.id));

check(data.schemaVersion === 6, "共有台帳のスキーマが不正です");
check(itemIds.size === data.items.length, "収蔵品IDが重複しています");
const japanIssueIds = new Set(japanBanknotes.map((issue) => issue.id));
check(japanIssueIds.size === japanBanknotes.length, "日本紙幣の券種IDが重複しています");
check(japanBanknotes.filter((issue) => issue.group === "日本銀行券").length === 56, "日本銀行券の券種数が出典と一致しません");
for (const item of data.items.filter((entry) => Object.hasOwn(entry, "japanIssueId"))) {
  check(japanIssueIds.has(item.japanIssueId), `${item.id}: 日本紙幣の券種IDが不明です`);
  check(item.type === "banknote" && ["日本", "大日本帝国"].includes(item.country), `${item.id}: 日本国内の紙幣ではありません`);
}
const sampleHoldings = summarizeJapanBanknotes([
  { id: "zero-stock", japanIssueId: "i-1", collectionQty: 0, duplicateQty: 0 },
  { id: "duplicate", japanIssueId: "i-1", duplicateQty: 1 },
  { id: "main-copy", japanIssueId: "i-1", collectionQty: 1 },
  { id: "same-face-value", denomination: 1, collectionQty: 1 }
]);
check(isDeepStrictEqual(sampleHoldings.find((issue) => issue.id === "i-1").ownedItemIds, ["duplicate", "main-copy"]),
  "日本紙幣の照合で本蔵・ダブり・在庫ゼロを区別できていません");
check(sampleHoldings.find((issue) => issue.id === "a-1").ownedItemIds.length === 0,
  "日本紙幣の照合で同額面の異なる券種を区別できていません");

check(data.collectionIndex.length === data.sourceSnapshot.countryCount, "collectionIndex件数とsourceSnapshot.countryCountが一致しません");

// New ledger accessions can await editorial text and historical map attribution.
function isPendingItem(item) {
  return /^folio-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(item.id) && item.cataloguingStatus === "pending";
}
for (const item of data.items) {
  if (item.cataloguingStatus) check(isPendingItem(item), item.id + ": 整理待ち資料の識別子が不正です");
  if (isPendingItem(item)) check(item.type === "banknote" && item.title && item.country && item.currency && item.denomination &&
    Number.isSafeInteger(item.collectionQty) && item.collectionQty >= 0 && Number.isSafeInteger(item.duplicateQty) && item.duplicateQty >= 0,
    item.id + ": 登録資料の所蔵情報が不足しています");
  if (item.referenceId) check(item.referenceId === "euro-first-five", item.id + ": 不明な参照券種です");
}
const canonicalRegions = new Map(data.collectionIndex.map((entry) => [entry.country, entry.region]));
const centralAsiaCountries = ["アフガニスタン", "カザフスタン", "キルギス", "タジキスタン", "トルクメニスタン", "ウズベキスタン"];
for (const country of centralAsiaCountries) check(canonicalRegions.get(country) === "中央アジア", `${country}: collectionIndexの地域が中央アジアではありません`);
for (const item of data.items) {
  if (canonicalRegions.has(item.country)) check(item.region === canonicalRegions.get(item.country), `${item.id}: collectionIndexの地域と不一致です`);
  const story = String(item.story || "");
  const markers = ["肖像・人物：", "発行背景：", "当時の社会情勢：", "特殊な点：", "採用モチーフは"];
  const lineMarked = story.startsWith(markers[0]) && markers.slice(1).every(marker => story.includes("\n" + marker));
  let previous = -1;
  for (const marker of (isPendingItem(item) && !story ? [] : markers)) {
    const index = lineMarked && marker !== markers[0] ? story.indexOf("\n" + marker) : story.indexOf(marker);
    check(index > previous, `${item.id}: storyの必須区分または順序が不正です (${marker})`);
    previous = index;
  }
  for (const side of ["front", "back"]) {
    const relative = item.images?.[side];
    if (relative) check(fs.existsSync(path.join(root, relative)), `${item.id}: ${side}画像が存在しません`);
  }
  if (item.images?.front && item.images?.back) check(item.images.front !== item.images.back, `${item.id}: 表裏画像が同じです`);
  if (item.images?.front || item.images?.back) check(mediaSource.includes(item.id), `${item.id}: media/SOURCE.mdに出典行がありません`);
}

for (const line of mediaSource.split(/\r?\n/)) {
  if (!/(確認できなかった|再確認|来歴未確定)/.test(line)) continue;
  for (const item of data.items) {
    if (line.includes(item.id)) check(imageRightsReviewIds.has(item.id), `${item.id}: 権利未確認画像が再確認集合にありません`);
  }
}
for (const id of imageRightsReviewIds) check(itemIds.has(id), `${id}: 権利再確認集合に存在しないIDがあります`);

const scopeKey = (entry) => entry.currencyKey || `${entry.country}\u0000${entry.era}\u0000${entry.currency}`;
const scopedIds = new Set();
for (const entry of atlas) {
  check(timelineEras.has(entry.era), `${entry.country} ${entry.era}: 年代軸の許可リストにありません`);
  const key = scopeKey(entry);
  check(scopes.has(key), `${entry.country} ${entry.era}: atlasCollectionScopesがありません`);
  for (const id of scopes.get(key) || []) {
    check(itemIds.has(id), `${key}: 存在しない収蔵品ID ${id} を参照しています`);
    check(!scopedIds.has(id), `${id}: 複数の地図期へ重複登録されています`);
    scopedIds.add(id);
  }
  const mapFile = path.join(root, `maps/world_${entry.mapYear}.geojson`);
  check(fs.existsSync(mapFile), `${entry.country} ${entry.era}: 地図ファイルがありません`);
  if (fs.existsSync(mapFile)) {
    const names = new Set(JSON.parse(fs.readFileSync(mapFile, "utf8")).features.map((feature) => feature.properties?.NAME));
    for (const name of entry.featureNames || []) check(names.has(name), `${entry.country} ${entry.era}: CShapes NAME ${name} がありません`);
  }
  if (String(entry.era) !== String(entry.mapYear)) check(Boolean(entry.mapLegend), `${entry.country} ${entry.era}: mapYearとの差の凡例がありません`);
}
for (const item of data.items) check(isPendingItem(item) || scopedIds.has(item.id), `${item.id}: どの歴史地図期にも収蔵スコープ登録されていません`);

for (const entry of atlas) {
  check(entry.flag || flagSymbols.has(entry.country), `${entry.country} ${entry.era}: 国旗表示が不足しています`);
  if (entry.flag) check(fs.existsSync(path.join(root, entry.flag.replace(/^\//, ""))), `${entry.country} ${entry.era}: 国旗ファイルがありません`);
  if (!entry.flag && flagSymbols.has(entry.country)) check(flagSprite.includes(`id="flag-${flagSymbols.get(entry.country)}"`), `${entry.country} ${entry.era}: 長方形国旗シンボルがありません`);
}

const families = new Map();
for (const entry of atlas.filter((entry) => entry.currencyFamily)) {
  const family = families.get(entry.currencyFamily) || [];
  family.push(entry);
  families.set(entry.currencyFamily, family);
}
for (const [family, entries] of families) {
  const keys = new Set(entries.map((entry) => entry.currencyKey));
  check(keys.size === entries.length && !keys.has(undefined), `${family}: currencyKeyが欠落または重複しています`);
  const orders = entries.map((entry) => entry.currencyOrder).sort((a, b) => a - b);
  check(orders.every((order, index) => order === index + 1), `${family}: currencyOrderが1始まりの連番ではありません`);
}

const museum = JSON.parse(read("data/museum.json"));
check(isDeepStrictEqual(data, projectPublicSnapshot(data)), "公開台帳に許可外の項目があります");
check(museum.schemaVersion === 1, "博物館データのバージョンが不正です");
const museumAtlasKeys = new Set(atlas.map((entry) => entry.currencyKey).filter(Boolean));
const museumRegimeIds = new Set(museum.regimes.map(({ id }) => id));
const verifyMuseumFlag = (owner, flag) => {
  check(typeof flag === "string" && /^flags\/[a-z0-9-]+\.svg$/.test(flag) && fs.existsSync(path.join(root, flag)), `${owner}: 国旗のSVGファイルを登録してください`);
};
const validId = (id) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
const verifyLinks = (owner, ids, known) => {
  for (const id of ids) check(known.has(id), `${owner}: 参照先が存在しません (${id})`);
};
const verifySources = (owner, ids) => {
  check(ids.length > 0, `${owner}: 出典の登録が必要です`);
  verifyLinks(owner, ids, new Set(Object.keys(museum.sources)));
};
for (const [id, [title, url]] of Object.entries(museum.sources)) {
  check(validId(id) && title && url.startsWith("https://"), `${id}: 出典の名前またはURLが不正です`);
}
check(museumRegimeIds.size === museum.regimes.length, "政治体制IDが重複しています");
for (const id of Object.keys(museum.countries)) {
  check(validId(id) && museum.regimes.some((regime) => regime.countryId === id), `${id}: 政治体制がありません`);
}
for (const { id, countryId, sourceIds, atlasKeys, noteIds, flag, flagCaption, flagNote } of museum.regimes) {
  check(validId(id) && Object.hasOwn(museum.countries, countryId), `${id}: 国家史への参照が不正です`);
  verifySources(id, sourceIds);
  verifyLinks(id, atlasKeys, museumAtlasKeys);
  verifyLinks(id, noteIds, itemIds);
  if (flag) verifyMuseumFlag(id, flag);
  check(Boolean(flag) !== Boolean(typeof flagNote === "string" && flagNote.trim()), `${id}: 国旗または併記できない理由を登録してください`);
  if (flagCaption !== undefined) check(flag && typeof flagCaption === "string" && flagCaption.trim(), `${id}: 国旗の注記が不正です`);
}
const edgeKeys = new Set();
for (const { fromId, toId, type, sourceIds } of museum.relations) {
  const edge = `${fromId} → ${toId} [${type}]`;
  check(fromId !== toId && type && !edgeKeys.has(edge), `${edge}: 国家間関係が不正です`);
  edgeKeys.add(edge);
  verifyLinks(edge, [fromId, toId], museumRegimeIds);
  verifySources(edge, sourceIds);
}
for (const [id, { atlasKeys }] of Object.entries(museum.currencies)) {
  verifyLinks(id, atlasKeys, museumAtlasKeys);
}
for (const [id, event] of Object.entries(museum.events)) {
  check(validId(id) && Object.hasOwn(museum.countries, event.countryId), `${id}: 出来事のIDまたは国家史が不正です`);
  check(/^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(event.date), `${id}: 年月日の形式が不正です`);
  verifySources(id, event.sourceIds);
  verifyLinks(id, [...event.beforeIds, ...event.afterIds], new Set(Object.keys(museum.currencies)));
  verifyLinks(id, event.regimeIds, museumRegimeIds);
  verifyLinks(id, event.noteIds, itemIds);
  verifyLinks(id, event.referenceIds, new Set(Object.keys(museum.references)));
}
for (const [id, record] of Object.entries(museum.references)) {
  check(!itemIds.has(id), `${id}: 参考資料のIDが収蔵台帳と重複しています`);
  verifySources(id, record.sourceIds);
}
for (const record of museum.contemporaries) {
  check(Number.isInteger(record.year), `${record.name}: 同時代比較年が不正です`);
  verifySources(record.name, record.sourceIds);
  if (record.atlasKey) verifyLinks(record.name, [record.atlasKey], museumAtlasKeys);
  if (record.regimeId) verifyLinks(record.name, [record.regimeId], museumRegimeIds);
  const regime = museum.regimes.find(({ id }) => id === record.regimeId);
  verifyMuseumFlag(`${record.name}（${record.year}年）`, record.flag || regime?.flag);
}
const isMonth = (value) => /^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(value);
const isDate = (value) => {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
for (const record of museum.datedNotes) {
  const { noteId, issueYear, circulationFrom, circulationTo, circulationEvidence } = record;
  verifyLinks(noteId, [noteId], itemIds);
  verifySources(noteId, record.sourceIds);
  check(Number.isInteger(issueYear), `${noteId}: 発行年が不正です`);
  if (record.issueDate != null) check(isDate(record.issueDate) && Number(record.issueDate.slice(0, 4)) === issueYear,
    `${noteId}: 発行年月日が発行年と一致しません`);
  if (record.circulationFromMonth != null || record.circulationToMonth != null) {
    const from = record.circulationFromMonth;
    const to = record.circulationToMonth;
    check(isMonth(from) && isMonth(to) && from <= to &&
      Number(from.slice(0, 4)) === circulationFrom && Number(to.slice(0, 4)) === circulationTo &&
      (!record.issueDate || from >= record.issueDate.slice(0, 7)), `${noteId}: 流通年月が発行日または流通年と一致しません`);
  }
  check(museum.contemporaries.some(({ name }) => name === record.contemporaryName), `${noteId}: 同時代の体制が未登録です`);
  if (circulationFrom != null || circulationTo != null || circulationEvidence) {
    check(Number.isInteger(circulationFrom) && Number.isInteger(circulationTo) &&
      issueYear <= circulationFrom && circulationFrom <= circulationTo && circulationEvidence, `${noteId}: 流通期間または根拠が不正です`);
  }
}

for (const [key, declaration] of Object.entries(museum.coverageScopeStatus)) {
  const scope = scopes.get(key);
  check(scope?.length === 0 && ["noPlan", "outOfScope"].includes(declaration.state), `${key}: 個別の収集区分が不正です`);
  verifySources(key, declaration.sourceIds);
}

for (const [id, exhibit] of Object.entries(museum.exhibits)) {
  check(validId(id) && exhibit.noteIds.length > 0, `${id}: 展示IDまたは代表資料が不正です`);
  verifyLinks(id, exhibit.noteIds, itemIds);
  verifyLinks(id, exhibit.atlasKeys, museumAtlasKeys);
  verifyLinks(id, exhibit.eventIds, new Set(Object.keys(museum.events)));
  check(Object.hasOwn(museum.exhibitGuides, id), `${id}: 常設展示の解説がありません`);
}
for (const [id, guide] of Object.entries(museum.exhibitGuides)) {
  check(Object.hasOwn(museum.exhibits, id) || (id.startsWith("achievement-") && validId(id)),
    `${id}: 展示解説のIDが不正です`);
  check(guide.sections.length > 1 && guide.sections.every(({ heading, text }) => heading.trim() && text.trim()),
    `${id}: 展示解説が不足しています`);
  verifySources(id, guide.sourceIds);
  for (const [noteId, caption] of Object.entries(guide.notes || {})) {
    check(itemIds.has(noteId) && caption.trim(), `${id}: 代表資料の解説が不正です (${noteId})`);
    if (Object.hasOwn(museum.exhibits, id)) {
      check(museum.exhibits[id].noteIds.includes(noteId), `${id}: 展示にない資料の解説です (${noteId})`);
    }
  }
}
for (const [id, record] of Object.entries({ ...museum.people, ...museum.places })) {
  check(validId(id) && record.noteIds.length > 0, `${id}: 事典IDまたは関連紙幣が不正です`);
  verifyLinks(id, record.noteIds, itemIds);
  verifySources(id, record.sourceIds);
}
for (const [id, record] of Object.entries(museum.techniques)) {
  verifyLinks(id, [id], itemIds);
  verifySources(id, record.sourceIds);
  check((record.widthMm == null && record.heightMm == null) ||
    (Number.isFinite(record.widthMm) && record.widthMm > 0 && Number.isFinite(record.heightMm) && record.heightMm > 0),
  `${id}: 寸法は正の幅と高さを組で登録してください`);
}
for (const id of museum.cataloguePrintImages) {
  verifyLinks("公開図録", [id], itemIds);
  check(!imageRightsReviewIds.has(id) &&
    mediaSource.split("\n").some((line) => line.startsWith("| `" + id + "` |") && line.includes("CC0 1.0")),
  `${id}: 公開図録向け CC0 画像の出典がありません`);
}

const imageConfig = read("_config.yml").split("\ninclude:\n")[1] || "";
const configuredImages = imageConfig.split("\n").map(line => line.replace(/^  - /,"")).filter(name => name && name !== "SOURCE.md").sort();
const releasedImages = [];
for (const [id, sides] of Object.entries(museum.imageRecords)) {
  const item = data.items.find(item => item.id === id);
  check(Boolean(item), `${id}: 画像判定に対応する資料がありません`);
  for (const [side, record] of Object.entries(sides)) {
    check(["front", "back"].includes(side) && item?.images?.[side] === record.file,
      `${id}: 現在の券面と公開判定が一致しません`);
    if (record.display || record.print) {
      check(!imageRightsReviewIds.has(id) && /^https?:\/\//.test(record.source), `${id}: 画像の公開根拠を確認してください`);
      if (Object.hasOwn(record, "sha256")) {
        const file = path.join(root, record.file);
        const hash = fs.existsSync(file) && createHash("sha256").update(fs.readFileSync(file)).digest("hex");
        check(record.sha256 === hash, `${id}: ${side} が利用条件を確認した画像と異なります`);
        const sourceRow = mediaSource.split("\n").find(line => line.startsWith("| `" + id + "` |"));
        check(record.credit && sourceRow?.includes(record.source) && sourceRow.includes(record.credit), `${id}: ${side} の帰属または出典台帳が不足しています`);
      }
      releasedImages.push(path.basename(record.file));
    }
    check(!record.print || museum.cataloguePrintImages.includes(id), `${id}: 印刷用の確認が必要です`);
  }
}
for (const [id, ref] of Object.entries(museum.imageReferences)) {
  check(itemIds.has(id), `${id}: 外部図版の参照元がありません`);
  check(!Object.values(museum.imageRecords[id] || {}).some(side => side.display),
    `${id}: 画像掲載後は未掲載時の参照を外してください`);
  check(ref.label?.trim() && ref.note?.trim() && (!ref.kind || ref.kind === "catalogue"),
    `${id}: 外部資料の名称・説明・種別を確認してください`);
  check(URL.canParse(ref.url) && new URL(ref.url).protocol === "https:",
    `${id}: 外部資料にはHTTPSのURLを指定してください`);
}
check(isDeepStrictEqual(configuredImages,releasedImages.sort()), "Pagesに配信する画像と表示・印刷判定が異なります");
for (const item of data.items) {
  for (const [side,file] of Object.entries(item.images || {})) {
    if (file) check(museum.imageRecords[item.id]?.[side]?.file === file, `${item.id}: 券面の公開判定が必要です`);
  }
}
for (const row of museum.contemporaries.filter(record => record.referencePeriod)) {
  verifyLinks(row.name,[row.referencePeriod.id],new Set(Object.keys(museum.references)));
  check(isMonth(row.referencePeriod.month) && Number(row.referencePeriod.month.slice(0,4)) === row.year,
    `${row.name}: 参考資料の確認月が違います`);
}
for (const year of Object.keys(museum.periodGuides)) {
  check(museum.contemporaries.some(row => row.year === Number(year)), `${year}: 実際の比較記録がありません`);
}

if (failures.length) {
  console.error(`AUDIT FAILED (${failures.length})`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exit(1);
}
console.log(`AUDIT OK: ${data.items.length} items, ${atlas.length} atlas entries, ${imageRightsReviewIds.size} image sets under rights review`);
console.log(`MUSEUM AUDIT OK: ${museum.regimes.length} regime nodes, ${museum.relations.length} edges, ${Object.keys(museum.events).length} events`);
