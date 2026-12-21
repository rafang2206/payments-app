import { z } from 'zod';

/**
 * Body of `PATCH /deliveries/:id`: any subset of the address, at least one
 * field. `postalCode: null` removes the postal code. Unknown keys, such as
 * `status`, are rejected.
 */
export const updateDeliveryAddressSchema = z
  .strictObject({
    address: z.string().trim().min(1).max(200),
    city: z.string().trim().min(1).max(80),
    region: z.string().trim().min(1).max(80),
    postalCode: z.string().trim().max(12).nullable(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, {
    message: 'Send at least one field to change',
  });

export type UpdateDeliveryAddressBody = z.infer<
  typeof updateDeliveryAddressSchema
>;
