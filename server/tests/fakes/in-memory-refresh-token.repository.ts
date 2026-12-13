import { randomBytes } from 'node:crypto';
import type { IRefreshTokenRepository } from '../../src/modules/auth/refresh-token.repository.js';
import type { NewRefreshToken, RefreshToken } from '../../src/modules/auth/refresh-token.types.js';

type StoredToken = RefreshToken & { tokenHash: string };

/** IRefreshTokenRepository in memory. Like Mongo, findByHash also returns revoked tokens. */
export class InMemoryRefreshTokenRepository implements IRefreshTokenRepository {
  private readonly tokens = new Map<string, StoredToken>();

  async create(data: NewRefreshToken): Promise<RefreshToken> {
    if ([...this.tokens.values()].some((t) => t.tokenHash === data.tokenHash)) {
      throw new Error('Duplicate tokenHash'); // the unique index would reject it too
    }
    const token: StoredToken = {
      id: randomBytes(12).toString('hex'),
      userId: data.userId,
      tokenHash: data.tokenHash,
      familyId: data.familyId,
      persistent: data.persistent,
      userAgent: data.userAgent ?? null,
      ip: data.ip ?? null,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.tokens.set(token.id, token);
    return toRefreshToken(token);
  }

  async findByHash(tokenHash: string): Promise<RefreshToken | null> {
    const token = [...this.tokens.values()].find((t) => t.tokenHash === tokenHash);
    return token ? toRefreshToken(token) : null;
  }

  async revoke(id: string): Promise<void> {
    this.revokeWhere((t) => t.id === id);
  }

  async revokeFamily(familyId: string): Promise<void> {
    this.revokeWhere((t) => t.familyId === familyId);
  }

  async revokeAllForUser(userId: string): Promise<void> {
    this.revokeWhere((t) => t.userId === userId);
  }

  /** Test helper: every stored token (without hashes). */
  all(): RefreshToken[] {
    return [...this.tokens.values()].map(toRefreshToken);
  }

  // Keep the first revoke time, as the Mongo repository does.
  private revokeWhere(match: (token: StoredToken) => boolean): void {
    for (const token of this.tokens.values()) {
      if (match(token) && token.revokedAt === null) token.revokedAt = new Date();
    }
  }
}

function toRefreshToken(stored: StoredToken): RefreshToken {
  const { tokenHash: _tokenHash, ...token } = stored;
  return { ...token };
}
