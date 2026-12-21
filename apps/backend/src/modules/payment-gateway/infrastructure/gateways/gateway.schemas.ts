import { z } from 'zod';
import { TransactionStatus } from '../../../transactions/domain/transaction';

const presignedContract = z.object({
  acceptance_token: z.string().min(1),
  permalink: z.url(),
});

/** The part of `GET /merchants/info` that the checkout needs. */
export const merchantResponseSchema = z.object({
  data: z.object({
    presigned_acceptance: presignedContract,
    presigned_personal_data_auth: presignedContract,
  }),
});

/** `GET /tokens/keys/tokenization`: the key that encrypts the card. */
export const tokenizationKeyResponseSchema = z.object({
  data: z.object({
    publicKey: z
      .string()
      .trim()
      .regex(
        /^-----BEGIN (RSA )?PUBLIC KEY-----[\s\S]+-----END (RSA )?PUBLIC KEY-----$/,
      ),
  }),
});

/** The part of a transaction that the checkout needs. */
export const transactionResponseSchema = z.object({
  data: z.object({
    id: z.string().min(1),
    reference: z.string(),
    status: z.enum(Object.values(TransactionStatus)),
    status_message: z.string().nullish(),
  }),
});

/** The envelope of every event the gateway sends to the webhook. */
export const eventEnvelopeSchema = z.object({
  event: z.string().min(1),
  data: z.record(z.string(), z.unknown()),
  signature: z.object({
    properties: z.array(z.string().min(1)).min(1),
    checksum: z.string().regex(/^[0-9a-fA-F]{64}$/),
  }),
  timestamp: z.int().nonnegative(),
});

/** `data` of a `transaction.updated` event. */
export const transactionEventSchema = z.object({
  transaction: z.object({
    id: z.string().min(1),
    reference: z.string().min(1),
    status: z.enum(Object.values(TransactionStatus)),
    status_message: z.string().nullish(),
    amount_in_cents: z.int().positive(),
  }),
});
