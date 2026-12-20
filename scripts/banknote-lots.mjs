import { readFile } from "node:fs/promises";
import { stdin } from "node:process";
import { text } from "node:stream/consumers";
import { pathToFileURL } from "node:url";
import { japanBanknotes } from "../japan-banknotes.mjs";

const catalogue = new Map(japanBanknotes.map(issue => [issue.id, issue.title]));
const publicURL = "https://rune-markar.github.io/folio-7c4e19a2/data/collection.json";
const count = n => Number.isSafeInteger(n) && n >= 0;
const clean = value => typeof value === "string" ? value.normalize("NFKC").replace(/\s/g, "") : "";
const aliases = new Map(Object.entries({
  米国: "アメリカ", アメリカ合衆国: "アメリカ", 英国: "イギリス", ソ連: "ソビエト連邦",
  トルコ: "トルコ共和国", ロシア: "ロシア連邦", フランス: "フランス共和国",
  中国: "中華人民共和国", ボスニア: "ボスニア・ヘルツェゴビナ", 北朝鮮: "朝鮮民主主義人民共和国"
}));

// Use the base unit of the currency. Equal faces within an issuer are one
// conservative group. Spelling variants of the currency are not new issues.
function face(note) {
  const raw = clean(note.country);
  const country = aliases.get(raw) ?? raw;
  const rawValue = clean(String(note.denomination));
  if (rawValue.includes(",") && !/^\d{1,3}(,\d{3})+(?:\.\d+)?[万億兆]?$/.test(rawValue)) return null;
  const value = rawValue.replace(/,/g, "");
  const parts = /^(\d+(?:\.\d+)?)(万|億|兆)?$/.exec(value);
  if (!parts || !country || /不明|未確認|^[-?]$/.test(country)) return null;
  const amount = Number(parts[1]) * ({ 万: 1e4, 億: 1e8, 兆: 1e12 }[parts[2]] ?? 1);
  return amount > 0 && amount <= Number.MAX_SAFE_INTEGER ? [country, amount] : null;
}

function inventory(collection) {
  if (collection?.schemaVersion !== 6 || !Array.isArray(collection.items) || !collection.items.length)
    throw new Error("公開台帳を確認できません");
  const ids = new Set(), japanese = new Set(), faces = new Map();
  let records = 0, pieces = 0, unidentifiedJapan = false;
  for (const item of collection.items) {
    const { id, collectionQty = 0, duplicateQty = 0, japanIssueId } = item;
    if (!id || ids.has(id) || !count(collectionQty) || !count(duplicateQty)
        || (item.collectionQty === undefined && item.duplicateQty === undefined))
      throw new Error("台帳のIDまたは保有数が不正です");
    ids.add(id);
    const quantity = collectionQty + duplicateQty;
    if (!item.type) throw new Error("台帳の資料種別が不明です");
    if (!quantity || item.type !== "banknote") continue;
    records++;
    pieces += quantity;
    const key = face(item);
    if (!key) throw new Error("台帳の国または額面が不明です");
    if (catalogue.has(japanIssueId)) japanese.add(japanIssueId);
    else if (["日本", "大日本帝国"].includes(key[0])) unidentifiedJapan = true;
    const group = faces.get(key.join("/")) ?? [];
    group.push(item);
    faces.set(key.join("/"), group);
  }
  if (!records) throw new Error("保有データが空です");
  return { records, pieces, japanese, unidentifiedJapan, faces };
}

function classify(note, held) {
  if (note.japanIssueId) {
    if (!catalogue.has(note.japanIssueId)) return ["unknown"];
    if (held.japanese.has(note.japanIssueId)) return ["owned"];
    return held.unidentifiedJapan ? ["unknown"] : ["new", "日本/" + note.japanIssueId, catalogue.get(note.japanIssueId)];
  }
  const parts = face(note);
  if (!parts || !clean(note.currency) || /未確認|不明/.test(note.currency)
      || ["日本", "大日本帝国"].includes(parts[0])) return ["unknown"];
  const key = parts.join("/");
  const matches = held.faces.get(key) ?? [];
  // Missing years, date ranges and different spellings are never proof of novelty.
  if (matches.length) {
    const year = String(note.year ?? "");
    if (/^\d{4}$/.test(year) && matches.some(i => clean(i.currency) === clean(note.currency)
        && /^\d{4}(?:-\d{2}){0,2}$/.test(i.year) && String(i.year).slice(0, 4) === year)) return ["owned"];
    return ["unknown"];
  }
  return ["new", key, parts.join(" ") + clean(note.currency)];
}

function screen(lot, held, now) {
  if (lot.status !== "available") return "販売中の固定価格を確認できない";
  const checked = typeof lot.checkedAt === "string" ? Date.parse(lot.checkedAt) : NaN;
  if (!Number.isFinite(checked) || checked > now || now - checked > 86400000) return "出品の再確認が必要";
  if (![lot.price, lot.shipping, lot.fee].every(count) || !lot.price) return "総額未確定";
  const total = lot.price + lot.shipping + lot.fee;
  if (!count(total) || !count(lot.pieces) || lot.pieces < 2 || !Array.isArray(lot.notes)) return "金額または枚数が不正・単品";
  const additions = new Map();
  let owned = 0, repeat = 0, unlisted = lot.pieces;
  for (const note of lot.notes) {
    const qty = note?.qty === undefined ? 1 : note.qty;
    if (!note || !count(qty) || qty < 1) return "内訳が不正";
    unlisted -= qty;
    const [result, key, label] = classify(note, held);
    if (result === "owned") owned += qty;
    if (result === "new") {
      repeat += additions.has(key) ? qty : qty - 1;
      additions.set(key, label);
    }
  }
  if (unlisted < 0) return "内訳が総枚数を超過";
  const types = additions.size;
  if (types < 2) return "追加候補が2種類未満";
  return { url: lot.url, pieces: lot.pieces, total, types, owned, repeat,
    unknown: lot.pieces - types - owned - repeat, additions,
    perType: total / types, perPiece: total / lot.pieces };
}

function listingId(address) {
  if (typeof address !== "string" || !URL.canParse(address)) return;
  const url = new URL(address);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname === "/") return;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|ref|source|share_source|share_medium|share_location|srsltid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
}

export function rankLots(collection, lots, now = Date.now()) {
  const held = inventory(collection);
  const ranked = [], skipped = [], seen = new Set();
  for (const lot of lots) {
    const id = listingId(lot?.url);
    const result = !id ? "商品URL不正" : seen.has(id) ? "同一出品" : screen(lot, held, now);
    if (typeof result === "string") skipped.push({ url: lot?.url, reason: result });
    else {
      ranked.push(result);
      seen.add(id);
    }
  }
  ranked.sort((a, b) => a.perType - b.perType || b.types - a.types || a.total - b.total || b.pieces - a.pieces);
  const first = ranked[0]?.additions;
  const recommendations = ranked.map(({ additions, ...lot }, index) => {
    const extra = [...additions.keys()].filter(key => !first.has(key)).length;
    return { ...lot, candidates: [...additions.values()], ...(index ? {
      additionalTypesAfterFirst: extra, perAdditionalType: extra ? lot.total / extra : null
    } : {}) };
  });
  return { updatedAt: collection.updatedAt, records: held.records, pieces: held.pieces, recommendations, skipped };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const response = await fetch(publicURL, { signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (!response.ok) throw new Error("公開台帳の取得失敗 " + response.status);
  const collection = await response.json();
  const input = process.argv[2] ? await readFile(process.argv[2], "utf8") : await text(stdin);
  console.log(JSON.stringify(rankLots(collection, JSON.parse(input)), null, 2));
}
