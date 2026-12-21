import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../../shared/domain/result';
import { AppConfig } from '../../../../shared/infrastructure/config/app-config.service';
import { PaymentEvent, PaymentEventVerifier } from '../../domain/payment-event';
import {
  invalidPaymentEvent,
  invalidPaymentEventSignature,
} from '../../domain/payment-gateway.errors';
import { eventChecksum, sameChecksum, valueAt } from './event-checksum';
import { eventEnvelopeSchema, transactionEventSchema } from './gateway.schemas';

const TRANSACTION_UPDATED = 'transaction.updated';

/** `PaymentEventVerifier` for the gateway's checksum scheme. */
@Injectable()
export class GatewayEventVerifier implements PaymentEventVerifier {
  private readonly eventsSecret: string;

  constructor(config: AppConfig) {
    this.eventsSecret = config.paymentGateway.eventsSecret;
  }

  verify(
    body: unknown,
    headerChecksum: string | undefined,
  ): Result<PaymentEvent, ValidationError> {
    const envelope = eventEnvelopeSchema.safeParse(body);
    if (!envelope.success) {
      return fail(invalidPaymentEvent());
    }
    const { event, data, signature, timestamp } = envelope.data;

    // The signed properties are read from the event itself: the gateway may
    // change them, so they are never hard-coded.
    const values = signature.properties.map((path) => valueAt(data, path));
    if (
      values.some(
        (value) => typeof value !== 'string' && typeof value !== 'number',
      )
    ) {
      return fail(invalidPaymentEvent());
    }
    const expected = eventChecksum(
      values as (string | number)[],
      timestamp,
      this.eventsSecret,
    );
    if (
      !sameChecksum(expected, signature.checksum) ||
      (headerChecksum !== undefined && !sameChecksum(expected, headerChecksum))
    ) {
      return fail(invalidPaymentEventSignature());
    }

    if (event !== TRANSACTION_UPDATED) {
      return ok({ type: 'ignored', name: event });
    }
    const parsed = transactionEventSchema.safeParse(data);
    if (!parsed.success) {
      return fail(invalidPaymentEvent());
    }
    const { transaction } = parsed.data;
    return ok({
      type: TRANSACTION_UPDATED,
      transaction: {
        id: transaction.id,
        reference: transaction.reference,
        status: transaction.status,
        statusMessage: transaction.status_message ?? null,
        amountInCents: transaction.amount_in_cents,
      },
    });
  }
}
