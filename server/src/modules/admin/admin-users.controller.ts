import type { Request, Response } from 'express';
import { ok, paginated } from '../../shared/http/response.js';
import type { BlockUserBody, ListUsersQuery, UserIdParams } from './admin-users.schemas.js';
import type { AdminUsersService } from './admin-users.service.js';

/**
 * HTTP in, service call, HTTP out. validate() has already checked and converted
 * query/params/body, so the casts below are safe. Arrow functions keep `this` bound.
 */
export class AdminUsersController {
  constructor(private readonly adminUsers: AdminUsersService) {}

  list = async (req: Request, res: Response) => {
    const { items, meta } = await this.adminUsers.list(req.query as unknown as ListUsersQuery);
    paginated(res, items, meta);
  };

  getById = async (req: Request, res: Response) => {
    const { id } = req.params as UserIdParams;
    ok(res, await this.adminUsers.getById(id));
  };

  block = async (req: Request, res: Response) => {
    const { id } = req.params as UserIdParams;
    const { reason } = req.body as BlockUserBody;
    // authenticate + requireRole('admin') ran first, so req.user is the admin
    ok(res, await this.adminUsers.block(req.user!.id, id, reason));
  };

  unblock = async (req: Request, res: Response) => {
    const { id } = req.params as UserIdParams;
    ok(res, await this.adminUsers.unblock(id));
  };
}
