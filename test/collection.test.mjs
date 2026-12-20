import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

// Run the archive's classic script without starting the browser UI.
const script = await readFile(new URL("../app.js", import.meta.url), "utf8");
function collection(items) {
  const api = vm.runInNewContext(script.replace(/\ninit\(\);\s*$/, `
    ({ appState, filteredItems, atlasCollectionScopes, atlasCollectionItems, atlasRegion, museumItem, itemsInCollectionOrder })
  `), { pageSize: 24, window: { matchMedia: () => ({}) } });
  api.appState.database = { items };
  return api;
}

test("検索は完全一致、資料情報、解説の順を保ち、全角と複数語にも対応する", () => {
  const { appState, filteredItems } = collection([
    { id: "story", country: "日本", story: "ABC" },
    { id: "tag", country: "日本", tags: ["abc"] },
    { id: "title", country: "日本", title: "ＡＢＣ" }
  ]);
  const ids = () => Array.from(filteredItems(), item => item.id);
  appState.search = "ABC";
  assert.deepEqual(ids(), ["title", "tag", "story"]);
  appState.search = "日本　ａｂｃ";
  assert.deepEqual(ids(), ["tag", "title", "story"]);
  appState.search = "";
  assert.deepEqual(ids(), ["story", "tag", "title"]);
});

test("通貨期と発行年代を適用してから、上位の選択に応じて各候補を絞る", () => {
  const { appState, filteredItems, atlasCollectionScopes } = collection([
    { id: "one", region: "東アジア", country: "日本", currency: "円", year: "1949–1951" },
    { id: "two", region: "東アジア", country: "日本", currency: "銭", year: "1950" },
    { id: "three", region: "東アジア", country: "台湾", currency: "元", year: "1979" },
    { id: "four", region: "中央アジア", country: "A", currency: "X", year: "1960" },
    { id: "five", region: "北ヨーロッパ", country: "B", currency: "Y", year: "1960" },
    { id: "six", region: "アフリカ", year: "1980" },
    { id: "seven", region: "アフリカ", year: "不明" },
    { id: "outside", region: "アフリカ", year: "1951" }
  ]);
  atlasCollectionScopes.set("test", ["one", "two", "three", "four", "five", "six", "seven"]);
  appState.collectionAtlasEntry = { currencyKey: "test" };
  appState.filters = { period: "1950-1979", macroRegion: "アジア", region: "東アジア", country: "日本", currency: "円" };
  const labels = { macroRegion: new Set(), region: new Set(), country: new Set(), currency: new Set() };
  assert.deepEqual(Array.from(filteredItems(labels), item => item.id), ["one"]);
  assert.deepEqual([...labels.macroRegion], ["アジア", "ヨーロッパ"]);
  assert.deepEqual([...labels.region], ["東アジア", "中央アジア"]);
  assert.deepEqual([...labels.country], ["日本", "台湾"]);
  assert.deepEqual([...labels.currency], ["円", "銭"]);
  appState.filters = { period: "unknown" };
  assert.deepEqual(Array.from(filteredItems(), item => item.id), ["seven"]);
});

test("並べ替え後も地図から開く収蔵資料は元の順に戻せる", () => {
  const { appState, filteredItems, atlasCollectionScopes } = collection([
    { id: "new", year: "2024" }, { id: "old", year: "1990" }
  ]);
  atlasCollectionScopes.set("test", ["old", "new"]);
  appState.collectionAtlasEntry = { currencyKey: "test" };
  appState.sort = "year";
  assert.deepEqual(Array.from(filteredItems(), item => item.id), ["old", "new"]);
  appState.sort = "";
  assert.deepEqual(Array.from(filteredItems(), item => item.id), ["new", "old"]);
});

test("地図と関連資料は重複・欠番を除き、台帳の順序を保って更新する", () => {
  const first = { id: "a", country: "A", region: "East" };
  const second = { id: "b", country: "A", region: "West" };
  const { appState, atlasCollectionScopes, atlasCollectionItems, atlasRegion, museumItem, itemsInCollectionOrder } =
    collection([first, second]);
  const scope = { currencyKey: "test", country: "A" };
  const ids = ["b", "missing", "a", "b"];
  atlasCollectionScopes.set("test", ids);
  assert.deepEqual([...itemsInCollectionOrder(ids)], [first, second]);
  assert.deepEqual([...atlasCollectionItems(scope)], [first, second]);
  assert.equal(atlasRegion(scope), "East");
  assert.equal(museumItem("a"), first);
  appState.database = { items: [second], collectionIndex: [{country: "A", region: "North"}] };
  assert.deepEqual([...atlasCollectionItems(scope)], [second]);
  assert.equal(atlasRegion(scope), "North");
  assert.equal(museumItem("a"), undefined);
  appState.database.items = [first];
  assert.deepEqual([...atlasCollectionItems(scope)], [first]);
});
