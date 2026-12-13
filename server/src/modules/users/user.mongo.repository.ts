import { Types } from 'mongoose';
import { AppError } from '../../shared/errors/app-error.js';
import { ErrorCode } from '../../shared/errors/error-codes.js';
import { UserModel } from './user.model.js';
import { toUser, type UserRecord } from './user.mapper.js';
import type { IUserRepository } from './user.repository.js';
import type { NewUser, PageQuery, User, UserListFilter, UserUpdate } from './user.types.js';

// Soft-deleted users are hidden from every query
const NOT_DELETED = { deletedAt: null };

// "a.b" in a search box must match the text "a.b", not "a" + any character + "b"
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

// MongoDB reports a unique-index violation with code 11000.
function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

export class MongoUserRepository implements IUserRepository {
  async create(data: NewUser): Promise<User> {
    try {
      const doc = await UserModel.create({ ...data, email: normaliseEmail(data.email) });
      return toUser(doc.toObject() as UserRecord);
    } catch (err) {
      // The unique index is the final guard: two sign-ups at the same moment can both pass
      // the service's "email exists?" check, and the second one lands here.
      if (isDuplicateKeyError(err)) {
        throw new AppError(409, ErrorCode.CONFLICT, 'An account with this email already exists');
      }
      throw err;
    }
  }

  async findById(id: string): Promise<User | null> {
    // An invalid id can't exist, so return null instead of letting Mongoose throw a CastError
    if (!Types.ObjectId.isValid(id)) return null;
    const record = await UserModel.findOne({ _id: id, ...NOT_DELETED })
      .lean<UserRecord>()
      .exec();
    return record ? toUser(record) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await UserModel.findOne({ email: normaliseEmail(email), ...NOT_DELETED })
      .lean<UserRecord>()
      .exec();
    return record ? toUser(record) : null;
  }

  async findAuthByEmail(email: string): Promise<{ user: User; passwordHash: string } | null> {
    // The only place that asks for the hidden passwordHash field
    const record = await UserModel.findOne({ email: normaliseEmail(email), ...NOT_DELETED })
      .select('+passwordHash')
      .lean<UserRecord>()
      .exec();
    if (!record || !record.passwordHash) return null;
    return { user: toUser(record), passwordHash: record.passwordHash };
  }

  async update(id: string, patch: UserUpdate): Promise<User | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const record = await UserModel.findOneAndUpdate(
      { _id: id, ...NOT_DELETED },
      { $set: patch },
      { returnDocument: 'after', runValidators: true },
    )
      .lean<UserRecord>()
      .exec();
    return record ? toUser(record) : null;
  }

  async list(filter: UserListFilter, page: PageQuery): Promise<{ items: User[]; total: number }> {
    const query: Record<string, unknown> = { ...NOT_DELETED };
    if (filter.role) query.role = filter.role;
    if (filter.status) query.status = filter.status;
    if (filter.search) {
      const pattern = new RegExp(escapeRegex(filter.search), 'i');
      query.$or = [{ name: pattern }, { email: pattern }];
    }

    // _id last: ties (same name, many null lastLoginAt) need a fixed order,
    // otherwise a user can show up on two pages or on none.
    const sort = { ...page.sort, _id: -1 as const };

    // Run both queries at the same time: one page of users + the total count
    const [records, total] = await Promise.all([
      UserModel.find(query)
        .sort(sort)
        .skip(page.skip)
        .limit(page.limit)
        .lean<UserRecord[]>()
        .exec(),
      UserModel.countDocuments(query).exec(),
    ]);
    return { items: records.map(toUser), total };
  }
}
