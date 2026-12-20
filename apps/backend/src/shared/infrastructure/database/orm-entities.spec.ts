import { DataSource } from 'typeorm';
import { CustomerOrmEntity } from '../../../modules/customers/infrastructure/persistence/customer.orm-entity';
import { DeliveryOrmEntity } from '../../../modules/deliveries/infrastructure/persistence/delivery.orm-entity';
import { ProductOrmEntity } from '../../../modules/products/infrastructure/persistence/product.orm-entity';
import { StockReservationOrmEntity } from '../../../modules/products/infrastructure/persistence/stock-reservation.orm-entity';
import { TransactionOrmEntity } from '../../../modules/transactions/infrastructure/persistence/transaction.orm-entity';
import { buildDataSourceOptions } from './typeorm-options';

/**
 * Builds TypeORM's metadata for every entity without connecting to a database,
 * to check the mapping offline: tables, snake_case columns and foreign keys.
 * The e2e tests check the same schema against PostgreSQL.
 */
describe('ORM entities', () => {
  const dataSource = new DataSource({
    ...buildDataSourceOptions('postgresql://user:pass@localhost:5432/unused'),
    entities: [
      ProductOrmEntity,
      StockReservationOrmEntity,
      CustomerOrmEntity,
      TransactionOrmEntity,
      DeliveryOrmEntity,
    ],
  });

  beforeAll(async () => {
    await (
      dataSource as unknown as { buildMetadatas(): Promise<void> }
    ).buildMetadatas();
  });

  const metadataOf = (entity: Function) => dataSource.getMetadata(entity);

  const foreignKeysOf = (entity: Function) =>
    metadataOf(entity)
      .foreignKeys.map((fk) => ({
        name: fk.name,
        columns: fk.columnNames,
        references: fk.referencedTablePath,
        onDelete: fk.onDelete,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

  it.each([
    [ProductOrmEntity, 'products'],
    [StockReservationOrmEntity, 'stock_reservations'],
    [CustomerOrmEntity, 'customers'],
    [TransactionOrmEntity, 'transactions'],
    [DeliveryOrmEntity, 'deliveries'],
  ])('maps %p to the table %s', (entity, table) => {
    expect(metadataOf(entity).tableName).toBe(table);
  });

  it('names columns in snake_case', () => {
    expect(
      metadataOf(TransactionOrmEntity).columns.map((c) => c.databaseName),
    ).toEqual(
      expect.arrayContaining([
        'product_amount_in_cents',
        'total_in_cents',
        'external_id',
        'customer_id',
        'product_id',
        'created_at',
      ]),
    );
  });

  it('links transactions to their customer and product', () => {
    expect(foreignKeysOf(TransactionOrmEntity)).toEqual([
      {
        name: 'transactions_customer_id_fkey',
        columns: ['customer_id'],
        references: 'customers',
        onDelete: 'RESTRICT',
      },
      {
        name: 'transactions_product_id_fkey',
        columns: ['product_id'],
        references: 'products',
        onDelete: 'RESTRICT',
      },
    ]);
  });

  it('links each reservation to its product and transaction', () => {
    expect(foreignKeysOf(StockReservationOrmEntity)).toEqual([
      {
        name: 'stock_reservations_product_id_fkey',
        columns: ['product_id'],
        references: 'products',
        onDelete: 'RESTRICT',
      },
      {
        name: 'stock_reservations_transaction_id_fkey',
        columns: ['transaction_id'],
        references: 'transactions',
        onDelete: 'RESTRICT',
      },
    ]);
  });

  it('links each delivery to its transaction', () => {
    expect(foreignKeysOf(DeliveryOrmEntity)).toEqual([
      {
        name: 'deliveries_transaction_id_fkey',
        columns: ['transaction_id'],
        references: 'transactions',
        onDelete: 'RESTRICT',
      },
    ]);
  });

  it('has no column for card data', () => {
    const columns = dataSource.entityMetadatas.flatMap((metadata) =>
      metadata.columns.map((column) => column.databaseName),
    );

    expect(columns.filter((name) => /card|cvc|token|pan/.test(name))).toEqual(
      [],
    );
  });
});
