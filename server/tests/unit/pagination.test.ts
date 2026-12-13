import { describe, expect, it } from 'vitest';
import { buildMeta, parsePagination } from '../../src/shared/http/pagination.js';

describe('parsePagination', () => {
  it('uses page 1, limit 20 and the default sort when nothing is given', () => {
    expect(parsePagination({}, '-createdAt')).toEqual({
      page: 1,
      limit: 20,
      skip: 0,
      sort: { createdAt: -1 },
    });
  });

  it('computes skip from page and limit', () => {
    expect(parsePagination({ page: 3, limit: 10 }, 'name').skip).toBe(20);
  });

  it('sorts ascending without "-" and descending with it', () => {
    expect(parsePagination({ sort: 'name' }, '-createdAt').sort).toEqual({ name: 1 });
    expect(parsePagination({ sort: '-lastLoginAt' }, '-createdAt').sort).toEqual({
      lastLoginAt: -1,
    });
  });

  it('clamps limit to 100 and page to at least 1', () => {
    const result = parsePagination({ page: 0, limit: 500 }, 'name');
    expect(result.page).toBe(1);
    expect(result.limit).toBe(100);
  });
});

describe('buildMeta', () => {
  it('rounds totalPages up', () => {
    expect(buildMeta(1, 20, 134)).toEqual({ page: 1, limit: 20, total: 134, totalPages: 7 });
  });

  it('returns 0 pages when there are no results', () => {
    expect(buildMeta(1, 20, 0).totalPages).toBe(0);
  });
});
