import { randomBytes } from 'node:crypto';
import type { IUserRepository } from '../../src/modules/users/user.repository.js';
import type {
  NewUser,
  PageQuery,
  User,
  UserListFilter,
  UserUpdate,
} from '../../src/modules/users/user.types.js';
import { AppError } from '../../src/shared/errors/app-error.js';
import { ErrorCode } from '../../src/shared/errors/error-codes.js';

type StoredUser = User & { passwordHash: string };

/**
 * IUserRepository kept in a Map, for fast unit tests without MongoDB.
 * It copies the Mongo repository's behaviour that services rely on:
 * lowercase emails, defaults, duplicate-email CONFLICT, hidden soft-deleted users.
 */
export class InMemoryUserRepository implements IUserRepository {
  private readonly users = new Map<string, StoredUser>();

  async create(data: NewUser): Promise<User> {
    const email = data.email.trim().toLowerCase();
    // Like the unique index, this includes soft-deleted users.
    if ([...this.users.values()].some((u) => u.email === email)) {
      throw new AppError(409, ErrorCode.CONFLICT, 'An account with this email already exists');
    }

    const now = new Date();
    const user: StoredUser = {
      id: randomBytes(12).toString('hex'), // 24 hex chars, shaped like an ObjectId
      name: data.name.trim(),
      email,
      passwordHash: data.passwordHash,
      role: data.role,
      avatarUrl: null,
      timezone: data.timezone ?? 'Asia/Kolkata',
      isEmailVerified: data.isEmailVerified ?? false,
      termsAcceptedAt: data.termsAcceptedAt,
      passwordChangedAt: null,
      status: 'active',
      blockedAt: null,
      blockedBy: null,
      blockReason: null,
      planCode: 'free',
      lastLoginAt: null,
      deletedAt: null,
      createdAt: data.createdAt ?? now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return toUser(user);
  }

  async findById(id: string): Promise<User | null> {
    const user = this.findStored(id);
    return user ? toUser(user) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = this.findStoredByEmail(email);
    return user ? toUser(user) : null;
  }

  async findAuthByEmail(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const user = this.findStoredByEmail(email);
    return user ? { user: toUser(user), passwordHash: user.passwordHash } : null;
  }

  async update(id: string, patch: UserUpdate): Promise<User | null> {
    const user = this.findStored(id);
    if (!user) return null;
    // Skip undefined values, as Mongo's $set does.
    const defined = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    const updated: StoredUser = { ...user, ...defined, updatedAt: new Date() };
    this.users.set(id, updated);
    return toUser(updated);
  }

  async list(filter: UserListFilter, page: PageQuery): Promise<{ items: User[]; total: number }> {
    const search = filter.search?.toLowerCase();
    const matches = [...this.users.values()].filter(
      (u) =>
        u.deletedAt === null &&
        (!filter.role || u.role === filter.role) &&
        (!filter.status || u.status === filter.status) &&
        (!search || u.name.toLowerCase().includes(search) || u.email.includes(search)),
    );

    const sorted = matches.sort((a, b) => compareBySort(a, b, page.sort));
    const items = sorted.slice(page.skip, page.skip + page.limit).map(toUser);
    return { items, total: matches.length };
  }

  // Test helper: the stored record, including passwordHash.
  getStored(id: string): StoredUser | undefined {
    const user = this.users.get(id);
    return user ? structuredClone(user) : undefined;
  }

  private findStored(id: string): StoredUser | undefined {
    const user = this.users.get(id);
    return user && user.deletedAt === null ? user : undefined;
  }

  private findStoredByEmail(email: string): StoredUser | undefined {
    const normalised = email.trim().toLowerCase();
    return [...this.users.values()].find((u) => u.email === normalised && u.deletedAt === null);
  }
}

// Return a copy without passwordHash, so callers can't change our state by accident.
function toUser(stored: StoredUser): User {
  const { passwordHash: _passwordHash, ...user } = structuredClone(stored);
  return user;
}

// Same order as Mongo: each sort field in turn, then id descending as the tie-breaker.
// Mongo puts null before any value in ascending order.
function compareBySort(a: StoredUser, b: StoredUser, sort: PageQuery['sort']): number {
  for (const [field, direction] of Object.entries(sort)) {
    const result = compareValues(a[field as keyof User], b[field as keyof User]);
    if (result !== 0) return result * direction;
  }
  return b.id.localeCompare(a.id);
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}
