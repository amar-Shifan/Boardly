import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '../../src/shared/errors/app-error.js';
import { validate } from '../../src/shared/middleware/validate.js';

const body = z.object({ email: z.email('Enter a valid email'), name: z.string().trim().min(2) });
const query = z.object({ page: z.coerce.number().int().min(1).default(1) });

// Just enough of a Request for the middleware.
function fakeRequest(parts: { body?: unknown; query?: unknown }): Request {
  return { body: parts.body ?? {}, query: parts.query ?? {}, params: {} } as unknown as Request;
}

describe('validate middleware', () => {
  it('throws VALIDATION_ERROR with a message per field', () => {
    const next = vi.fn();
    const req = fakeRequest({ body: { email: 'nope', name: 'A' }, query: { page: '0' } });

    let error: unknown;
    try {
      validate({ body, query })(req, {} as Response, next as NextFunction);
    } catch (err) {
      error = err;
    }

    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.status).toBe(400);
    expect(appError.code).toBe('VALIDATION_ERROR');
    expect(appError.message).toBe('Please fix the highlighted fields');
    expect(appError.fields).toEqual({
      email: 'Enter a valid email',
      name: expect.any(String),
      page: expect.any(String),
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('replaces body and query with the parsed values and calls next', () => {
    const next = vi.fn();
    const req = fakeRequest({
      body: { email: 'a@b.co', name: '  Anjali  ' },
      query: { page: '2' },
    });

    validate({ body, query })(req, {} as Response, next as NextFunction);

    expect(req.body).toEqual({ email: 'a@b.co', name: 'Anjali' });
    expect(req.query).toEqual({ page: 2 });
    expect(next).toHaveBeenCalledOnce();
  });
});
