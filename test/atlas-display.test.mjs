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
    const decoded = decodeMap(JSON.parse(gunzipSync(compressed)));
    assert.deepEqual(decoded, JSON.parse(original));
  });
}
