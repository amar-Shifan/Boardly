import type { Response } from 'express';
import type { PaginationMeta } from './pagination.js';

export function ok<T>(res: Response, data: T, status = 200): Response {
  return res.status(status).json({ success: true, data });
}

export function paginated<T>(res: Response, items: T[], meta: PaginationMeta): Response {
  return res.status(200).json({ success: true, data: items, meta });
}
