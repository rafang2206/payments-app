import { createHash } from 'node:crypto';
import { validEnv } from './env';

/**
 * A `transaction.updated` event signed as the gateway signs it, with the
 * fake events secret of the tests.
 */
export function signedTransactionEvent(
  transaction: {
    id: string;
    reference: string;
    status: string;
    amount_in_cents: number;
    status_message?: string | null;
  },
  {
    timestamp = 1530291411,
    secret = validEnv.PAYMENT_EVENTS_SECRET as string,
  }: { timestamp?: number; secret?: string } = {},
) {
  const properties = [
    'transaction.id',
    'transaction.status',
    'transaction.amount_in_cents',
  ];
  const checksum = createHash('sha256')
    .update(
      `${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`,
    )
    .digest('hex');
  return {
    event: 'transaction.updated',
    data: {
      transaction: { customer_email: 'ana.gomez@example.com', ...transaction },
    },
    environment: 'test',
    signature: { properties, checksum },
    timestamp,
    sent_at: '2026-01-15T10:06:00.000Z',
  };
}
