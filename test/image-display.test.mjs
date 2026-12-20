import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("参考図版の接続先を限定し、額面未確認の券と取り込み前には外部ページを読まない", () => {
  const context = vm.createContext({ URL, escapeHtml: value => value });
  vm.runInContext(read("reference-viewer.js"), context);
  const { imageReferences } = JSON.parse(read("data/museum.json"));
  for (const [id, ref] of Object.entries(imageReferences)) {
    const html = context.referenceViewer(ref);
    if (ref.kind === "catalogue") {
      assert.equal(html, "", id);
      assert.equal(ref.viewer, undefined, id);
    } else {
      assert.match(html, /id="referenceViewer"/, id);
      assert.doesNotMatch(html, /<iframe|<img/, id);
    }
  }
  assert.equal(context.referenceViewer({ viewer: "https://example.org/" }), "");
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
    museumOwns: () => true, museum: {data: {imageReferences: {}}}
  });
  const parse = vm.runInContext(read("device-images.js") + "\ndeviceImages.parsePack", ctx);
  const pack = items => new Blob([JSON.stringify({format:"banknote-images-v1", items})]);
  const entry = { id:"published", front:"AA==", back:"AA==" };
  assert.equal((await parse(pack([entry]))).size, 0);
  await assert.rejects(parse(pack([entry,entry])));
  await assert.rejects(parse(pack([{...entry,id:"unknown"}])));
  await assert.rejects(parse(new Blob(["{"])));
});
