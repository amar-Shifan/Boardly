import { z } from 'zod';

// Same rule and messages as the server's blockUserBodySchema.
export const blockReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Reason must be at least 3 characters')
    .max(200, 'Reason must be at most 200 characters'),
});

// The reasons from design 31; clicking one fills the text box, which stays editable.
export const BLOCK_REASON_PRESETS = [
  'Spam or fake account',
  'Abusive behaviour',
  'Payment fraud',
  'Other',
] as const;
