import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ExpireReservationsUseCase } from '../../application/expire-reservations.use-case';

/** How often expired reservations are released. */
export const RESERVATION_EXPIRY_INTERVAL_MS = 60_000;

/**
 * Releases expired reservations even if nobody reads their transaction, so
 * the units become available again. Logs only counts and error codes.
 */
@Injectable()
export class ReservationExpiryJob {
  private readonly logger = new Logger(ReservationExpiryJob.name);
  private running = false;

  constructor(private readonly expireReservations: ExpireReservationsUseCase) {}

  @Interval(RESERVATION_EXPIRY_INTERVAL_MS)
  async run(): Promise<void> {
    // A slow run must not overlap with the next one.
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      const result = await this.expireReservations.execute();
      result.match({
        ok: (expired) => {
          if (expired > 0) {
            this.logger.log(`Released ${expired} expired reservation(s)`);
          }
        },
        fail: (error) =>
          this.logger.error(
            `Releasing expired reservations failed: ${error.code}`,
          ),
      });
    } finally {
      this.running = false;
    }
  }
}
