// Google encoded-polyline deltas at the original dataset's six-decimal precision.
// Keep ring and polygon nesting, properties, and every island from the source.
export function decodeMap(data) {
  function ring(text) {
    const points = [];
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
    while (index < text.length) { x += delta(); y += delta(); points.push([x / 1e6, y / 1e6]); }
    return points;
  }
  for (const { geometry } of data.features) {
    geometry.coordinates = geometry.type === "Polygon" ? geometry.coordinates.map(ring)
      : geometry.coordinates.map(polygon => polygon.map(ring));
  }
  return data;
}
