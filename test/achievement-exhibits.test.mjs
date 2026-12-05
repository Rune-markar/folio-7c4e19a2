import test from "node:test";
import assert from "node:assert/strict";
import { summarizeThemes } from "../achievements.mjs";

function germany(id, denomination, quantity = 1) {
  return {
    id, title: `${denomination}マルク`, type: "banknote", country: "ドイツ",
    currency: "マルク", denomination: String(denomination), year: "1923",
    collectionQty: quantity, catalogNumber: `P#${denomination}`
  };
}

const germanExhibit = database => summarizeThemes(database).exhibits.find(({ id }) => id === "world-de");

test("5券種で自動展示し、同券種・未保有・コインは別券種に数えない", () => {
  const items = [1, 2, 3, 4].map(number => germany(`de-${number}`, number));
  items.push(germany("de-1-copy", 1, 10), germany("de-5", 5, 0),
    { ...germany("de-coin", 9), type: "coin" });
  const database = { items };
  assert.equal(germanExhibit(database), undefined);
  items[5].duplicateQty = 1;
  assert.deepEqual(germanExhibit(database).noteIds, ["de-1", "de-2", "de-3", "de-4", "de-5"]);
  assert.equal(database.achievementExhibits, undefined);
});

test("代表資料の除外時は残りの券種で補い、目標未達時だけ展示が外れる", () => {
  const items = [1, 2, 3, 4, 5, 6].map(number => germany(`de-${number}`, number));
  const database = { items };
  assert.deepEqual(germanExhibit(database).noteIds, ["de-1", "de-2", "de-3", "de-4", "de-5"]);
  items[0].collectionQty = 0;
  assert.deepEqual(germanExhibit(database).noteIds, ["de-2", "de-3", "de-4", "de-5", "de-6"]);
  assert.deepEqual(germanExhibit({ items: items.toReversed() }), germanExhibit(database));
  items[1].collectionQty = 0;
  assert.equal(germanExhibit(database), undefined);
  items[0].collectionQty = 1;
  assert.deepEqual(germanExhibit(database).noteIds, ["de-1", "de-3", "de-4", "de-5", "de-6"]);
});

test("旧展示の有効な選択を引き継ぎ、失った代表資料だけを補う", () => {
  const items = [1, 2, 3, 4, 5, 6].map(number => germany(`de-${number}`, number));
  items.push(germany("de-1-copy", 1));
  const database = { items, achievementExhibits: [
    { id: "world-de", noteIds: ["de-1-copy", "de-2", "de-3", "de-4", "de-6"] }
  ] };
  assert.deepEqual(germanExhibit(database).noteIds, ["de-1-copy", "de-2", "de-3", "de-4", "de-6"]);
  items.at(-1).collectionQty = 0;
  assert.deepEqual(germanExhibit(database).noteIds, ["de-2", "de-3", "de-4", "de-6", "de-1"]);
});

test("日本銀行券は照合済みの所蔵がすべて揃った時点で時代別に展示する", () => {
  const jp = (id, fields) => ({ id, type: "banknote", country: "日本", ...fields });
  const items = [
    jp("thousand", { japanIssueId: "f-1000", collectionQty: 1 }),
    jp("five", { japanIssueId: "f-5000", duplicateQty: 1 }),
    jp("ten", { title: "F一万円券", year: 2024, collectionQty: 0 })
  ];
  assert.equal(summarizeThemes({ items }).exhibits.some(({ id }) => id === "boj-f"), false);
  items[2].collectionQty = 1;
  const { themes, exhibits } = summarizeThemes({ items });
  assert.equal(themes.find(({ id }) => id === "boj-f").status, "complete");
  assert.deepEqual(exhibits.find(({ id }) => id === "boj-f").noteIds, ["ten", "five", "thousand"]);
  assert.equal(exhibits.some(({ id }) => id === "boj"), false);
});

test("旧テーマの代表資料も所蔵中の照合済み紙幣から補う", () => {
  const items = [germany("unlinked", 5), { ...germany("first-euro", 5, 0), referenceId: "euro-first-five" },
    { ...germany("second-euro", 5), referenceId: "euro-first-five" }];
  const database = { items, achievementExhibits: [{ id: "de-euro-example", noteIds: ["first-euro"] }] };
  assert.deepEqual(summarizeThemes(database).exhibits.find(({ id }) => id === "de-euro-example").noteIds, ["second-euro"]);
  items[2].collectionQty = 0;
  assert.equal(summarizeThemes(database).exhibits.some(({ id }) => id === "de-euro-example"), false);
});
