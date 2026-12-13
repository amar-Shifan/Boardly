import { Schema, model } from 'mongoose';

const refreshTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    // SHA-256 of the raw token: a leaked database gives no usable tokens.
    tokenHash: { type: String, required: true, unique: true, select: false },
    // Shared by every token of one login session, so a stolen token can kill the whole chain.
    familyId: { type: String, required: true },
    persistent: { type: Boolean, required: true },
    userAgent: { type: String, default: null },
    ip: { type: String, default: null },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

refreshTokenSchema.index({ familyId: 1 });
refreshTokenSchema.index({ userId: 1 });
// TTL: expired tokens are deleted by MongoDB. Revoked ones stay until then, for reuse detection.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshTokenModel = model('RefreshToken', refreshTokenSchema);
