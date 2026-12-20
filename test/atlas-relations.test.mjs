import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const read = name => readFile(new URL("../" + name, import.meta.url), "utf8");
const { appState, historicalAtlas, atlasRelations, atlasPredecessors, atlasCollectionItems,
  atlasEntryFromSelection, latestAtlasEntryForFeatureName } = vm.runInNewContext(
  (await read("app.js")).replace(/\ninit\(\);\s*$/, `({
    appState, historicalAtlas, atlasRelations, atlasPredecessors, atlasCollectionItems,
    atlasEntryFromSelection, latestAtlasEntryForFeatureName
  })`), { pageSize: 24, window: { matchMedia: () => ({}) } });
appState.database = JSON.parse(await read("data/collection.json"));
const byKey = key => atlasEntryFromSelection("", "", key);
const related = item => Array.from(atlasRelations(item)).flatMap(([, entries]) => Array.from(entries));
const ids = item => Array.from(atlasCollectionItems(item), note => note.id);

test("地図と従来の年代・国名URLから、該当する前身国だけに移動できる", () => {
  for (const [feature, era, country, keys] of [
    ["Hungary", "1946", "ハンガリー", ["austria-hungary-krone"]],
    ["Croatia", "1991", "クロアチア", ["yugoslavia-sfr-dinar"]],
    ["Ukraine", "1992", "ウクライナ", ["ukraine-ssr", "russia-soviet-ruble"]]
  ]) {
    const item = latestAtlasEntryForFeatureName(feature);
    assert.equal(atlasEntryFromSelection(era, country, ""), item);
    assert.deepEqual(related(item).map(other => other.currencyKey), keys);
  }
  assert.equal(byKey("austria-hungary-krone").mapYear, 1914);
  assert.equal(byKey("yugoslavia-sfr-dinar").mapYear, 1983);
  assert.deepEqual(related(null), []);
  assert.deepEqual(related(latestAtlasEntryForFeatureName("Chile")), []);
});

test("登録した各国の全通貨期を双方向にたどれ、収蔵IDは混ざらない", () => {
  for (const [country, keys] of atlasPredecessors) {
    const entries = historicalAtlas.filter(item => item.country === country);
    assert.ok(entries.length, country);
    for (const key of keys) assert.ok(byKey(key), key);
    for (const entry of entries) {
      const targets = related(entry);
      assert.ok(targets.length, country);
      assert.equal(targets.length, new Set(targets).size);
      for (const target of targets) {
        assert.ok(related(target).includes(entry), country);
        assert.ok(ids(target).every(id => !ids(entry).includes(id)));
      }
    }
  }
});

test("ウクライナSSRは同時期のソ連の外郭とキーウだけを示し、連邦券を重複収録しない", () => {
  const ssr = byKey("ukraine-ssr");
  const union = byKey("russia-soviet-ruble");
  assert.equal(ssr.memberOf, union.currencyKey);
  assert.equal(ssr.mapYear, union.mapYear);
  assert.deepEqual(ssr.featureNames, union.featureNames);
  assert.equal(ssr.territoryMode, "outline-only");
  assert.equal(ssr.mapLabel, "キーウ");
  assert.ok(related(ssr).includes(union) && related(union).includes(ssr));
  assert.deepEqual(ids(ssr), []);
  assert.deepEqual(ids(union), ["su-1-1961", "su-3-1961", "su-5-1961"]);
  assert.deepEqual(ids(byKey("ukraine-hryvnia")), ["ua-1-1992", "ua-2-1992"]);
});

test("国家史の前身国と構成共和国の関係が地図に対応する", async () => {
  const { regimes, relations } = JSON.parse(await read("data/museum.json"));
  const period = id => byKey(regimes.find(regime => regime.id === id).atlasKeys[0]);
  for (const [from, to] of [["at-empire","hu-republic"], ["yu-socialist","yu-croatia"],
    ["ru-soviet","ua-ssr"], ["ua-ssr","ua-independent"]]) {
    assert.ok(relations.some(edge => edge.fromId === from && edge.toId === to));
    assert.ok(related(period(to)).includes(period(from)));
  }
});
