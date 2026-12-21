import { Clock } from '../../../shared/domain/clock';
import { DomainError } from '../../../shared/domain/domain-error';
import { IdGenerator } from '../../../shared/domain/id-generator';
import { combine, fail, ok, Result } from '../../../shared/domain/result';
import { Customer } from '../../customers/domain/customer';
import { customerNotFound } from '../../customers/domain/customer.errors';
import { CustomerRepository } from '../../customers/domain/customer.repository';
import { Delivery, DeliveryStatus } from '../../deliveries/domain/delivery';
import { Product } from '../../products/domain/product';
import {
  insufficientStock,
  productNotFound,
} from '../../products/domain/product.errors';
import { ProductRepository } from '../../products/domain/product.repository';
import {
  StockReservation,
  StockReservationStatus,
} from '../../products/domain/stock-reservation';
import { CheckoutSettings, PendingPurchase } from '../domain/checkout';
import { Transaction } from '../domain/transaction';
import { TransactionRepository } from '../domain/transaction.repository';

export interface CreateTransactionCommand {
  productId: string;
  customerId: string;
  quantity: number;
  delivery: {
    address: string;
    city: string;
    region: string;
    postalCode: string | null;
  };
}

const MINUTE_IN_MS = 60_000;

/**
 * Opens a `PENDING` purchase: computes the amounts, reserves the units and
 * stores the transaction with its reservation and delivery. Fails with
 * `PRODUCT_NOT_FOUND`, `CUSTOMER_NOT_FOUND`, a `ValidationError` or
 * `INSUFFICIENT_STOCK`.
 */
export class CreateTransactionUseCase {
  constructor(
    private readonly products: ProductRepository,
    private readonly customers: CustomerRepository,
    private readonly transactions: TransactionRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly settings: CheckoutSettings,
  ) {}

  async execute(
    command: CreateTransactionCommand,
  ): Promise<Result<PendingPurchase, DomainError>> {
    const [product, customer] = await Promise.all([
      this.findProduct(command.productId),
      this.findCustomer(command.customerId),
    ]);

    const purchase = combine([product, customer] as const)
      .flatMap(([found]) =>
        // A quick answer for the common case; the reservation itself is the
        // check that holds under concurrent purchases.
        found.availableStock < command.quantity
          ? fail(insufficientStock(found.id))
          : ok(found),
      )
      .flatMap((found) => this.buildPurchase(found, command));

    return purchase.flatMapAsync(async (pending) => {
      const reserved =
        await this.transactions.createPendingWithReservation(pending);
      return reserved.flatMap((done) =>
        done ? ok(pending) : fail(insufficientStock(command.productId)),
      );
    });
  }

  private async findProduct(id: string): Promise<Result<Product, DomainError>> {
    const found = await this.products.findById(id);
    return found.flatMap((product) =>
      product ? ok(product) : fail(productNotFound(id)),
    );
  }

  private async findCustomer(
    id: string,
  ): Promise<Result<Customer, DomainError>> {
    const found = await this.customers.findById(id);
    return found.flatMap((customer) =>
      customer ? ok(customer) : fail(customerNotFound(id)),
    );
  }

  private buildPurchase(
    product: Product,
    command: CreateTransactionCommand,
  ): Result<PendingPurchase, DomainError> {
    const now = this.clock.now();
    const transactionId = this.ids.next();
    const expiresAt = new Date(
      now.getTime() + this.settings.reservationTtlMinutes * MINUTE_IN_MS,
    );

    return combine([
      Transaction.open({
        id: transactionId,
        reference: this.newReference(),
        quantity: command.quantity,
        unitPriceInCents: product.priceInCents,
        fees: this.settings.fees,
        customerId: command.customerId,
        productId: product.id,
        now,
      }),
      StockReservation.create({
        id: this.ids.next(),
        productId: product.id,
        transactionId,
        quantity: command.quantity,
        status: StockReservationStatus.Active,
        expiresAt,
        createdAt: now,
        updatedAt: now,
      }),
      Delivery.create({
        id: this.ids.next(),
        transactionId,
        ...command.delivery,
        status: DeliveryStatus.Pending,
        createdAt: now,
        updatedAt: now,
      }),
    ] as const).map(([transaction, reservation, delivery]) => ({
      transaction,
      reservation,
      delivery,
    }));
  }

  /**
   * A reference unique across every merchant using the sandbox: it must never
   * repeat at the gateway.
   */
  private newReference(): string {
    return `TX-${this.ids.next().replaceAll('-', '').toUpperCase()}`;
  }
}
