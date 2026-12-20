// Compare the full cache payload. A corrected publication can keep the same updatedAt.
export function publication(data, previous) {
  if (!Array.isArray(data?.items)) throw new Error("items missing");
  const json = JSON.stringify(data);
  return previous?.json === json ? previous : { data, json };
}

// The ledger may already include an accession that is still awaiting publication.
export function collectionForLedger({ schemaVersion, updatedAt, items }) {
  if (!Array.isArray(items)) throw new Error("items missing");
  const ids = new Set();
  const duplicateItems = [];
  let totalPieces = 0, duplicatePieces = 0;
  const notes = items.map(item => {
    const duplicateQty = Number(item.duplicateQty || 0);
    const collectionQty = Number(item.collectionQty || 0);
    const note = {
      id: item.id, source: "world-banknote-archive", country: item.country || "",
      region: item.region || "", currency: item.currency || "", denomination: item.denomination || "",
      year: item.year || "", quantity: collectionQty + duplicateQty, collectionQty, duplicateQty,
      status: duplicateQty > 0 ? "Sale Candidate" : "Collection",
      acquisitionCost: 0, acquisitionPurpose: "公開所蔵データ",
      imageFront: item.images?.front || "", imageBack: item.images?.back || "", story: item.story || ""
    };
    ids.add(note.id);
    totalPieces += note.quantity;
    duplicatePieces += duplicateQty;
    if (duplicateQty > 0) duplicateItems.push(note);
    return note;
  });
  return { schemaVersion, updatedAt, items: notes, ids, duplicateItems, totalPieces, duplicatePieces };
}
