import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { decodeMap } from "../map-codec.mjs";

const maps = new URL("../maps/", import.meta.url);
for (const filename of (await readdir(maps)).filter(name => /^world_\d{4}\.geojson$/.test(name))) {
  test(filename + " の全境界・小島・属性を配信用地図に保持する", async () => {
    const packed = new URL("display/" + filename.replace(".geojson", ".json.gz"), maps);
    const [original, compressed] = await Promise.all([readFile(new URL(filename,maps),"utf8"), readFile(packed)]);
    const json = gunzipSync(compressed).toString();
    const expected = JSON.parse(original);
    assert.deepEqual(decodeMap(JSON.parse(json)), expected);
    assert.deepEqual(decodeMap(JSON.parse(json), { lazy: true }), expected);
  });
}

test("表示用地図は展開した座標を保持せず、再読込時も元の精度を保つ", () => {
  const geometry = { type: "Polygon", coordinates: ["A@CA"] };
  const map = decodeMap({ features: [{ geometry }] }, { lazy: true });
  const first = map.features[0].geometry.coordinates;
  assert.deepEqual(first, [[[0.000001, -0.000001], [0.000003, 0]]]);
  const second = map.features[0].geometry.coordinates;
  assert.notEqual(second[0], first[0]);
  assert.deepEqual(second, first);
});

test("遅延展開でも未表示の境界の破損を読込時に検出する", () => {
  for (const invalid of ["A", "??_", "!", null]) {
    const geometry = { type: "MultiPolygon", coordinates: [["??"], [invalid]] };
    assert.throws(() => decodeMap({ features: [{ geometry }] }, { lazy: true }), /地図座標/);
  }
});

test("描画用データは同じ島を逆順でも再利用し、不正な参照を拒否する", async () => {
  const {drawingMaps} = await import("../map-drawing.mjs");
  const ring = "M1,1L2,1L1,2L1,1Z";
  const row = {properties: {NAME: "A"}, view: {x: 1, y: 1}, refs: [1]};
  const base = drawingMaps({baseCount: 0, rings: [ring], features: [row], years: {2018: [0]}});
  const pack = {baseCount: 1, rings: [], features: [{...row, refs: [-1]}], years: {1914: [0]}};
  assert.equal(base.years.get(2018).features[0].draw(), ring);
  assert.equal(drawingMaps(pack, base).years.get(1914).features[0].draw(), "M1,1L1,2L2,1L1,1Z");
  assert.throws(() => drawingMaps(pack), /基準/);
  assert.throws(() => drawingMaps({...pack, features: [{...row, refs: [2]}]}, base), /境界/);
  assert.throws(() => drawingMaps({...pack, years: {1914: [1]}}, base), /年代/);
});
