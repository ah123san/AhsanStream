import { HttpError } from './authorization';
import { database } from './storage';

export const savedListPageSize = 100;
export const savedListRowLimit = 10000;
export const savedListByteLimit = 5 * 1024 * 1024;
type SavedId = { title_id: string };
type Budget = { total: number; estimated_bytes: number };
const order = 'created_at DESC,title_id';
const fits = `total<=${savedListRowLimit} AND estimated_bytes<=${savedListByteLimit}`;

export function savedListApiPage(query: URLSearchParams): number | undefined {
 if (!query.has('page')) return;
 const value = query.get('page') || '';
 if (query.getAll('page').length !== 1 || !/^[1-9]\d{0,9}$/.test(value) || Number(value) > 1000000000) throw new HttpError('Use one whole page number between 1 and 1000000000.');
 return Number(value);
}

export async function savedListItems(userId: string, requested?: number) {
 const db = database();
 // The compatible complete response has a conservative preflight. A too-large
 // account returns metadata only; paging still exposes every own saved ID,
 // including unavailable titles, without loading the full list into the Worker.
 const entries = requested === undefined
  ? `SELECT title_id,created_at FROM library_items WHERE user_id=? ORDER BY ${order} LIMIT ${savedListRowLimit + 1}`
  : `SELECT title_id,created_at FROM library_items WHERE user_id=? ORDER BY ${order} LIMIT ${savedListPageSize} OFFSET (SELECT (MIN(?,MAX(1,(COUNT(*)+${savedListPageSize - 1})/${savedListPageSize}))-1)*${savedListPageSize} FROM library_items WHERE user_id=?)`;
 const values = requested === undefined ? [userId] : [userId, requested, userId];
 const budget = `WITH entries AS (${entries}),budget AS (SELECT COUNT(*) AS total,COALESCE(SUM(length(CAST(title_id AS BLOB))*6+48),0)+512 AS estimated_bytes FROM entries) `;
 const result = await db.batch([
  db.prepare(budget + 'SELECT total,estimated_bytes FROM budget').bind(...values),
  db.prepare(budget + `SELECT title_id FROM entries WHERE EXISTS (SELECT 1 FROM budget WHERE ${fits}) ORDER BY ${order}`).bind(...values),
  ...(requested === undefined ? [] : [db.prepare('SELECT COUNT(*) AS total FROM library_items WHERE user_id=?').bind(userId)])
 ]);
 const size = result[0].results[0] as Budget;
 if (size.total > savedListRowLimit || size.estimated_bytes > savedListByteLimit) throw new HttpError(requested === undefined ? 'This complete list is too large. Use /api/library?page=1 to read it in pages. Your saved list has not changed.' : 'This page is too large. Contact support for help with your saved list. Your data has not changed.', 413);
 const items = result[1].results as SavedId[];
 if (items.length !== size.total) throw new Error('Saved-list snapshot was incomplete.');
 if (requested === undefined) return { items };
 const total = Number((result[2].results[0] as { total: number }).total), pages = Math.max(1, Math.ceil(total / savedListPageSize));
 return { items, total, page: Math.min(requested, pages), pages, pageSize: savedListPageSize };
}
