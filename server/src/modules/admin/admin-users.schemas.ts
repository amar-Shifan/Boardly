import { z } from 'zod';
import { objectIdSchema } from '../../shared/validation/object-id.js';
import { USER_ROLES, USER_STATUSES } from '../users/user.types.js';

// Only these sorts are allowed: sorting by any field a client names could expose fields
// or force slow, unindexed queries.
export const USER_SORT_OPTIONS = [
  'createdAt',
  '-createdAt',
  'name',
  '-name',
  'lastLoginAt',
  '-lastLoginAt',
] as const;

// Query strings are always text, so numbers are coerced.
export const listUsersQuerySchema = z.object({
  page: z.coerce
    .number()
    .int('Page must be a whole number')
    .min(1, 'Page must be at least 1')
    .default(1),
  limit: z.coerce
    .number()
    .int('Limit must be a whole number')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(20),
  // An empty search box means "no search"
  search: z
    .string()
    .trim()
    .max(60, 'Search must be at most 60 characters')
    .transform((value) => (value === '' ? undefined : value))
    .optional(),
  role: z.enum(USER_ROLES, 'Role must be tutor, student or admin').optional(),
  status: z.enum(USER_STATUSES, 'Status must be active or blocked').optional(),
  sort: z
    .enum(USER_SORT_OPTIONS, `Sort must be one of: ${USER_SORT_OPTIONS.join(', ')}`)
    .default('-createdAt'),
});

export const userIdParamsSchema = z.object({ id: objectIdSchema });

export const blockUserBodySchema = z.object({
  reason: z
    .string('Enter a reason')
    .trim()
    .min(3, 'Reason must be at least 3 characters')
    .max(200, 'Reason must be at most 200 characters'),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UserIdParams = z.infer<typeof userIdParamsSchema>;
export type BlockUserBody = z.infer<typeof blockUserBodySchema>;
