import test from "node:test";
import assert from "node:assert/strict";
import { collectionForLedger, publication } from "../public-collection.mjs";

test("公開内容が一致するときだけ実績を再利用し、同日時の訂正も反映する", () => {
  const data = { updatedAt: "2026-01-01", items: [{ id: "a", collectionQty: 1 }] };
  const snapshot = publication(data);
  assert.deepEqual(JSON.parse(snapshot.json), data);
  assert.equal(publication(JSON.parse(snapshot.json), snapshot), snapshot);
  const corrected = structuredClone(data);
  corrected.items[0].collectionQty = 2;
  assert.notEqual(publication(corrected, snapshot), snapshot);
  assert.notEqual(publication({ ...data, achievementExhibits: [] }, snapshot), snapshot);
  assert.throws(() => publication({}, snapshot), /items missing/);
});

test("枚数、重複のある券種、下書き照合用IDを公開順に保持し、入力を変更しない", () => {
  const data = { schemaVersion: 6, updatedAt: "2026-01-01", items: [
    { id: "a", collectionQty: "2", duplicateQty: "1", images: { front: "a.jpg" } },
    { id: "b", collectionQty: 1 },
    { id: "c", duplicateQty: 3 },
    { id: "d" }
  ] };
  const before = structuredClone(data);
  const view = collectionForLedger(data);
  assert.deepEqual(data, before);
  assert.deepEqual([...view.ids], ["a", "b", "c", "d"]);
  assert.equal(view.totalPieces, 7);
  assert.equal(view.duplicatePieces, 4);
  assert.deepEqual(view.duplicateItems, [view.items[0], view.items[2]]);
  assert.equal(view.items[0].imageFront, "a.jpg");
  assert.equal(view.items[1].status, "Collection");
  assert.equal(view.items[2].status, "Sale Candidate");
  assert.equal(collectionForLedger({ items: [] }).totalPieces, 0);
});
