import { DataSource } from 'typeorm';
import { Customer } from '../../src/modules/customers/domain/customer';
import { CustomerMapper } from '../../src/modules/customers/infrastructure/persistence/customer.mapper';
import { Delivery } from '../../src/modules/deliveries/domain/delivery';
import { DeliveryMapper } from '../../src/modules/deliveries/infrastructure/persistence/delivery.mapper';
import { Product } from '../../src/modules/products/domain/product';
import { ProductMapper } from '../../src/modules/products/infrastructure/persistence/product.mapper';
import { Transaction } from '../../src/modules/transactions/domain/transaction';
import { TransactionMapper } from '../../src/modules/transactions/infrastructure/persistence/transaction.mapper';
import {
  customerProps,
  deliveryProps,
  productProps,
  transactionProps,
} from './entities';
import type { DeliveryProps } from '../../src/modules/deliveries/domain/delivery';
import type { TransactionProps } from '../../src/modules/transactions/domain/transaction';

/** Empties every table of the e2e database. */
export async function truncateAll(dataSource: DataSource): Promise<void> {
  await dataSource.query(
    'TRUNCATE deliveries, stock_reservations, transactions, customers, products',
  );
}

/**
 * Stores a product, a customer, a transaction and its delivery, as `POST
 * /transactions` will once it exists. Override the transaction or the
 * delivery to set up other states.
 */
export async function insertPurchase(
  dataSource: DataSource,
  overrides: {
    transaction?: Partial<TransactionProps>;
    delivery?: Partial<DeliveryProps>;
  } = {},
): Promise<void> {
  await dataSource.manager.save([
    ProductMapper.toPersistence(
      Product.restore(productProps({ reservedStock: 0 })),
    ),
    CustomerMapper.toPersistence(Customer.restore(customerProps())),
  ]);
  await dataSource.manager.save(
    TransactionMapper.toPersistence(
      Transaction.restore(transactionProps(overrides.transaction)),
    ),
  );
  await dataSource.manager.save(
    DeliveryMapper.toPersistence(
      Delivery.restore(deliveryProps(overrides.delivery)),
    ),
  );
}
