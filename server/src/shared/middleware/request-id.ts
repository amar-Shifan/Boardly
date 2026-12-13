import { randomInt } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function generateRequestId(): string {
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += LETTERS[randomInt(LETTERS.length)];
  return `BRD-${suffix}`;
}

// Always generate our own id: a client-supplied one could be faked or reused.
export function requestId(req: Request, res: Response, next: NextFunction): void {
  req.id = generateRequestId();
  res.setHeader('X-Request-Id', req.id);
  next();
}
