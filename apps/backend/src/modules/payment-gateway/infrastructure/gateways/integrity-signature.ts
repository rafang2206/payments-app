import { createHash } from 'node:crypto';

export interface SignedPayment {
  reference: string;
  amountInCents: number;
  currency: string;
}

/**
 * The gateway's integrity signature: SHA-256, in lowercase hex, of the
 * reference, the amount in cents, the currency and the integrity secret,
 * concatenated without separators. It proves that the amount was set by the
 * server, which is the only place that knows the secret.
 */
export function integritySignature(
  { reference, amountInCents, currency }: SignedPayment,
  integritySecret: string,
): string {
  return createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${integritySecret}`)
    .digest('hex');
}
