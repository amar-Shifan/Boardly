export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export type SortDirection = 1 | -1;

export interface PaginationInput {
  page?: number;
  limit?: number;
  /** A field name; a leading "-" means descending. Check it against an allow-list in the Zod schema first. */
  sort?: string;
}

export interface Pagination {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, SortDirection>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function parsePagination(input: PaginationInput, defaultSort: string): Pagination {
  const page = Math.max(input.page ?? DEFAULT_PAGE, 1);
  const limit = Math.min(Math.max(input.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  const sortKey = input.sort ?? defaultSort;
  const descending = sortKey.startsWith('-');
  const field = descending ? sortKey.slice(1) : sortKey;

  return { page, limit, skip: (page - 1) * limit, sort: { [field]: descending ? -1 : 1 } };
}

export function buildMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
