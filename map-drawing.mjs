// References are one-based. A negative reference preserves a reversed ring's
// exact drawing order without shipping its vertices twice.
function ringPath(rings, reference) {
  const ring = rings[Math.abs(reference) - 1];
  if (reference > 0) return ring;
  return "M" + ring.slice(1, -1).split("L").reverse().join("L") + "Z";
}

export function drawingMaps(pack, base) {
  if (pack.baseCount !== (base?.rings.length || 0)) throw Error("地図の基準データが一致しません。");
  const rings = base ? base.rings.concat(pack.rings) : pack.rings;
  const years = new Map();
  const shapes = pack.features.map(({properties, view, refs}) => {
    if (!refs.length || !refs.every(ref => Number.isInteger(ref) && rings[Math.abs(ref) - 1]) ||
        !Number.isFinite(view.x) || !Number.isFinite(view.y)) throw Error("境界データが不正です。");
    return { properties, view, draw: () => refs.map(ref => ringPath(rings, ref)).join("") };
  });
  for (const [year, ids] of Object.entries(pack.years)) {
    const features = ids.map(id => shapes[id]);
    if (!features.length || features.some(feature => !feature)) throw Error("年代データが不正です。");
    years.set(Number(year), {features});
  }
  return { rings, years };
}

async function readDrawing(name) {
  const response = await fetch(new URL(`maps/display/${name}.json.gz`, import.meta.url));
  if (!response.ok) throw Error("境界データを取得できません。");
  const bytes = await response.arrayBuffer();
  if (new Uint8Array(bytes)[0] !== 31) return new Response(bytes).json();
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}

let coast, history;
export async function loadDrawing(year) {
  coast ??= readDrawing("coast").then(pack => drawingMaps(pack));
  if (year === 2018) return (await coast).years.get(year);
  history ??= Promise.all([readDrawing("history"), coast]).then(([pack, base]) => drawingMaps(pack, base));
  return (await history).years.get(year);
}
