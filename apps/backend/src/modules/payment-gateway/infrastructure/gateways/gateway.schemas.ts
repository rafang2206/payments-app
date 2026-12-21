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

/** The part of a transaction that the checkout needs. */
export const transactionResponseSchema = z.object({
  data: z.object({
    id: z.string().min(1),
    reference: z.string(),
    status: z.enum(Object.values(TransactionStatus)),
    status_message: z.string().nullish(),
  }),
});
