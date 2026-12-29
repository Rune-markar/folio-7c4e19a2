import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { anotherPlateIndex, selectPlateIndex } from "../banknote-plates.mjs";
import { selectPlateIndex as ledgerSelection } from "../ledger/dashboard.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
function archive(imageRecords) {
  const context = vm.createContext({ pageSize: 24, window: {matchMedia: () => ({})} });
  for (const file of ["museum.js", "museum-gallery.js", "app.js"]) {
    vm.runInContext(read(file).replace(/\ninit\(\);\s*$/, ""), context);
  }
  vm.runInContext("museum", context).data = {imageRecords};
  return context;
}

test("所蔵中の紙幣に限定し、公開許可とファイルが一致する面があれば一券種一候補にする", () => {
  const front = {file: "a.jpg", display: true};
  const back = {file: "b.jpg", display: true};
  const {archivePlates} = archive({
    both: {front, back}, reverse: {back}, missing: {}, sold: {front}, coin: {front},
    blocked: {front: {...front, display: false}}, different: {front: {...front, file: "old.jpg"}}
  });
  const notes = ["both","reverse","missing","sold","coin","blocked","different"].map(id => ({
    id, images: {front: front.file, back: back.file}, type: id === "coin" ? "coin" : "banknote",
    collectionQty: ["sold","reverse"].includes(id) ? 0 : 1, duplicateQty: id === "reverse" ? 2 : 0
  }));
  assert.deepEqual(Array.from(archivePlates(notes), note => note.id), ["both","reverse"]);
  assert.equal(archivePlates([]).length, 0);
});

test("台帳と同じ抽選で全候補を表示でき、手動の再抽選では現在の券を除く", () => {
  assert.equal(selectPlateIndex, ledgerSelection);
  const {archivePlates} = archive(JSON.parse(read("data/museum.json")).imageRecords);
  const notes = archivePlates(JSON.parse(read("data/collection.json")).items);
  const size = notes.length;
  assert.ok(size > 1);
  for (let index = 0; index < size; index++) {
    assert.equal(selectPlateIndex(notes, undefined, () => (index + 0.5) / size), index);
    const draws = new Set(Array.from({length: size - 1}, (_, n) =>
      anotherPlateIndex(size, index, () => (n + 0.5) / (size - 1))));
    assert.equal(draws.size, size - 1);
    assert.equal(draws.has(index), false);
  }
  assert.equal(anotherPlateIndex(1, 0, assert.fail), 0);
  assert.equal(anotherPlateIndex(0, 0, assert.fail), 0);
});
