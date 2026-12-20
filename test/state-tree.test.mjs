import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const read = name => readFile(new URL("../" + name, import.meta.url), "utf8");
const data = JSON.parse(await read("data/museum.json"));
const database = JSON.parse(await read("data/collection.json"));
const scripts = await Promise.all(["state-tree.js", "museum.js", "app.js"].map(read));
const { tree, diagram, atlas, predecessors, renderTree, hasBanknote } = vm.runInNewContext(
  scripts.join("\n").replace(/\ninit\(\);\s*$/, `
    appState.database = database;
    museum.data = data;
    museum.tree = buildStateTree(data, historicalAtlas, atlasPredecessors);
    ({ tree: museum.tree, hasBanknote: stateTreeHasBanknote, diagram: stateTreeDiagram, atlas: historicalAtlas, predecessors: atlasPredecessors,
      renderTree(node) { selectTreeNode(node); return renderStateTree(); } })
  `), { pageSize: 24, window: { matchMedia: () => ({}) }, data, database });
const node = id => tree.nodes.get(id);
const cards = html => Array.from(html.matchAll(/data-tree-node="([^"]+)"/g), match => match[1]);

test("国家史と地図の全対象を重複なく表示し、どこから開いても選んだ国が一つだけ強調される", () => {
  const roots = new Set(Array.from(tree.nodes.values(), tree.rootOf));
  const ids = Array.from(roots).flatMap(root => cards(diagram(root, root)));
  assert.deepEqual(ids.sort(), Array.from(tree.nodes.keys()).sort());
  for (const { id } of data.regimes) assert.ok(ids.includes(id));
  for (const entry of atlas.filter(item => predecessors.has(item.country))) {
    assert.ok(tree.byEntry.has(entry), entry.country);
  }
  for (const item of tree.nodes.values()) {
    const html = renderTree(item);
    assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
    assert.ok(html.includes(`data-tree-node="${item.id}" aria-pressed="true"`));
    assert.ok(html.includes(`value="${item.id}" selected`));
    assert.equal(html.match(/data-tree-map=/g)?.length || 0, item.entries.length);
  }
});

test("帝国と連邦の分岐で、ハンガリーとクロアチアを他の後継国の下に置かない", () => {
  for (const [child, parent] of [["hu-republic","at-empire"], ["at-first","at-empire"],
    ["yu-croatia","yu-socialist"], ["yu-federal","yu-socialist"], ["yu-serbia","yu-union"]]) {
    assert.deepEqual(Array.from(node(child).parents, item => item.id), [parent]);
  }
});

test("ソ連の構成共和国は所属関係を区別し、地図だけの国は通貨期を一つの枝にまとめる", () => {
  const html = renderTree(node("ua-independent"));
  assert.match(html, /class="tree-limb is-member".*data-tree-node="ua-ssr".*同時期の構成共和国/s);
  assert.equal(node("ua-independent").parents[0], node("ua-ssr"));
  assert.equal(tree.rootOf(node("ua-ssr")), node("ru-soviet"));
  const by = atlas.filter(item => item.country === "ベラルーシ");
  assert.equal(by.length, 2);
  assert.equal(tree.byEntry.get(by[0]), tree.byEntry.get(by[1]));
  assert.equal(cards(html).filter(id => id === tree.byEntry.get(by[0]).id).length, 1);
});

test("ドイツの再統一先は一つだけ表示し、併合や他国の占領は系譜の外で示す", () => {
  const html = renderTree(node("de-unified"));
  assert.deepEqual(Array.from(node("de-unified").parents, item => item.id), ["de-west", "de-east"]);
  assert.match(html, /class="join-label">法的継続.*class="join-label">統合/s);
  assert.equal(cards(html).filter(id => id === "de-unified").length, 1);
  assert.ok(!cards(html).includes("at-annexed"));
  assert.match(html, /tree-context.*data-museum-regime="at-annexed"/s);
  assert.ok(!cards(renderTree(node("jp-empire"))).includes("cn-manchukuo"));
});

test("ソ連と独立後のウクライナは実線、ウクライナSSRだけは選択中も点線になる", () => {
  const html = renderTree(node("ua-ssr"));
  assert.match(html, /tree-card is-current is-uncollected">\s*<button[^>]*data-tree-node="ua-ssr"/);
  assert.match(html, /tree-legend[^>]*>[\s\S]*?紙幣収蔵あり[\s\S]*?紙幣未収蔵/);
  assert.equal(hasBanknote(node("ua-ssr")), false);
  assert.equal(hasBanknote(node("ru-soviet")), true);
  assert.equal(hasBanknote(node("ua-independent")), true);
  assert.equal(hasBanknote(node("de-prussia")), false);
  assert.equal(hasBanknote(node("atlas-ベラルーシ")), true);
});

test("直接参照、複数の通貨期、画像なしの重複券に対応し、在庫ゼロと硬貨を除外する", () => {
  const item = { id: "tree-test-note", type: "banknote", collectionQty: 0, duplicateQty: 0 };
  const direct = { entries: [], noteIds: [item.id] };
  database.items.push(item);
  try {
    assert.equal(hasBanknote(direct), false);
    item.duplicateQty = 1;
    assert.equal(hasBanknote(direct), true);
    item.type = "coin";
    assert.equal(hasBanknote(direct), false);
  } finally {
    database.items.pop();
  }
  const entries = [...node("ua-ssr").entries, ...node("ua-independent").entries];
  assert.equal(hasBanknote({ entries }), true);
});

test("左の年代と各国の出来事を分け、年月日・出典・対応国を照合する", () => {
  for (const [id, record] of Object.entries(data.treeMilestones)) {
    const item = node(id);
    assert.ok(item, id);
    const event = data.events[record.eventId];
    if (record.eventId) {
      assert.ok(event?.regimeIds.includes(id), id);
      assert.ok(!record.date, id);
    }
    const date = item.milestone.date;
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new Date(date).toISOString().slice(0, 10), date);
    assert.ok(record.label.trim());
    for (const sourceId of event?.sourceIds || [record.sourceId]) assert.ok(data.sources[sourceId], id);
    const row = renderTree(item).split('<div class="tree-row">').find(row => cards(row).includes(id));
    const html = row.split(`data-tree-node="${id}"`)[1].split("</button>")[0];
    const periodId = row.match(/class="tree-years" id="([^"]+)"/)[1];
    assert.ok(html.includes(`aria-describedby="${periodId}"`), id);
    assert.match(row, /<span>\d{4}.*?<button/s, id);
    assert.match(html, /<time datetime=".*?<strong>/s, id);
    assert.ok(html.includes(`<time datetime="${date}">${date.replaceAll("-", ".")}</time> ${record.label}`), id);
  }
});

test("選択を変えても分岐と時系列は固定し、同じ説明は一度だけ表示する", () => {
  for (const root of new Set(Array.from(tree.nodes.values(), tree.rootOf))) {
    const html = renderTree(root);
    const dates = Array.from(html.matchAll(/<time datetime="([^"]+)"/g), match => match[1]);
    assert.deepEqual(dates, [...dates].sort(), root.id);
    for (const id of cards(html)) assert.deepEqual(cards(renderTree(node(id))), cards(html));
  }
  const html = renderTree(node("yu-croatia"));
  assert.equal(html.match(/連邦解体・分岐/g).length, 1);
  assert.match(html, /1991\.06\.25<\/time> 独立決議/);
});

test("地図年・通貨改革・収蔵期を政治体制の期間と混同しない", () => {
  const ukraine = renderTree(node("ua-ssr"));
  assert.match(ukraine, /id="tree-years-ua-ssr">\s*<span>1922–1991<\/span>/);
  assert.match(ukraine, /1965年の地図/);
  assert.match(ukraine, /1991\.08\.24<\/time> 独立宣言/);
  assert.match(renderTree(node("hu-republic")), /tree-period">通貨改革 1946年/);
  const belarus = renderTree(node("atlas-ベラルーシ"));
  assert.match(belarus, /収蔵期 1992–1999/);
  assert.match(belarus, /収蔵期 2000–2016/);
  assert.match(renderTree(node("de-west")), /1949–1990.*再統一まで/s);
});

test("日付の裏付けがなければ詳細日付を省き、地図だけの国には収蔵期を示す", () => {
  const family = { ...node("atlas-ベラルーシ"), period: undefined, milestone: undefined };
  const html = diagram(family, family);
  assert.doesNotMatch(html, /<time/);
  assert.match(html, /<small>収蔵期<\/small>\s*<span>1992–1999<\/span><span>2000–2016<\/span>/);
});

test("同時期の分岐は横並びで、各国の親は必ず上の段にある", () => {
  const levels = id => renderTree(node(id)).split('<div class="tree-row">').slice(1).map(cards);
  assert.deepEqual(levels("yu-socialist"), [
    ["yu-socialist"], ["yu-croatia", "yu-slovenia", "yu-macedonia"],
    ["yu-bosnia", "yu-federal"], ["yu-union"], ["yu-serbia", "yu-montenegro"]
  ]);
  assert.deepEqual(levels("de-unified").slice(-2), [["de-west", "de-east"], ["de-unified"]]);
  assert.deepEqual(levels("at-empire").at(-1), ["at-second", "hu-republic"]);
  for (const root of new Set(Array.from(tree.nodes.values(), tree.rootOf))) {
    const seen = new Set();
    for (const row of levels(root.id)) {
      assert.ok(row.length >= 1 && row.length <= 3);
      for (const id of row) assert.ok(node(id).parents.every(parent => seen.has(parent.id)), id);
      for (const id of row) seen.add(id);
    }
  }
});
