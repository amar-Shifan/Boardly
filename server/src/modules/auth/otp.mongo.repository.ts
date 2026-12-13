import { Types } from 'mongoose';
import { OtpModel } from './otp.model.js';
import { toOtp, type OtpRecord } from './otp.mapper.js';
import type { IOtpRepository } from './otp.repository.js';
import type { NewOtp, Otp, OtpPurpose } from './otp.types.js';

// Built per call: "now" must be the time of the query, not of module load.
function activeFilter() {
  return { usedAt: null, expiresAt: { $gt: new Date() } };
}

export class MongoOtpRepository implements IOtpRepository {
  async create(data: NewOtp): Promise<Otp> {
    const doc = await OtpModel.create(data);
    return toOtp(doc.toObject() as OtpRecord);
  }

  async findLatestActive(userId: string, purpose: OtpPurpose): Promise<Otp | null> {
    if (!Types.ObjectId.isValid(userId)) return null;
    const record = await OtpModel.findOne({ userId, purpose, ...activeFilter() })
      .sort({ createdAt: -1, _id: -1 })
      .select('+codeHash')
      .lean<OtpRecord>()
      .exec();
    return record ? toOtp(record) : null;
  }

  async findActiveByHash(purpose: OtpPurpose, codeHash: string): Promise<Otp | null> {
    const record = await OtpModel.findOne({ purpose, codeHash, ...activeFilter() })
      .select('+codeHash')
      .lean<OtpRecord>()
      .exec();
    return record ? toOtp(record) : null;
  }

  async incrementAttempts(id: string): Promise<number> {
    if (!Types.ObjectId.isValid(id)) return 0;
    // $inc in the database is atomic: two wrong guesses at once still count as two.
    const record = await OtpModel.findOneAndUpdate(
      { _id: id },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    )
      .lean<OtpRecord>()
      .exec();
    return record?.attempts ?? 0;
  }

  async markUsed(id: string): Promise<void> {
    if (!Types.ObjectId.isValid(id)) return;
    await OtpModel.updateOne({ _id: id }, { $set: { usedAt: new Date() } }).exec();
  }

  async invalidateAll(userId: string, purpose: OtpPurpose): Promise<void> {
    if (!Types.ObjectId.isValid(userId)) return;
    await OtpModel.updateMany(
      { userId, purpose, usedAt: null },
      { $set: { usedAt: new Date() } },
    ).exec();
  }
}
