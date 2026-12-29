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

test("全展示候補が資料IDから正しい地図期を選び、同じURLで復元できる", () => {
  const {items} = JSON.parse(read("data/collection.json"));
  const context = archive(JSON.parse(read("data/museum.json")).imageRecords);
  const {appState, atlasEntryByNote} = vm.runInContext("({appState, atlasEntryByNote})", context);
  appState.database = {items};
  for (const note of context.archivePlates(items)) {
    const entry = atlasEntryByNote.get(note.id);
    assert.ok(entry, note.id);
    context.setAtlasEntry(entry);
    assert.equal(context.selectedAtlasEntry(), entry);
    assert.ok(context.atlasCollectionItems(entry).includes(note));
    assert.ok(appState.atlasRegion);
  }
  assert.equal(atlasEntryByNote.get("sheet-fr-5-1943").currencyKey, "france-franc-1943");
  assert.equal(atlasEntryByNote.get("ve-2-2018").currencyKey, "venezuela-sovereign-bolivar");
  assert.equal(atlasEntryByNote.get("ve-20-2014").currencyKey, "venezuela-strong-bolivar");
  assert.equal(atlasEntryByNote.get("unknown"), undefined);
});

test("展示は初期表示で開き、地図上の国選択で閉じ、再表示しても同じ券面を維持する", () => {
  const context = archive(JSON.parse(read("data/museum.json")).imageRecords);
  vm.runInContext("appState", context).database = JSON.parse(read("data/collection.json"));
  const label = {};
  const toggle = {
    hidden: true,
    querySelector: () => label,
    setAttribute(name, value) { this[name] = value; }
  };
  const panel = {hidden: true, querySelectorAll: () => []};
  const elements = {
    "#plateToggle": toggle, "#archivePlates": panel, "#plateNote": {}, "#plateCaption": {},
    "#plateArt": {addEventListener() {}}, "#plateDetails": {dataset: {}},
    "#platePrevious": {}, "#plateNext": {}, "#plateShuffle": {}
  };
  context.document = {querySelector: key => elements[key]};
  context.persistAtlasSelection = () => {};
  context.renderDashboard = () => {};
  context.initArchivePlates({selectPlateIndex, anotherPlateIndex});
  const displayed = () => elements["#plateDetails"].dataset.museumNote;
  const initial = displayed();
  assert.ok(initial);
  assert.equal(panel.hidden, false);
  assert.equal(toggle["aria-expanded"], "true");
  context.selectMapCountry("unknown");
  assert.equal(panel.hidden, false);
  context.selectMapCountry("Ukraine");
  assert.equal(context.selectedAtlasEntry().era, "1992");
  assert.equal(panel.hidden, true);
  assert.equal(toggle["aria-expanded"], "false");
  context.selectMapCountry("Japan");
  assert.equal(context.selectedAtlasEntry().era, "2024");
  assert.equal(panel.hidden, true);
  toggle.onclick();
  assert.equal(panel.hidden, false);
  assert.equal(displayed(), initial);
  elements["#plateShuffle"].onclick();
  assert.notEqual(displayed(), initial);
  toggle.onclick();
  assert.equal(panel.hidden, true);
});
