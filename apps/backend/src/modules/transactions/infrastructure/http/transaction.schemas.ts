import { z } from 'zod';

/** Most units of one product in a single purchase. */
export const MAX_QUANTITY_PER_PURCHASE = 10;

/**
 * Body of `POST /transactions`. Amounts, status and reference are never
 * accepted from the client: the server computes them.
 */
export const createTransactionSchema = z.strictObject({
  productId: z.uuid(),
  customerId: z.uuid(),
  quantity: z.int().min(1).max(MAX_QUANTITY_PER_PURCHASE),
  delivery: z.strictObject({
    address: z.string().trim().min(1).max(200),
    city: z.string().trim().min(1).max(80),
    region: z.string().trim().min(1).max(80),
    postalCode: z.string().trim().max(12).nullish(),
  }),
});

export type CreateTransactionBody = z.infer<typeof createTransactionSchema>;
