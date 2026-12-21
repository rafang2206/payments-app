import { Clock } from '../../../shared/domain/clock';
import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { settlementFor } from '../domain/settlement';
import { TransactionStatus } from '../domain/transaction';
import { TransactionRepository } from '../domain/transaction.repository';

/** Stored as `statusMessage` of a purchase whose reservation expired. */
export const RESERVATION_EXPIRED_MESSAGE =
  'The reservation expired before the payment was sent';

/** Most purchases expired in one run, to keep each run short. */
export const EXPIRY_BATCH_SIZE = 100;

/**
 * Gives back the units of purchases whose reservation expired before the
 * payment was sent: the transaction ends in `ERROR`, the reservation is
 * released and the delivery cancelled; the `stock` never changes. A purchase
 * whose payment was requested is never touched, since that payment may
 * exist. Returns how many purchases were expired.
 */
export class ExpireReservationsUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly clock: Clock,
  ) {}

  /** Expires every due purchase (up to one batch). */
  async execute(): Promise<Result<number, DomainError>> {
    const found = await this.transactions.findExpiredUnsent(
      this.clock.now(),
      EXPIRY_BATCH_SIZE,
    );
    // The return type is explicit: without it, TypeScript has to pick between
    // `number` and `boolean` for the result, and its pick depends on the order
    // it checks the files in (it differs between tsc, ts-jest and CI).
    return found.flatMapAsync(
      async (ids): Promise<Result<number, DomainError>> => {
        let expired = 0;
        for (const id of ids) {
          const result = await this.expire(id);
          if (!result.ok) {
            return fail(result.error);
          }
          expired += result.value ? 1 : 0;
        }
        return ok(expired);
      },
    );
  }

  /** Expires one purchase; `false` if it was finished or sent meanwhile. */
  async expire(id: string): Promise<Result<boolean, DomainError>> {
    const finalized = await this.transactions.finalize(
      id,
      settlementFor(TransactionStatus.Error),
      RESERVATION_EXPIRED_MESSAGE,
      { onlyIfUnsent: true },
    );
    return finalized.map((outcome) => outcome === 'finalized');
  }
}
