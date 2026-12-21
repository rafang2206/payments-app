import { Clock } from '../../../shared/domain/clock';
import { CURRENCY } from '../../../shared/domain/currency';
import { Delay } from '../../../shared/domain/delay';
import { DomainError } from '../../../shared/domain/domain-error';
import { fail, ok, Result } from '../../../shared/domain/result';
import { Customer } from '../../customers/domain/customer';
import { customerNotFound } from '../../customers/domain/customer.errors';
import { CustomerRepository } from '../../customers/domain/customer.repository';
import { PAYMENT_GATEWAY_REJECTED } from '../../payment-gateway/domain/payment-gateway.errors';
import {
  CardPaymentRequest,
  GatewayTransaction,
  PaymentGatewayPort,
} from '../../payment-gateway/domain/payment-gateway.port';
import { PendingPurchase } from '../domain/checkout';
import {
  ensurePayable,
  PaymentDetails,
  PaymentOutcome,
  PaymentPolling,
} from '../domain/payment';
import { TransactionStatus } from '../domain/transaction';
import {
  transactionAlreadyProcessed,
  transactionNotFound,
} from '../domain/transaction.errors';
import { TransactionRepository } from '../domain/transaction.repository';
import { FinalizeTransactionUseCase } from './finalize-transaction.use-case';

/** Deliveries happen in Colombia only. */
const SHIPPING_COUNTRY = 'CO';

interface ClaimedPayment {
  purchase: PendingPurchase;
  customer: Customer;
}

/**
 * Charges a `PENDING` purchase once. It claims the transaction atomically,
 * sends the card payment with the amount computed by the server, stores the
 * gateway's id and reads the status for a bounded time. A final status is
 * applied at once (`FinalizeTransactionUseCase`); if the gateway has not
 * settled by then, the outcome is `PENDING`.
 *
 * Fails with `TRANSACTION_NOT_FOUND`, `TRANSACTION_ALREADY_PROCESSED`,
 * `RESERVATION_EXPIRED` or a `PAYMENT_GATEWAY_*` error. After a timeout or
 * an unknown answer the claim stays: the gateway may have created the
 * payment, so it must not be sent again.
 */
export class PayTransactionUseCase {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly customers: CustomerRepository,
    private readonly gateway: PaymentGatewayPort,
    private readonly clock: Clock,
    private readonly delay: Delay,
    private readonly polling: PaymentPolling,
    private readonly finalizeTransaction: FinalizeTransactionUseCase,
  ) {}

  async execute(
    id: string,
    payment: PaymentDetails,
  ): Promise<Result<PaymentOutcome, DomainError>> {
    const now = this.clock.now();
    const found = await this.transactions.findPurchase(id);
    const payable = found.flatMap(
      (purchase): Result<PendingPurchase, DomainError> =>
        purchase ? ensurePayable(purchase, now) : fail(transactionNotFound(id)),
    );
    const withCustomer = await payable.flatMapAsync((purchase) =>
      this.findCustomer(purchase),
    );
    const claimed = await withCustomer.flatMapAsync(async (claim) => {
      const result = await this.transactions.claimForPayment(id, now);
      return result.flatMap((done) =>
        done ? ok(claim) : fail(transactionAlreadyProcessed(id)),
      );
    });
    return claimed.flatMapAsync((claim) => this.send(claim, payment));
  }

  private async findCustomer(
    purchase: PendingPurchase,
  ): Promise<Result<ClaimedPayment, DomainError>> {
    const { customerId } = purchase.transaction;
    const found = await this.customers.findById(customerId);
    return found.flatMap((customer) =>
      customer
        ? ok({ purchase, customer })
        : fail(customerNotFound(customerId)),
    );
  }

  private async send(
    { purchase, customer }: ClaimedPayment,
    payment: PaymentDetails,
  ): Promise<Result<PaymentOutcome, DomainError>> {
    const { transaction } = purchase;
    const created = await this.gateway.createCardPayment(
      this.toRequest(purchase, customer, payment),
    );

    if (!created.ok && created.error.code === PAYMENT_GATEWAY_REJECTED) {
      // The gateway created nothing: free the claim so the buyer can retry.
      await this.transactions.releasePaymentClaim(transaction.id);
    }

    return created.flatMapAsync(async (sent) => {
      const recorded = await this.transactions.recordExternalId(
        transaction.id,
        sent.id,
      );
      return recorded.flatMapAsync(async () => {
        const latest = await this.waitForFinalStatus(sent);
        const finalized = await this.finalizeTransaction.execute({
          transactionId: transaction.id,
          status: latest.status,
          statusMessage: latest.statusMessage,
        });
        return finalized.map((stored) => ({
          purchase: stored,
          externalId: sent.id,
          status: stored.transaction.status,
          statusMessage: stored.transaction.statusMessage,
        }));
      });
    });
  }

  /**
   * Reads the status until it is final or the attempts run out. A failed
   * read ends the wait: the payment was sent, and its status can be synced
   * later.
   */
  private async waitForFinalStatus(
    sent: GatewayTransaction,
  ): Promise<GatewayTransaction> {
    let latest = sent;
    for (
      let attempt = 0;
      attempt < this.polling.attempts &&
      latest.status === TransactionStatus.Pending;
      attempt++
    ) {
      await this.delay.wait(this.polling.intervalMs);
      const read = await this.gateway.findTransaction(sent.id);
      if (!read.ok) {
        break;
      }
      latest = read.value;
    }
    return latest;
  }

  private toRequest(
    { transaction, delivery }: PendingPurchase,
    customer: Customer,
    payment: PaymentDetails,
  ): CardPaymentRequest {
    return {
      reference: transaction.reference,
      amountInCents: transaction.totalInCents,
      currency: CURRENCY,
      customerEmail: customer.email,
      cardToken: payment.cardToken,
      installments: payment.installments,
      acceptanceToken: payment.acceptanceToken,
      personalDataAuthToken: payment.personalDataAuthToken,
      customer: { fullName: customer.fullName, phoneNumber: customer.phone },
      shippingAddress: {
        address: delivery.address,
        city: delivery.city,
        region: delivery.region,
        country: SHIPPING_COUNTRY,
        postalCode: delivery.postalCode,
        recipientName: customer.fullName,
        phoneNumber: customer.phone,
      },
    };
  }
}
