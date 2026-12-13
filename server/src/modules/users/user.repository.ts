import type { NewUser, PageQuery, User, UserListFilter, UserUpdate } from './user.types.js';

// The contract: WHAT you can do with users, not HOW.
// Services depend on this, never on Mongoose.
export interface IUserRepository {
  create(data: NewUser): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAuthByEmail(email: string): Promise<{ user: User; passwordHash: string } | null>;
  update(id: string, patch: UserUpdate): Promise<User | null>;
  list(filter: UserListFilter, page: PageQuery): Promise<{ items: User[]; total: number }>;
}
