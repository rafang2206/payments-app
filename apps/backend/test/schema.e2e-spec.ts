import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Customer } from '../src/modules/customers/domain/customer';
import { CustomerMapper } from '../src/modules/customers/infrastructure/persistence/customer.mapper';
import { CustomerOrmEntity } from '../src/modules/customers/infrastructure/persistence/customer.orm-entity';
import { Delivery } from '../src/modules/deliveries/domain/delivery';
import { DeliveryMapper } from '../src/modules/deliveries/infrastructure/persistence/delivery.mapper';
import { DeliveryOrmEntity } from '../src/modules/deliveries/infrastructure/persistence/delivery.orm-entity';
import { Product } from '../src/modules/products/domain/product';
import { StockReservation } from '../src/modules/products/domain/stock-reservation';
import { ProductMapper } from '../src/modules/products/infrastructure/persistence/product.mapper';
import { ProductOrmEntity } from '../src/modules/products/infrastructure/persistence/product.orm-entity';
import { StockReservationMapper } from '../src/modules/products/infrastructure/persistence/stock-reservation.mapper';
import { StockReservationOrmEntity } from '../src/modules/products/infrastructure/persistence/stock-reservation.orm-entity';
import { Transaction } from '../src/modules/transactions/domain/transaction';
import { TransactionMapper } from '../src/modules/transactions/infrastructure/persistence/transaction.mapper';
import { TransactionOrmEntity } from '../src/modules/transactions/infrastructure/persistence/transaction.orm-entity';
import { seedProducts } from '../src/shared/infrastructure/database/seeds/products.seed';
import {
  customerProps,
  deliveryProps,
  IDS,
  productProps,
  stockReservationProps,
  transactionProps,
} from './fixtures/entities';

/** Fails with the name of the constraint PostgreSQL reported. */
const violatedConstraint = async (promise: Promise<unknown>) => {
  const error = await promise.then(
    () => null,
    (cause: unknown) => cause,
  );
  expect(error).toBeInstanceOf(QueryFailedError);
  return (error as QueryFailedError & { driverError: { constraint: string } })
    .driverError.constraint;
};

describe('Database schema (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let products: Repository<ProductOrmEntity>;
  let customers: Repository<CustomerOrmEntity>;
  let transactions: Repository<TransactionOrmEntity>;
  let reservations: Repository<StockReservationOrmEntity>;
  let deliveries: Repository<DeliveryOrmEntity>;

  const saveProduct = (overrides = {}) =>
    products.save(
      ProductMapper.toPersistence(
        Product.restore(productProps({ reservedStock: 0, ...overrides })),
      ),
    );
  const saveCustomer = (overrides = {}) =>
    customers.save(
      CustomerMapper.toPersistence(Customer.restore(customerProps(overrides))),
    );
  const saveTransaction = (overrides = {}) =>
    transactions.save(
      TransactionMapper.toPersistence(
        Transaction.restore(transactionProps(overrides)),
      ),
    );

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);
    products = dataSource.getRepository(ProductOrmEntity);
    customers = dataSource.getRepository(CustomerOrmEntity);
    transactions = dataSource.getRepository(TransactionOrmEntity);
    reservations = dataSource.getRepository(StockReservationOrmEntity);
    deliveries = dataSource.getRepository(DeliveryOrmEntity);
  });

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE deliveries, stock_reservations, transactions, customers, products',
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('stores every entity and reads it back unchanged', async () => {
    await saveProduct();
    await saveCustomer();
    await saveTransaction();
    await reservations.save(
      StockReservationMapper.toPersistence(
        StockReservation.restore(stockReservationProps()),
      ),
    );
    await deliveries.save(
      DeliveryMapper.toPersistence(Delivery.restore(deliveryProps())),
    );

    const transaction = TransactionMapper.toDomain(
      await transactions.findOneByOrFail({ id: IDS.transaction }),
    );
    const delivery = DeliveryMapper.toDomain(
      await deliveries.findOneByOrFail({ id: IDS.delivery }),
    );

    // bigint columns come back as numbers, not as strings.
    expect(transaction).toMatchObject({
      productAmountInCents: 25_980_000,
      totalInCents: 27_280_000,
      status: 'PENDING',
      externalId: null,
      paymentRequestedAt: null,
      statusMessage: null,
    });
    expect(delivery).toMatchObject({ city: 'Medellín', status: 'PENDING' });
  });

  describe('products', () => {
    it('cannot reserve more units than there are in stock', async () => {
      await expect(
        violatedConstraint(saveProduct({ stock: 2, reservedStock: 3 })),
      ).resolves.toBe('products_reserved_stock_within_stock');
    });

    it('cannot have a negative stock', async () => {
      await expect(
        violatedConstraint(saveProduct({ stock: -1 })),
      ).resolves.toBe('products_reserved_stock_within_stock');
    });
  });

  describe('customers', () => {
    it('cannot repeat an email', async () => {
      await saveCustomer();

      await expect(
        violatedConstraint(saveCustomer({ id: IDS.transaction })),
      ).resolves.toBe('customers_email_unique');
    });
  });

  describe('transactions', () => {
    beforeEach(async () => {
      await saveProduct();
      await saveCustomer();
    });

    it('requires the total to be the sum of the amount and the fees', async () => {
      await expect(
        violatedConstraint(saveTransaction({ totalInCents: 1 })),
      ).resolves.toBe('transactions_total_is_sum');
    });

    it('cannot repeat a reference', async () => {
      await saveTransaction();

      await expect(
        violatedConstraint(saveTransaction({ id: IDS.delivery })),
      ).resolves.toBe('transactions_reference_unique');
    });

    it('cannot point to a product that does not exist', async () => {
      await expect(
        violatedConstraint(saveTransaction({ productId: IDS.delivery })),
      ).resolves.toBe('transactions_product_id_fkey');
    });

    it('holds at most one stock reservation', async () => {
      await saveTransaction();
      await reservations.save(
        StockReservationMapper.toPersistence(
          StockReservation.restore(stockReservationProps()),
        ),
      );

      await expect(
        violatedConstraint(
          reservations.save(
            StockReservationMapper.toPersistence(
              StockReservation.restore(
                stockReservationProps({ id: IDS.delivery }),
              ),
            ),
          ),
        ),
      ).resolves.toBe('stock_reservations_transaction_id_unique');
    });
  });

  describe('product seed', () => {
    it('loads the catalogue and can run again without touching the stock', async () => {
      await expect(seedProducts(dataSource)).resolves.toBe(4);
      const [first] = await products.find({ order: { name: 'ASC' } });
      await products.update(first.id, { stock: 1, reservedStock: 1 });

      await seedProducts(dataSource);

      await expect(products.count()).resolves.toBe(4);
      await expect(products.findOneByOrFail({ id: first.id })).resolves.toEqual(
        expect.objectContaining({ stock: 1, reservedStock: 1 }),
      );
    });
  });
});
