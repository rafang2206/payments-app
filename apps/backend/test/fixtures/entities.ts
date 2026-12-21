import type { CustomerProps } from '../../src/modules/customers/domain/customer';
import type { DeliveryProps } from '../../src/modules/deliveries/domain/delivery';
import type { ProductProps } from '../../src/modules/products/domain/product';
import type { StockReservationProps } from '../../src/modules/products/domain/stock-reservation';
import type { TransactionProps } from '../../src/modules/transactions/domain/transaction';

/**
 * Valid props for each entity, with fixed ids and dates so that tests are
 * deterministic. Override only what a test is about.
 */

export const CREATED_AT = new Date('2026-01-15T10:00:00.000Z');
export const UPDATED_AT = new Date('2026-01-15T10:05:00.000Z');

export const IDS = {
  product: '0b0e4c1e-8d4a-4c55-9d67-1f6b6c2f1a01',
  reservation: '6a1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d',
  customer: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  transaction: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  delivery: '9b2d3c4e-5f60-4718-8a9b-0c1d2e3f4a5b',
} as const;

export const productProps = (
  overrides: Partial<ProductProps> = {},
): ProductProps => ({
  id: IDS.product,
  name: 'Lámpara de escritorio',
  description: 'Lámpara LED con brazo articulado.',
  priceInCents: 12_990_000,
  stock: 10,
  reservedStock: 2,
  imageUrl: '/products/desk-lamp.webp',
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
  ...overrides,
});

export const stockReservationProps = (
  overrides: Partial<StockReservationProps> = {},
): StockReservationProps => ({
  id: IDS.reservation,
  productId: IDS.product,
  transactionId: IDS.transaction,
  quantity: 2,
  status: 'ACTIVE',
  expiresAt: new Date('2026-01-15T10:15:00.000Z'),
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
  ...overrides,
});

export const customerProps = (
  overrides: Partial<CustomerProps> = {},
): CustomerProps => ({
  id: IDS.customer,
  fullName: 'Ana Gómez',
  email: 'ana.gomez@example.com',
  phone: '+573001234567',
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
  ...overrides,
});

export const transactionProps = (
  overrides: Partial<TransactionProps> = {},
): TransactionProps => ({
  id: IDS.transaction,
  reference: 'TX-20260115-0001',
  status: 'PENDING',
  quantity: 2,
  productAmountInCents: 25_980_000,
  baseFeeInCents: 300_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 27_280_000,
  externalId: null,
  paymentRequestedAt: null,
  statusMessage: null,
  customerId: IDS.customer,
  productId: IDS.product,
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
  ...overrides,
});

export const deliveryProps = (
  overrides: Partial<DeliveryProps> = {},
): DeliveryProps => ({
  id: IDS.delivery,
  transactionId: IDS.transaction,
  address: 'Calle 10 # 43A-30, apto 501',
  city: 'Medellín',
  region: 'Antioquia',
  postalCode: '050021',
  status: 'PENDING',
  createdAt: CREATED_AT,
  updatedAt: UPDATED_AT,
  ...overrides,
});
