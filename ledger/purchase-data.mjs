import { listingId } from "./lot-comparison.mjs";
import { japanBanknotes } from "../japan-banknotes.mjs";

export const statuses = new Map([["available","比較中"], ["watch","値下げ待ち"], ["purchased","購入済み"], ["pass","見送り"], ["sold","販売終了"]]);
const issues = new Set(japanBanknotes.map(issue => issue.id));
const positive = n => Number.isSafeInteger(n) && n > 0;

function normalizeLot(lot, now) {
  const url = listingId(lot?.url);
  if (!url) throw Error("https から始まる商品ページのURLを指定してください。");
  if (!statuses.has(lot.status)) throw Error("検討状況を確認してください。");
  const time = Date.parse(lot.checkedAt);
  if (typeof lot.checkedAt !== "string" || !Number.isFinite(time) || time > now) throw Error("出品の確認日時は現在以前にしてください。");
  const {price, shipping, fee, pieces} = lot;
  if (!positive(price) || ![shipping, fee].every(n => Number.isSafeInteger(n) && n >= 0) ||
      !positive(price + shipping + fee)) throw Error("価格・送料・手数料を円単位で入力してください。");
  if (!positive(pieces) || pieces < 2 || !Array.isArray(lot.notes)) throw Error("総枚数と紙幣の内訳を確認してください。");
  let remaining = pieces;
  const notes = lot.notes.map(note => {
    const qty = note?.qty === undefined ? 1 : note.qty;
    if (!positive(qty)) throw Error("紙幣ごとの枚数は1以上の整数にしてください。");
    remaining -= qty;
    if (note?.japanIssueId) {
      if (!issues.has(note.japanIssueId)) throw Error("日本紙幣の券種を選択してください。");
      return {japanIssueId: note.japanIssueId, qty};
    }
    if (typeof note?.country !== "string" || typeof note.currency !== "string" ||
        !["number","string"].includes(typeof note.denomination)) throw Error("外国紙幣の内訳を確認してください。");
    const country = note.country.trim(), currency = note.currency.trim();
    const denomination = String(note?.denomination ?? "").trim(), year = String(note?.year ?? "").trim();
    if (!country || !currency || !denomination) throw Error("外国紙幣の国・通貨・額面を入力してください。");
    return {country, currency, denomination, year, qty};
  });
  if (remaining < 0) throw Error("紙幣の内訳が総枚数を超えています。");
  return { title: String(lot.title ?? "").trim().slice(0,140), url, status: lot.status,
    checkedAt: new Date(time).toISOString(), price, shipping, fee, pieces, notes };
}

// Validate the entire batch before replacing any browser data.
export function validateLots(input, now = Date.now(), keepSource = false) {
  if (!Array.isArray(input)) throw Error("購入候補のJSON配列を指定してください。");
  const urls = new Set();
  return input.map((lot, index) => {
    try {
      const row = normalizeLot(lot, now);
      if (urls.has(row.url)) throw Error("同じ商品URLが登録済みです。既存の候補を編集してください。");
      urls.add(row.url);
      if (keepSource && lot.source === "survey" && row.status === "available") row.source = "survey";
      return row;
    } catch (error) {
      throw Error(`${index + 1}件目　${error.message}`);
    }
  });
}
