// Google encoded-polyline deltas at the original dataset's six-decimal precision.
// Keep ring and polygon nesting, properties, and every island from the source.
function readRing(text, points) {
  if (typeof text !== "string") throw Error("地図座標が不正です。");
  let x = 0, y = 0, index = 0;
  function delta() {
    let value = 0, shift = 0, part;
    do {
      part = text.charCodeAt(index++) - 63;
      if (!Number.isFinite(part) || part < 0 || part > 63 || shift > 30) throw Error("地図座標が不正です。");
      value |= (part & 31) << shift;
      shift += 5;
    } while (part >= 32);
    return (value >>> 1) ^ -(value & 1);
  }
  while (index < text.length) {
    x += delta();
    y += delta();
    if (points) points.push([x / 1e6, y / 1e6]);
  }
  return points;
}

const decodeRing = text => readRing(text, []);
function decodeCoordinates(type, rings) {
  return type === "Polygon" ? rings.map(decodeRing)
    : rings.map(polygon => polygon.map(decodeRing));
}

export function decodeMap(data, { lazy = false } = {}) {
  for (const { geometry } of data.features) {
    const { type, coordinates } = geometry;
    if (!lazy) {
      geometry.coordinates = decodeCoordinates(type, coordinates);
      continue;
    }
    // Check even unseen borders now so a malformed download still triggers the GeoJSON fallback.
    const polygons = type === "Polygon" ? [coordinates] : coordinates;
    for (const polygon of polygons) {
      if (!Array.isArray(polygon)) throw Error("地図座標が不正です。");
      for (const ring of polygon) readRing(ring);
    }
    // The atlas keeps every year for repeat visits. Retain only the encoded strings
    // between reads, not hundreds of thousands of coordinate pairs per year.
    Object.defineProperty(geometry, "coordinates", {
      get: () => decodeCoordinates(type, coordinates)
    });
  }
  return data;
}
