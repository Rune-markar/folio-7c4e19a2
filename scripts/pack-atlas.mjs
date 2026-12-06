import assert from "node:assert/strict";
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { decodeMap } from "../map-codec.mjs";

function encodeRing(points) {
  let lastX = 0, lastY = 0, encoded = "";
  function append(delta) {
    let value = (delta << 1) ^ (delta >> 31);
    while (value >= 32) {
      encoded += String.fromCharCode(63 + ((value & 31) | 32));
      value >>>= 5;
    }
    encoded += String.fromCharCode(63 + value);
  }
  for (const [longitude, latitude] of points) {
    const x = Math.round(longitude * 1e6), y = Math.round(latitude * 1e6);
    append(x - lastX); append(y - lastY); lastX = x; lastY = y;
  }
  return encoded;
}

const root = new URL("../maps/", import.meta.url);
await mkdir(new URL("display/", root), {recursive:true});
for (const name of (await readdir(root)).filter(name => /^world_\d{4}\.geojson$/.test(name))) {
  const original = JSON.parse(await readFile(new URL(name, root), "utf8"));
  const packed = structuredClone(original);
  for (const { geometry } of packed.features) {
    geometry.coordinates = geometry.type === "Polygon" ? geometry.coordinates.map(encodeRing)
      : geometry.coordinates.map(polygon => polygon.map(encodeRing));
  }
  assert.deepEqual(decodeMap(structuredClone(packed)), original, name);
  await writeFile(new URL("display/" + name.replace(".geojson",".json.gz"), root), gzipSync(JSON.stringify(packed), {level:9}));
}
