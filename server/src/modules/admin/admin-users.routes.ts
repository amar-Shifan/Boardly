import { Router, type RequestHandler } from 'express';
import { requireRole } from '../../shared/middleware/require-role.js';
import { validate } from '../../shared/middleware/validate.js';
import type { AdminUsersController } from './admin-users.controller.js';
import {
  blockUserBodySchema,
  listUsersQuerySchema,
  userIdParamsSchema,
} from './admin-users.schemas.js';

interface AdminUsersRouterDeps {
  controller: AdminUsersController;
  authenticate: RequestHandler;
}

// Mounted at /api/v1/admin/users
export function createAdminUsersRouter({ controller, authenticate }: AdminUsersRouterDeps) {
  const router = Router();

  // Every route in this router: logged in AND admin. Set once here, so a new route can't forget it.
  router.use(authenticate, requireRole('admin'));

  router.get('/', validate({ query: listUsersQuerySchema }), controller.list);
  router.get('/:id', validate({ params: userIdParamsSchema }), controller.getById);
  router.patch(
    '/:id/block',
    validate({ params: userIdParamsSchema, body: blockUserBodySchema }),
    controller.block,
  );
  router.patch('/:id/unblock', validate({ params: userIdParamsSchema }), controller.unblock);

  return router;
}
