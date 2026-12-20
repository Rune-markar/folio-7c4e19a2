const notesKey = "banknote-circulation-ledger-v1";
const marketKey = "banknote-circulation-market-v1";
const record = value => value && typeof value === "object" && !Array.isArray(value);
const emptyMarket = { observations: [], costs: {}, decisions: {} };

// Preserve existing data even when a previous attempt was interrupted.
export function importBackup(storage, json) {
  const { schemaVersion, privateLedger, privateMarket } = JSON.parse(json);
  if (schemaVersion !== 2 || !Array.isArray(privateLedger) ||
      !privateLedger.every(note => record(note) && typeof note.id === "string") ||
      !record(privateMarket) || !Array.isArray(privateMarket.observations) ||
      !privateMarket.observations.every(record) ||
      !record(privateMarket.costs) || !record(privateMarket.decisions)) {
    throw Error("Invalid ledger backup");
  }

  const pending = [];
  for (const [key, incoming, empty] of [[notesKey, privateLedger, []], [marketKey, privateMarket, emptyMarket]]) {
    const before = storage.getItem(key);
    const after = JSON.stringify(incoming);
    if (before !== null) {
      const current = JSON.stringify(JSON.parse(before));
      if (current === after) continue;
      if (current !== JSON.stringify(empty)) return "conflict";
    }
    pending.push({key, before, after});
  }
  if (!pending.length) return "same";

  const written = [];
  try {
    for (const row of pending) {
      if (storage.getItem(row.key) !== row.before) throw Error("Concurrent update");
      storage.setItem(row.key, row.after);
      written.push(row);
    }
    for (const {key, after} of written) {
      if (storage.getItem(key) !== after) throw Error("Verification failed");
    }
  } catch (error) {
    for (const {key, before, after} of written.reverse()) {
      if (storage.getItem(key) !== after) continue;
      if (before === null) storage.removeItem(key);
      else storage.setItem(key, before);
    }
    throw error;
  }
  return "saved";
}
