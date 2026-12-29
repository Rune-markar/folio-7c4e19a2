import test from "node:test";
import assert from "node:assert/strict";
import { validateLots } from "../purchase.mjs";
import { rankLots } from "../lot-comparison.mjs";
import { rankLots as commandLineRank } from "../../scripts/banknote-lots.mjs";

const time = Date.parse("2026-12-30T12:30:00+09:00");
const example = {
  title:"テスト", url:"https://example.org/item/a", status:"available", checkedAt:new Date(time).toISOString(),
  price:600, shipping:100, fee:0, pieces:5,
  notes:[{japanIssueId:"a-10", qty:2}, {japanIssueId:"a-5"},
    {country:"ベラルーシ", denomination:"50", currency:"ベラルーシ・ルーブル", year:2000}]
};
const collection = {schemaVersion:6, items:[{id:"a",type:"banknote",collectionQty:1, ...example.notes[2]}]};

test("台帳とコマンドは同じ比較処理で、所蔵・重複・不明を追加単価から除く", () => {
  assert.equal(commandLineRank, rankLots);
  const [lot] = validateLots([example], time);
  const [result] = rankLots(collection,[lot],time).recommendations;
  assert.deepEqual([result.owned,result.repeat,result.unknown,result.types,result.perType],[1,1,1,2,350]);
  assert.deepEqual(validateLots(JSON.parse(JSON.stringify([lot])), time), [lot]);
});

test("順位・併買単価は比較中の有効なセットだけを使う", () => {
  const other = {...example, url:"https://example.org/item/b", price:400};
  const list = validateLots([example,other],time);
  const result = rankLots(collection,list,time);
  assert.equal(result.recommendations[0].url,other.url);
  assert.equal(result.recommendations[1].additionalTypesAfterFirst,0);
  for (const status of ["watch","purchased","pass","sold"]) {
    const lots = validateLots([example,{...other,status}],time);
    assert.deepEqual(rankLots(collection,lots,time).recommendations.map(r=>r.url),[example.url]);
  }
  assert.equal(rankLots(collection,list,time+86400001).recommendations.length,0);
});

test("不正なURL・重複・未来日時・不明の費用・過大な枚数は一括で拒否する", () => {
  const original = structuredClone(example);
  for (const change of [{url:"javascript:alert(1)"},{url:"https://name:pass@example.org/a"},
    {url:example.url+"?utm_source=test"},{shipping:null},{fee:undefined},{price:0},{pieces:3},
    {checkedAt:new Date(time+1000).toISOString()},{notes:[{japanIssueId:"missing"}]},
    {notes:[{...example.notes[2],qty:0}]},{status:"auction"}]) {
    assert.throws(()=>validateLots([example,{...example,url:"https://example.org/item/b",...change}], time),/2件目/);
  }
  assert.deepEqual(example,original);
});

test("候補の保存データには不要な私有情報を取り込まない", () => {
  const [row] = validateLots([{...example, privateLedger:[{}], privateMarket:{},
    notes:[{...example.notes[0], storage:"test"}]}],time);
  assert.equal("privateLedger" in row,false);
  assert.equal("privateMarket" in row,false);
  assert.equal("storage" in row.notes[0],false);
});
