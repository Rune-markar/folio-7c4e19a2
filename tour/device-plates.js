// Read only browser-local supplements for existing gaps in the display catalogue.
// Never send images to the server or mix them with the private stock records.
export async function devicePlates(items, museum) {
  const map = new Map();
  const gaps = items.filter(
    (i) =>
      museum.imageGaps?.[i.id] && (i.collectionQty > 0 || i.duplicateQty > 0),
  );
  if (!gaps.length) return map;
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("banknote-images:" + new URL("../", location.href).pathname, 1);
      req.onupgradeneeded = () => req.transaction.abort();
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = reject;
    });
    const tx = db.transaction("images", "readonly"),
      store = tx.objectStore("images");
    await Promise.all(
      gaps.flatMap((n) =>
        ["front", "back"].map(
          (side) =>
            new Promise((resolve) => {
              const key = n.id + ":" + side,
                request = store.get(key);
              request.onerror = () => resolve();
              request.onsuccess = () => {
                const raw = request.result;
                const blob =
                  raw?.jpeg instanceof ArrayBuffer
                    ? new Blob([raw.jpeg], { type: "image/jpeg" })
                    : raw?.blob || raw;
                if (blob instanceof Blob && blob.type === "image/jpeg")
                  map.set(key, URL.createObjectURL(blob));
                resolve();
              };
            }),
        ),
      ),
    );
  } catch {
  } finally {
    db?.close();
  }
  return map;
}
