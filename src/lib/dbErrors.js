/*
 * "The migration has not been run yet": PostgREST / Postgres codes for a
 * column, table, relation or function the database does not know. Pages use
 * it to fall back to what an older database can answer instead of failing.
 */
const MISSING = new Set(['42703', '42P01', '42883', 'PGRST200', 'PGRST202', 'PGRST204', 'PGRST205']);

export const isMissingSchema = (error) => MISSING.has(error?.code);
