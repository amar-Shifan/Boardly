import { Schema, model } from 'mongoose';
import { OTP_PURPOSES } from './otp.types.js';

const otpSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: { type: String, enum: OTP_PURPOSES, required: true },
    codeHash: { type: String, required: true, select: false },
    // The service stops at 5 wrong tries; $inc bypasses validators, so no `max` here.
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// TTL: MongoDB's background job deletes a code once expiresAt has passed (checked about every 60 s).
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ userId: 1, purpose: 1 });
// Reset-password looks the token up by its hash.
otpSchema.index({ purpose: 1, codeHash: 1 });

export const OtpModel = model('Otp', otpSchema);
