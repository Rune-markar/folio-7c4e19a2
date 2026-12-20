import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const read = name => readFile(new URL("../" + name, import.meta.url), "utf8");
const data = JSON.parse(await read("data/museum.json"));
const scripts = await Promise.all(["state-tree.js", "museum.js", "app.js"].map(read));
const { tree, diagram, atlas, predecessors, renderTree } = vm.runInNewContext(
  scripts.join("\n").replace(/\ninit\(\);\s*$/, `
    museum.data = data;
    museum.tree = buildStateTree(data, historicalAtlas, atlasPredecessors);
    ({ tree: museum.tree, diagram: stateTreeDiagram, atlas: historicalAtlas, predecessors: atlasPredecessors,
      renderTree(node) { selectTreeNode(node); return renderStateTree(); } })
  `), { pageSize: 24, window: { matchMedia: () => ({}) }, data });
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
  assert.match(html, /class="is-member".*同時期の構成共和国.*data-tree-node="ua-ssr"/s);
  assert.equal(node("ua-independent").parents[0], node("ua-ssr"));
  assert.equal(tree.rootOf(node("ua-ssr")), node("ru-soviet"));
  const by = atlas.filter(item => item.country === "ベラルーシ");
  assert.equal(by.length, 2);
  assert.equal(tree.byEntry.get(by[0]), tree.byEntry.get(by[1]));
  assert.equal(cards(html).filter(id => id === tree.byEntry.get(by[0]).id).length, 1);
});

test("ドイツの再統一先は一つだけ表示し、併合や他国の占領は系譜の外で示す", () => {
  const html = renderTree(node("de-unified"));
  assert.match(html, /class="tree-arms is-pair is-join"/);
  assert.equal(cards(html).filter(id => id === "de-unified").length, 1);
  assert.ok(!cards(html).includes("at-annexed"));
  assert.match(html, /tree-context.*data-museum-regime="at-annexed"/s);
  assert.ok(!cards(renderTree(node("jp-empire"))).includes("cn-manchukuo"));
});
