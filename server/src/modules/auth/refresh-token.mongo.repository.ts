import { Types } from 'mongoose';
import { RefreshTokenModel } from './refresh-token.model.js';
import { toRefreshToken, type RefreshTokenRecord } from './refresh-token.mapper.js';
import type { IRefreshTokenRepository } from './refresh-token.repository.js';
import type { NewRefreshToken, RefreshToken } from './refresh-token.types.js';

// Only still-valid tokens get a revokedAt, so the first revoke time is kept.
const NOT_REVOKED = { revokedAt: null };

export class MongoRefreshTokenRepository implements IRefreshTokenRepository {
  async create(data: NewRefreshToken): Promise<RefreshToken> {
    const doc = await RefreshTokenModel.create(data);
    return toRefreshToken(doc.toObject() as RefreshTokenRecord);
  }

  async findByHash(tokenHash: string): Promise<RefreshToken | null> {
    const record = await RefreshTokenModel.findOne({ tokenHash }).lean<RefreshTokenRecord>().exec();
    return record ? toRefreshToken(record) : null;
  }

  async revoke(id: string): Promise<void> {
    if (!Types.ObjectId.isValid(id)) return;
    await RefreshTokenModel.updateOne(
      { _id: id, ...NOT_REVOKED },
      { $set: { revokedAt: new Date() } },
    ).exec();
  }

  async revokeFamily(familyId: string): Promise<void> {
    await RefreshTokenModel.updateMany(
      { familyId, ...NOT_REVOKED },
      { $set: { revokedAt: new Date() } },
    ).exec();
  }

  async revokeAllForUser(userId: string): Promise<void> {
    if (!Types.ObjectId.isValid(userId)) return;
    await RefreshTokenModel.updateMany(
      { userId, ...NOT_REVOKED },
      { $set: { revokedAt: new Date() } },
    ).exec();
  }
}
