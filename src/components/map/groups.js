/*
 * Price labels that would cover each other become one label with a count.
 * Plain arithmetic, no Leaflet: `project` turns a listing's place into pixels
 * at the current zoom.
 */
const WIDTH = 104;
const HEIGHT = 34;

/** items: [{ place: { lat, lng } }] → [{ x, y, items }]; the first item of a group gives its position. */
export function groupByPixels(items, project) {
  const groups = [];
  const cells = new Map(); // "col:row" → groups that start there
  for (const item of items) {
    const { x, y } = project(item.place);
    const col = Math.floor(x / WIDTH);
    const row = Math.floor(y / HEIGHT);
    let home = null;
    for (let c = col - 1; c <= col + 1 && !home; c += 1)
      for (let r = row - 1; r <= row + 1 && !home; r += 1)
        home = cells.get(`${c}:${r}`)?.find((g) => Math.abs(g.x - x) < WIDTH && Math.abs(g.y - y) < HEIGHT) ?? null;
    if (home) {
      home.items.push(item);
      continue;
    }
    const group = { x, y, items: [item] };
    groups.push(group);
    const key = `${col}:${row}`;
    cells.set(key, [...(cells.get(key) ?? []), group]);
  }
  return groups;
}
