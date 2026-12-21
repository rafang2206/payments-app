import { ValidationError } from '../../../shared/domain/domain-error';
import {
  nonEmptyText,
  nonNegativeInteger,
  positiveInteger,
} from '../../../shared/domain/guards';
import { combine, fail, ok, Result } from '../../../shared/domain/result';

export const TransactionStatus = {
  Pending: 'PENDING',
  Approved: 'APPROVED',
  Declined: 'DECLINED',
  Error: 'ERROR',
  Voided: 'VOIDED',
} as const;

export type TransactionStatus =
  (typeof TransactionStatus)[keyof typeof TransactionStatus];

/** Fees added to every purchase, in cents of COP. */
export interface CheckoutFees {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

/** What a purchase costs, in cents of COP. */
export interface PurchaseAmounts {
  /** Unit price × quantity. */
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  /** Product amount + base fee + delivery fee. */
  totalInCents: number;
}

/**
 * The amounts of a purchase: unit price × quantity, plus the base and
 * delivery fees. The only place they are computed, for the quote and for the
 * purchase itself.
 */
export function purchaseAmounts(
  unitPriceInCents: number,
  quantity: number,
  fees: CheckoutFees,
): PurchaseAmounts {
  const productAmountInCents = unitPriceInCents * quantity;
  const { baseFeeInCents, deliveryFeeInCents } = fees;
  return {
    productAmountInCents,
    baseFeeInCents,
    deliveryFeeInCents,
    totalInCents: productAmountInCents + baseFeeInCents + deliveryFeeInCents,
  };
}

export interface TransactionProps {
  id: string;
  /** Unique reference sent to the payment gateway. */
  reference: string;
  status: TransactionStatus;
  quantity: number;
  /** Unit price × quantity, in cents of COP. */
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  /** Product amount + base fee + delivery fee, in cents of COP. */
  totalInCents: number;
  /** The gateway's id, set once the payment is sent; `null` before that. */
  externalId: string | null;
  /**
   * When the payment was claimed to be sent to the gateway; `null` before.
   * Once set, the transaction is never charged again and its reservation no
   * longer expires.
   */
  paymentRequestedAt: Date | null;
  /** The gateway's explanation of the final status, e.g. why it was declined. */
  statusMessage: string | null;
  customerId: string;
  productId: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * A purchase of one product by one customer. It stores the amounts the server
 * computed, never card data or the card token.
 */
export class Transaction {
  readonly id: string;
  readonly reference: string;
  readonly status: TransactionStatus;
  readonly quantity: number;
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly externalId: string | null;
  readonly paymentRequestedAt: Date | null;
  readonly statusMessage: string | null;
  readonly customerId: string;
  readonly productId: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: TransactionProps) {
    this.id = props.id;
    this.reference = props.reference;
    this.status = props.status;
    this.quantity = props.quantity;
    this.productAmountInCents = props.productAmountInCents;
    this.baseFeeInCents = props.baseFeeInCents;
    this.deliveryFeeInCents = props.deliveryFeeInCents;
    this.totalInCents = props.totalInCents;
    this.externalId = props.externalId;
    this.paymentRequestedAt = props.paymentRequestedAt;
    this.statusMessage = props.statusMessage;
    this.customerId = props.customerId;
    this.productId = props.productId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /** Builds a transaction, checking every invariant. */
  static create(props: TransactionProps): Result<Transaction, ValidationError> {
    return combine([
      nonEmptyText('reference', props.reference, 64),
      positiveInteger('quantity', props.quantity),
      positiveInteger('productAmountInCents', props.productAmountInCents),
      nonNegativeInteger('baseFeeInCents', props.baseFeeInCents),
      nonNegativeInteger('deliveryFeeInCents', props.deliveryFeeInCents),
      positiveInteger('totalInCents', props.totalInCents),
    ] as const).flatMap(([reference]) =>
      props.totalInCents !==
      props.productAmountInCents +
        props.baseFeeInCents +
        props.deliveryFeeInCents
        ? fail(
            new ValidationError(
              'INVALID_TOTAL_IN_CENTS',
              'totalInCents must be the sum of the product amount and the fees',
            ),
          )
        : ok(new Transaction({ ...props, reference })),
    );
  }

  /**
   * Opens a `PENDING` purchase, computing the amounts on the server: unit
   * price × quantity, plus the base and delivery fees.
   */
  static open(props: {
    id: string;
    reference: string;
    quantity: number;
    unitPriceInCents: number;
    fees: CheckoutFees;
    customerId: string;
    productId: string;
    now: Date;
  }): Result<Transaction, ValidationError> {
    return Transaction.create({
      id: props.id,
      reference: props.reference,
      status: TransactionStatus.Pending,
      quantity: props.quantity,
      ...purchaseAmounts(props.unitPriceInCents, props.quantity, props.fees),
      externalId: null,
      paymentRequestedAt: null,
      statusMessage: null,
      customerId: props.customerId,
      productId: props.productId,
      createdAt: props.now,
      updatedAt: props.now,
    });
  }

  /** Rebuilds a transaction that was already valid when it was stored. */
  static restore(props: TransactionProps): Transaction {
    return new Transaction(props);
  }

  /** Whether the transaction still waits for a final status. */
  get isPending(): boolean {
    return this.status === TransactionStatus.Pending;
  }

  /** Whether the payment was already sent, or is being sent, to the gateway. */
  get wasSentToGateway(): boolean {
    return this.externalId !== null || this.paymentRequestedAt !== null;
  }
}
