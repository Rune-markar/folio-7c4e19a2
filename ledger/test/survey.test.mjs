import test from "node:test";
import assert from "node:assert/strict";
import { mergeSurvey, fetchSurvey } from "../survey.mjs";
import { validateLots } from "../purchase-data.mjs";
import { rankLots } from "../lot-comparison.mjs";

const t = Date.parse("2026-12-26T17:06:00+09:00");
const iso = time => new Date(time).toISOString();
const lot = (id, at=t) => ({title:"テスト", url:"https://example.org/lot/"+id,
  status:"available",checkedAt:iso(at-1000),price:600,shipping:100,fee:0,pieces:3,
  notes:[{japanIssueId:"a-10"},{japanIssueId:"a-5"}]});
const run = (at, lots, outcome="ok") => ({surveyedAt:iso(at), outcome, lots});
const feed = (...reports) => ({schemaVersion:1,reports});
const collection = {schemaVersion:6,items:[{type:"banknote",id:"b",country:"ドイツ",denomination:"10",collectionQty:1}]};

test("未取込の調査を順に適用し、同じ出品は1件にまとめる。削除後も同じ調査では復活しない",()=>{
  const reports = feed(run(t,[lot(1)]),run(t+5000,[{...lot(1,t+5000),price:300,url:lot(1).url+"?ref=x"},lot(2)]));
  const result = mergeSurvey([],reports,0,t+5000);
  assert.equal(result.added,2);
  assert.equal(result.updated,1);
  assert.equal(result.lots[0].price,300);
  assert.equal(result.lots[0].source,"survey");
  assert.deepEqual(mergeSurvey([],reports,result.through,t+5000).lots,[]);
  assert.throws(()=>mergeSurvey([],feed(run(t,[lot(1)])),result.through,t+5000),/古い/);
  assert.equal(rankLots(collection,result.lots,t+86400000+5000).recommendations.length,0);
});

test("手入力・編集・購入済みなどを維持し、確認日時が古い出品も無視する",()=>{
  for (const status of ["available","watch","pass","sold","purchased"]) {
    const current = validateLots([{...lot(1),status,price:123}],t);
    const result = mergeSurvey(current,feed(run(t+5000,[lot(1,t+5000)])),0,t+5000);
    assert.deepEqual(result.lots,current);
  }
  const recent = [{...lot(1,t+500),source:"survey"}];
  assert.deepEqual(mergeSurvey(recent,feed(run(t,[lot(1)])),0,t+500).lots,recent);
  assert.equal(validateLots(recent,t+500)[0].source,undefined);
});

test("初回待ち・該当なし・調査不能で保存済みの候補は消えない",()=>{
  const current = [lot(1)];
  for (const outcome of ["empty","failed",undefined]) {
    const result = mergeSurvey(current,outcome ? feed(run(t,[],outcome)) : feed(),0,t);
    assert.deepEqual(result.lots,current);
    assert.equal(result.outcome,outcome);
  }
});

test("不完全な形式・期限外の確認日時・二重の結果は一括拒否し既存の候補に触れない",()=>{
  const current = [lot(1)];
  for (const bad of [null,{schemaVersion:2,reports:[]},feed(run(t,[])),feed(run(t,[lot(2)],"failed")),
      feed(run(t,[lot(2),lot(2)])),feed(run(t,[lot(2)]),run(t,[lot(3)])),
      feed(run(t,[lot(2)]),run(t+1,[{...lot(3),fee:null}])),feed(run(t+2,[lot(3)])),
      feed(run(t,[lot(3,t-86400000)])),feed(run(t,[{...lot(1),status:"watch"}])),
      feed(run(t,[{...lot(2),checkedAt:"2026-12-26"}])),feed(run(t,[{...lot(1),url:"javascript:bad"}]))]) {
    assert.throws(()=>mergeSurvey(current,bad,0,t+1));
    assert.deepEqual(current,[lot(1)]);
  }
});

test("専用の固定URLだけに読取リクエストを送り、拒否・不正応答を失敗として扱う",async context=>{
  const token = "github_pat_fake_for_test";
  const request = context.mock.method(globalThis,"fetch",async(url,params)=>{
    assert.equal(url,"https://api.github.com/repos/Rune-markar/banknote-survey-inbox/contents/reports.json?ref=main");
    assert.equal(params.credentials,"omit");
    assert.equal(params.redirect,"error");
    assert.equal(params.cache,"no-store");
    assert.equal(params.headers.Authorization,"Bearer "+token);
    assert.equal(params.body,undefined);
    return Response.json(feed());
  });
  await assert.rejects(fetchSurvey("invalid"),/fine-grained/);
  assert.equal(request.mock.callCount(),0);
  assert.deepEqual(await fetchSurvey(token),feed());
  request.mock.mockImplementation(async()=>new Response("",{status:401}));
  await assert.rejects(fetchSurvey(token),/401/);
  request.mock.mockImplementation(async()=>new Response("<html>"));
  await assert.rejects(fetchSurvey(token),/形式/);
});
