// Keep the displayed note across syncs, even if the catalogue was reordered.
export function selectPlateIndex(notes, currentId, random = Math.random) {
  if (notes.length < 2) return 0;
  const current = notes.findIndex(note => note.id === currentId);
  return current >= 0 ? current : Math.floor(random() * notes.length);
}

// Move by a nonzero offset so a manual draw always changes the note.
export function anotherPlateIndex(size, index, random = Math.random) {
  if (size < 2) return 0;
  return (index + 1 + Math.floor(random() * (size - 1))) % size;
}
