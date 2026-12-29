import { readFile, readdir, writeFile } from "node:fs/promises";
import { gzipSync, gunzipSync } from "node:zlib";
import { runInThisContext } from "node:vm";
import assert from "node:assert/strict";
import { drawingMaps } from "../map-drawing.mjs";

// Use the browser's original projection, including the SVG decimal rounding
// and the unrounded bounds/centroid of the largest polygon.
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const projection = app.slice(app.indexOf("function equalEarthPoint("), app.indexOf("async function loadHistoricalMap("));
const { geometryPath, computePolygonView } = runInThisContext(
  `(() => { ${projection}\n return { geometryPath, computePolygonView }; })()`
);
const root = new URL("../maps/", import.meta.url);
const years = (await readdir(root)).filter(name => /^world_\d{4}\.geojson$/.test(name))
  .map(name => Number(name.slice(6, 10))).sort((a, b) => b - a);
const references = new Map();
function reference(ring, pack) {
  if (references.has(ring)) return references.get(ring);
  const reversed = "M" + ring.slice(1, -1).split("L").reverse().join("L") + "Z";
  if (references.has(reversed)) return -references.get(reversed);
  const id = references.size + 1;
  pack.rings.push(ring);
  references.set(ring, id);
  return id;
}

async function build(name, years, base) {
  const pack = { baseCount: references.size, rings: [], features: [], years: {} };
  const featureIds = new Map();
  const expected = new Map();
  for (const year of years) {
    const {features} = JSON.parse(await readFile(new URL(`world_${year}.geojson`, root), "utf8"));
    const paths = features.map(feature => geometryPath(feature.geometry));
    expected.set(year, paths);
    pack.years[year] = features.map((feature, index) => {
      const row = {
        properties: feature.properties,
        view: computePolygonView([feature]),
        refs: paths[index].match(/M[^Z]*Z/g).map(ring => reference(ring, pack))
      };
      const key = JSON.stringify(row);
      if (!featureIds.has(key)) {
        featureIds.set(key, pack.features.length);
        pack.features.push(row);
      }
      return featureIds.get(key);
    });
  }
  const drawing = drawingMaps(pack, base);
  for (const [year, paths] of expected) {
    const {features} = drawing.years.get(year);
    paths.forEach((path, index) => assert.ok(path === features[index].draw(), `${year} feature ${index}`));
  }
  const bytes = gzipSync(JSON.stringify(pack), {level:9});
  const url = new URL(`display/${name}.json.gz`, root);
  if (process.argv.includes("--check")) {
    assert.ok(gunzipSync(await readFile(url)).toString() === JSON.stringify(pack), `${name} needs rebuilding`);
  } else await writeFile(url, bytes);
  console.log(name, years.length, "years", pack.rings.length, "rings", bytes.length, "bytes");
  return drawing;
}

const coast = await build("coast", [2018]);
await build("history", years.filter(year => year !== 2018), coast);
