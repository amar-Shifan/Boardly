import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

export const VALIDATION_MESSAGE = 'Please fix the highlighted fields';

interface Schemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

/** Zod issues → `{ "fieldName": "first message for that field" }`. Nested paths join with ".". */
export function zodIssuesToFields(issues: z.core.$ZodIssue[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || '_root';
    fields[key] ??= issue.message; // keep the first message per field
  }
  return fields;
}

export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: z.core.$ZodIssue[] = [];

    const parse = (schema: z.ZodType | undefined, value: unknown): unknown => {
      if (!schema) return value;
      const result = schema.safeParse(value);
      if (!result.success) {
        issues.push(...result.error.issues);
        return value;
      }
      return result.data;
    };

    const body = parse(schemas.body, req.body);
    const query = parse(schemas.query, req.query);
    const params = parse(schemas.params, req.params);

    if (issues.length > 0) {
      throw new AppError(
        400,
        ErrorCode.VALIDATION_ERROR,
        VALIDATION_MESSAGE,
        zodIssuesToFields(issues),
      );
    }

    // Replace the raw input with the parsed values (trimmed, coerced, defaults applied).
    req.body = body;
    req.params = params as Request['params'];
    // In Express 5 `req.query` is a getter and cannot be assigned, so we redefine the property.
    Object.defineProperty(req, 'query', { value: query, writable: true, configurable: true });
    next();
  };
}
