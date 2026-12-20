import assert from "node:assert/strict";
import test from "node:test";
import { importBackup } from "../import-backup.mjs";

const market = { observations: [{id:"example"}], costs:{}, decisions:{} };
const backup = JSON.stringify({schemaVersion:2, privateLedger:[{id:"example"}], privateMarket:market});
function storage() {
  const map = new Map();
  return { map, getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) };
}
test("移行は同じ記録を重複させず、別のデータや形式の違うファイルで上書きしない", () => {
  const db = storage();
  assert.equal(importBackup(db, backup), "saved");
  assert.equal(importBackup(db, backup), "same");
  const before = [...db.map];
  assert.equal(importBackup(db, backup.replace("example", "another")), "conflict");
  assert.throws(() => importBackup(db, "{}"));
  assert.deepEqual([...db.map], before);
});
test("相場データだけが新台帳にある場合も下書きの書き込み前に停止する", () => {
  const db = storage();
  db.setItem("banknote-circulation-market-v1", JSON.stringify({...market, decisions:{a:"accepted"}}));
  assert.equal(importBackup(db, backup), "conflict");
  assert.equal(db.map.size, 1);
});
test("容量不足なら先に保存した下書きを元に戻す", () => {
  const db = storage();
  db.setItem("banknote-circulation-ledger-v1", "[]");
  const before = [...db.map];
  const write = db.setItem;
  db.setItem = (key, value) => {
    if (key === "banknote-circulation-market-v1") throw Error("quota");
    write(key, value);
  };
  assert.throws(() => importBackup(db, backup), /quota/);
  assert.deepEqual([...db.map], before);
});
