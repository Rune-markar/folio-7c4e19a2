import { test } from "node:test";
import assert from "node:assert/strict";
import { distribution, periodOf, regionOf, selectPlateIndex } from "../dashboard.mjs";
import { collectionForLedger } from "../public-collection.mjs";

test("date precision and ranges use the first recorded decade", () => {
  for (const [year, decade] of [["1920年代", 1920], ["1991-04", 1990], ["1953-12-01", 1950],
    ["1906–1914", 1900], ["1914（1919再検印）", 1910], [2024, 2020], ["未確認", null], ["", null]]) {
    assert.equal(periodOf({year}), decade);
  }
});

test("period and region totals count duplicates only in piece mode, retaining unknowns and empty decades", () => {
  const {items} = collectionForLedger({items: [
    {id:"a", region:"東アジア", year:"1906–1914", collectionQty:2, duplicateQty:1},
    {id:"b", region:"中央アジア", year:"1922", collectionQty:1},
    {id:"c", region:"バルカン半島", year:"1928", collectionQty:1},
    {id:"d", collectionQty:1}
  ]});
  assert.deepEqual(distribution(items, "types"), {
    total:4, series:[[1900,1],[1910,0],[1920,2],[null,1]],
    regions:[["アジア",2],["ヨーロッパ",1],["その他",1]]
  });
  const pieces = distribution(items, "pieces");
  assert.equal(pieces.total, 6);
  assert.deepEqual(pieces.regions, [["アジア",4],["ヨーロッパ",1],["その他",1]]);
  assert.deepEqual(pieces.series, [[1900,3],[1910,0],[1920,2],[null,1]]);
  for (const [period, expected] of pieces.series) {
    assert.equal(items.filter(n => periodOf(n) === period).reduce((sum, n) => sum + n.quantity, 0), expected);
  }
  assert.equal(regionOf({region:"ロシア構成国"}), "その他");
});

test("empty or entirely undated collection has no invented time range", () => {
  assert.deepEqual(distribution([], "types"), {total:0, series:[], regions:[]});
  assert.deepEqual(distribution([{}], "types").series, [[null,1]]);
});

test("every illustrated note can open the gallery and sync preserves the selection", () => {
  const notes = [{id:"a"}, {id:"b"}, {id:"c"}];
  for (const [draw, expected] of [[0, 0], [0.5, 1], [0.999999, 2]]) {
    assert.equal(selectPlateIndex(notes, undefined, () => draw), expected);
  }
  assert.equal(selectPlateIndex(notes, "missing", () => 0.5), 1);
  assert.equal(selectPlateIndex(notes.toReversed(), "a", assert.fail), 2);
  assert.equal(selectPlateIndex([notes[0]], undefined, assert.fail), 0);
  assert.equal(selectPlateIndex([], undefined, assert.fail), 0);
});
