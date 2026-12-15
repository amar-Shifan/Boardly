import { AppError } from '../../shared/errors/app-error.js';
import { ErrorCode } from '../../shared/errors/error-codes.js';
import { buildMeta, parsePagination } from '../../shared/http/pagination.js';
import type { IRefreshTokenRepository } from '../auth/refresh-token.repository.js';
import type { IUserRepository } from '../users/user.repository.js';
import type { User } from '../users/user.types.js';
import { toAdminUserDetail, toAdminUserItem } from './admin-users.mapper.js';
import type { ListUsersQuery } from './admin-users.schemas.js';

const DEFAULT_SORT = '-createdAt';

export class AdminUsersService {
  constructor(
    private readonly users: IUserRepository,
    private readonly refreshTokens: IRefreshTokenRepository,
  ) {}

  /** One page of users plus the numbers the table needs for its pagination controls. */
  async list(query: ListUsersQuery) {
    const { page, limit, skip, sort } = parsePagination(query, DEFAULT_SORT);
    // The repository escapes the search text and hides soft-deleted users
    const { items, total } = await this.users.list(
      { search: query.search, role: query.role, status: query.status },
      { skip, limit, sort },
    );
    return { items: items.map(toAdminUserItem), meta: buildMeta(page, limit, total) };
  }

  async getById(userId: string) {
    const user = await this.findOrThrow(userId);
    // Show who blocked them by name. null when nobody is recorded (e.g. seeded demo users)
    // or when that admin's account no longer exists.
    const blockedBy = user.blockedBy ? await this.users.findById(user.blockedBy) : null;
    return { user: toAdminUserDetail(user, blockedBy?.name ?? null) };
  }

  async block(adminId: string, userId: string, reason: string) {
    // 1. The user must exist (soft-deleted users count as gone)
    const user = await this.findOrThrow(userId);

    // 2. Checked before the admin rule: you are an admin too, but this message is clearer
    if (user.id === adminId) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "You can't block your own account");
    }

    // 3. Admins can't lock each other out
    if (user.role === 'admin') {
      throw new AppError(403, ErrorCode.FORBIDDEN, "Admins can't be blocked");
    }

    // 4. Blocking twice would overwrite who blocked them, when and why
    if (user.status === 'blocked') {
      throw new AppError(409, ErrorCode.CONFLICT, 'This user is already blocked');
    }

    // 5. Record who blocked them, when and why (shown in the admin table and on login)
    const blocked = await this.users.update(user.id, {
      status: 'blocked',
      blockedAt: new Date(),
      blockedBy: adminId,
      blockReason: reason,
    });
    if (!blocked) throw this.notFound();

    // 6. End their sessions now. Their current access token stops working on its next
    //    request, because authenticate checks the status every time.
    await this.refreshTokens.revokeAllForUser(user.id);

    return { user: toAdminUserItem(blocked) };
  }

  async unblock(userId: string) {
    const user = await this.findOrThrow(userId);
    if (user.status !== 'blocked') {
      throw new AppError(409, ErrorCode.CONFLICT, 'This user is not blocked');
    }

    // Clear every block field, so nothing old shows up if they are blocked again later.
    // Sessions aren't restored: the user simply logs in again.
    const unblocked = await this.users.update(user.id, {
      status: 'active',
      blockedAt: null,
      blockedBy: null,
      blockReason: null,
    });
    if (!unblocked) throw this.notFound();

    return { user: toAdminUserItem(unblocked) };
  }

  private async findOrThrow(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw this.notFound();
    return user;
  }

  private notFound(): AppError {
    return new AppError(404, ErrorCode.NOT_FOUND, 'User not found');
  }
}
