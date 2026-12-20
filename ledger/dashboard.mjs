// Keep the archive's historical issuers intact. Only group its geographic labels.
const areas = new Map([
  ["ヨーロッパ", ["ヨーロッパ", "中央ヨーロッパ", "西ヨーロッパ", "北ヨーロッパ", "東ヨーロッパ", "バルカン半島", "イベリア半島"]],
  ["アジア", ["アジア", "東アジア", "東南アジア", "中央アジア", "中東アジア"]],
  ["南北アメリカ", ["南アメリカ", "北アメリカ", "中央アメリカ"]],
  ["アフリカ", ["アフリカ"]],
  ["オセアニア", ["オセアニア"]]
].flatMap(([area, regions]) => regions.map(region => [region, area])));

export function regionOf(note) {
  return areas.get(note.region) || "その他";
}

export function periodOf(note) {
  const year = String(note.year).trim().match(/^[1-2]\d{3}(?!\d)/);
  return year ? Math.floor(Number(year[0]) / 10) * 10 : null;
}

export function distribution(items, unit) {
  const regions = new Map(), periods = new Map();
  let total = 0;
  for (const note of items) {
    const weight = unit === "pieces" ? note.quantity : 1;
    const region = regionOf(note), period = periodOf(note);
    total += weight;
    regions.set(region, (regions.get(region) || 0) + weight);
    periods.set(period, (periods.get(period) || 0) + weight);
  }
  const years = [...periods.keys()].filter(year => year !== null);
  const series = [];
  const last = Math.max(...years);
  for (let year = Math.min(...years); year <= last; year += 10) {
    series.push([year, periods.get(year) || 0]);
  }
  if (periods.has(null)) series.push([null, periods.get(null)]);
  return { total, series, regions: [...regions].sort((a, b) => b[1] - a[1]) };
}

// Keep the displayed note across syncs, even if the catalogue was reordered.
export function selectPlateIndex(notes, currentId, random = Math.random) {
  if (notes.length < 2) return 0;
  const current = notes.findIndex(note => note.id === currentId);
  return current >= 0 ? current : Math.floor(random() * notes.length);
}
