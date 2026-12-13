import { Schema, model } from 'mongoose';
import { isValidTimezone } from '../../shared/validation/timezone.js';
import { PLAN_CODES, USER_ROLES, USER_STATUSES } from './user.types.js';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, required: true },
    avatarUrl: { type: String, default: null },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      validate: { validator: isValidTimezone, message: 'Invalid IANA time zone' },
    },
    isEmailVerified: { type: Boolean, default: false },
    termsAcceptedAt: { type: Date, required: true },
    passwordChangedAt: { type: Date, default: null },
    status: { type: String, enum: USER_STATUSES, default: 'active' },
    blockedAt: { type: Date, default: null },
    blockedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    blockReason: { type: String, default: null },
    planCode: { type: String, enum: PLAN_CODES, default: 'free' },
    lastLoginAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Admin list filters: role + status, newest first
userSchema.index({ role: 1, status: 1, createdAt: -1 });

export const UserModel = model('User', userSchema);
