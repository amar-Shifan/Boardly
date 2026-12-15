import { z } from 'zod';

// A MongoDB ObjectId is 24 hex characters. Checked with a regex (not mongoose's isValid) so that
// schemas don't import Mongoose; isValid would also accept any 12-character string.
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
