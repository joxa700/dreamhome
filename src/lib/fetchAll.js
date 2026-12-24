/**
 * The API returns at most 1000 rows per request, silently. This asks page
 * after page until there are none left.
 * build() returns a fresh query each time; it must have a stable order
 * (end it with .order('id')), otherwise pages can overlap.
 */
export async function fetchAll(build) {
  const rows = [];
  for (;;) {
    const { data, error } = await build().range(rows.length, rows.length + 999);
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
  }
}
