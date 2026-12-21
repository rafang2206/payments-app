import { Transaction } from '../../domain/transaction';
import { TransactionOrmEntity } from './transaction.orm-entity';

/** Converts between the domain entity and its database row. */
export const TransactionMapper = {
  toDomain(row: TransactionOrmEntity): Transaction {
    return Transaction.restore({
      id: row.id,
      reference: row.reference,
      status: row.status,
      quantity: row.quantity,
      productAmountInCents: row.productAmountInCents,
      baseFeeInCents: row.baseFeeInCents,
      deliveryFeeInCents: row.deliveryFeeInCents,
      totalInCents: row.totalInCents,
      externalId: row.externalId,
      paymentRequestedAt: row.paymentRequestedAt,
      statusMessage: row.statusMessage,
      customerId: row.customerId,
      productId: row.productId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  },

  toPersistence(transaction: Transaction): TransactionOrmEntity {
    const row = new TransactionOrmEntity();
    row.id = transaction.id;
    row.reference = transaction.reference;
    row.status = transaction.status;
    row.quantity = transaction.quantity;
    row.productAmountInCents = transaction.productAmountInCents;
    row.baseFeeInCents = transaction.baseFeeInCents;
    row.deliveryFeeInCents = transaction.deliveryFeeInCents;
    row.totalInCents = transaction.totalInCents;
    row.externalId = transaction.externalId;
    row.paymentRequestedAt = transaction.paymentRequestedAt;
    row.statusMessage = transaction.statusMessage;
    row.customerId = transaction.customerId;
    row.productId = transaction.productId;
    row.createdAt = transaction.createdAt;
    row.updatedAt = transaction.updatedAt;
    return row;
  },
};
