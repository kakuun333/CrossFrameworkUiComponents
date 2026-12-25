// Return a proposal without modifying the host's accepted selection.
export function nextSelection(ids, id, mode, required) {
  if (ids.includes(id)) {
    if (required && ids.length === 1) return null;
    return ids.filter(value => value !== id);
  }
  return mode === "single" ? [id] : [...ids, id];
}
