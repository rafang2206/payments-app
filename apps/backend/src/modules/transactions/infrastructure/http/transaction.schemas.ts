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

/** Body of `POST /transactions/quote`: what the summary is about to buy. */
export const quotePurchaseSchema = z.strictObject({
  productId: z.uuid(),
  quantity: z.int().min(1).max(MAX_QUANTITY_PER_PURCHASE),
});

export type QuotePurchaseBody = z.infer<typeof quotePurchaseSchema>;

/** Most installments the checkout offers. */
export const MAX_INSTALLMENTS = 36;

/**
 * Body of `POST /transactions/:id/payment`. The card token is forwarded to
 * the gateway once and never stored or logged; the amount is not accepted.
 */
export const payTransactionSchema = z.strictObject({
  cardToken: z.string().trim().min(1).max(200),
  installments: z.int().min(1).max(MAX_INSTALLMENTS),
  acceptanceToken: z.string().trim().min(1).max(4000),
  personalDataAuthToken: z.string().trim().min(1).max(4000),
});

export type PayTransactionBody = z.infer<typeof payTransactionSchema>;
