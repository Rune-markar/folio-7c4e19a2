import test from "node:test";
import assert from "node:assert/strict";
import { rankLots } from "../scripts/banknote-lots.mjs";

const now = Date.parse("2026-12-20T09:00:00+09:00");
const note = denomination => ({ country: "トルコ", currency: "トルコリラ", denomination });
const collection = { schemaVersion: 6, items: [
  { ...note("1,000"), type: "banknote", country: "トルコ共和国", year: "1983-01-01", id: "one", collectionQty: 1 },
  { ...note("0.50"), type: "banknote", country: "トルコ共和国", year: "1984", id: "two", duplicateQty: 1 },
  { ...note("2"), type: "banknote", id: "three", collectionQty: 0 },
  { type: "banknote", id: "jp", country: "日本", denomination: "100", japanIssueId: "b-100", collectionQty: 1 }
] };
const lot = (id, notes, options = {}) => ({
  url: "https://example.org/" + id, checkedAt: new Date(now).toISOString(), status: "available",
  price: 500, shipping: 0, fee: 0, pieces: notes.length, notes, ...options
});
const review = (...lots) => rankLots(collection, lots, now);

test("本蔵のみ・重複のみも既所蔵、同額面の判別不能分と内訳不明分は加算しない", () => {
  const result = review(lot("a", [
    { ...note("１０００"), year: 1983 }, { ...note("0.5"), year: 1984 },
    note(1000), note(2), { ...note("２.００"), qty: 3 }, note(3)
  ], { pieces: 9, price: 610, shipping: 200, fee: 90 }));
  const [a] = result.recommendations;
  assert.equal(result.records, 3);
  assert.deepEqual([a.types, a.owned, a.unknown, a.repeat], [2, 2, 2, 3]);
  assert.deepEqual([a.total, a.perType, a.perPiece], [900, 450, 100]);
});

test("日本は券種IDで照合、存在しないIDは加算せず、同じ券種の年銘違いを重ねない", () => {
  const notes = ["b-100", "a-100", "a-100", "a-5", "fake"].map(japanIssueId => ({ japanIssueId }));
  const [a] = review(lot("j", notes)).recommendations;
  assert.deepEqual([a.types, a.owned, a.unknown, a.repeat], [2, 1, 1, 1]);
});

test("送料・手数料込み追加単価、同単価なら種類数、併買時の重複も再計算", () => {
  const result = review(lot("b", [note(2), note(3)]),
    lot("c", [note(2), note(9)], { price: 400, shipping: 200 }),
    lot("a", [2, 3, 4, 5].map(note), { price: 1000 }));
  assert.deepEqual(result.recommendations.map(r => r.url.at(-1)), ["a", "b", "c"]);
  assert.equal(result.recommendations[1].additionalTypesAfterFirst, 0);
  assert.equal(result.recommendations[1].perAdditionalType, null);
  assert.equal(result.recommendations[2].perAdditionalType, 600);
});

test("単品、同一券の束、売切、古い価格、送料不明、不明券、重複URLを除外", () => {
  const two = [note(2), note(3)];
  const result = review(lot("a", two), lot("a?utm_source=feed#share", two),
    lot("b", [note(2)]), lot("c", [{ ...note(2), qty: 100 }], { pieces: 100 }),
    lot("d", two, { status: "sold" }), lot("e", two, { checkedAt: "2026-12-16" }),
    lot("f", two, { shipping: null }), lot("g", [note(2), {}]),
    lot("h", two, { fee: -2 }), lot("i", two, { url: "javascript:alert(1)" }),
    lot("j", two, { pieces: 1 }), lot("k", two, { status: "auction" }));
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.skipped.length, 11);
});

test("最新の台帳に追加された券を毎回除外し、台帳異常では処理を止める", () => {
  const updated = structuredClone(collection);
  updated.items[2].collectionQty = 1;
  assert.equal(rankLots(updated, [lot("a", [note(2), note(3)])], now).recommendations.length, 0);
  for (const data of [{}, { schemaVersion: 6, items: [] },
    { schemaVersion: 6, items: [{ id: "bad", collectionQty: -1 }] }]) {
    assert.throws(() => rankLots(data, [], now));
  }
});
