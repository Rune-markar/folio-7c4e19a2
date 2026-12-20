import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("券面はサイト内の画像と端末の画像だけで表示し、外部リンクを生成しない", () => {
  const museum = JSON.parse(read("data/museum.json"));
  assert.equal(museum.imageReferences, undefined);
  for (const [id, record] of Object.entries(museum.imageRecords)) {
    for (const side of Object.values(record)) {
      if (side.display) assert.match(side.file, /^media\/[\w-]+\.jpg$/, id);
    }
  }
  const app = ["index.html", "app.js", "museum.js", "museum-gallery.js", "device-images.js"].map(read).join("\n");
  assert.doesNotMatch(app, /<iframe|<a [^>]*href="https?:|target="_blank"|window\.open\(/i);
  assert.match(read("index.html"), /frame-src 'none'/);
});

test("端末の画像は鑑賞にだけ使い、印刷と公開JSONから除外する", async () => {
  const item = { id: "test", collectionQty: 1, images: { front: "withheld.jpg" } };
  let output;
  const ctx = vm.createContext({
    Blob, museum: {data: {imageRecords: {test: {
      front: { file: "withheld.jpg", display: false, print: false }
    }}}},
    appState: {database: {items: [item]}}, museumOwns: () => true,
    deviceImages: {get: () => "blob:private"}
  });
  vm.runInContext(read("museum-gallery.js"), ctx);
  ctx.downloadMuseumFile = blob => { output = blob; };
  assert.equal(ctx.museumVisibleImage(item, "front"), "blob:private");
  assert.equal(ctx.museumVisibleImage(item, "front", "print"), "");
  ctx.downloadMuseumJson();
  assert.deepEqual(JSON.parse(await output.text()).items[0].images, {});
});

test("一括取り込みは台帳にないID、破損データ、重複IDを拒否し、公開券を上書きしない", async () => {
  const ctx = vm.createContext({
    appState: {database: {items: [{id:"published"}, {id:"missing"}]}},
    museumItem: id => id === "published" ? {id} : undefined,
    museumOwns: () => true, museum: {data: {imageGaps: {}}}
  });
  const parse = vm.runInContext(read("device-images.js") + "\ndeviceImages.parsePack", ctx);
  const pack = items => new Blob([JSON.stringify({format:"banknote-images-v1", items})]);
  const entry = { id:"published", front:"AA==", back:"AA==" };
  assert.equal((await parse(pack([entry]))).size, 0);
  await assert.rejects(parse(pack([entry,entry])));
  await assert.rejects(parse(pack([{...entry,id:"unknown"}])));
  await assert.rejects(parse(new Blob(["{"])));
});

test("専用ファイルからの自動取り込みは形式・長さ・内容を検証する", async () => {
  const verify = vm.runInNewContext(read("device-images.js") + "\ndeviceImages.verifyTransfer", { ArrayBuffer, crypto });
  assert.equal(await verify("banknote-images-v1"), false);
  assert.equal(await verify(new ArrayBuffer(3)), false);
  assert.equal(await verify(new ArrayBuffer(10_232_508)), false);
});

test("個人用HTMLは内蔵データだけを読み、未照合の内容や別ファイルを取り込まない", async () => {
  const ctx = vm.createContext({ArrayBuffer, crypto, TextEncoder});
  const parse = vm.runInContext(read("device-images.js") + "\ndeviceImages.parsePack", ctx);
  const html = json => new Blob(['<!doctype html><script>globalThis.ran = true</script>',
    '<script type="application/json" id="pack">', json, '</script>']);
  await assert.rejects(parse(html('{"format":"banknote-images-v1","items":[]}')), /unknown pack/);
  await assert.rejects(parse(new Blob(["<html></html>"])), /missing pack/);
  assert.equal(ctx.ran, undefined);
});

test("個人用表示の受信に失敗しても端末の画像や保存領域に触れない", {timeout: 2000}, async () => {
  const panel = {hidden: false};
  let respond;
  const result = new Promise(resolve => { respond = resolve; });
  const ctx = vm.createContext({
    ArrayBuffer, crypto, MessageChannel, setTimeout, clearTimeout,
    location: {hash: "#view-images-v1"},
    window: {top: {}, parent: {postMessage(message, origin, [port]) {
      assert.equal(message, "banknote-images:view");
      port.onmessage = event => { respond(event.data); port.close(); };
      port.postMessage(new ArrayBuffer(1));
    }}},
    $: selector => { assert.equal(selector, "#devicePanel"); return panel; },
    indexedDB: {open: () => assert.fail("閲覧時は保存領域を開かない")}
  });
  await vm.runInContext(read("device-images.js") + "\ndeviceImages.init()", ctx);
  assert.equal(panel.hidden, true);
  assert.equal(await result, "error");
});
