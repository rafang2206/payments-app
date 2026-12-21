import { z } from 'zod';

/**
 * Body of `POST /customers`. Unknown keys are rejected. The domain normalises
 * the values again (trimmed name, lower-case email, phone without spaces).
 */
export const registerCustomerSchema = z.strictObject({
  fullName: z.string().trim().min(1).max(120),
  email: z.email().max(254),
  // Digits, spaces and dashes, with an optional leading "+".
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s-]{7,20}$/, 'Invalid phone number'),
});

export type RegisterCustomerBody = z.infer<typeof registerCustomerSchema>;
