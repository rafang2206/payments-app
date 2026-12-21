import type { Product } from '../../src/features/products/productsSlice'
import type {
  Customer,
  Delivery,
} from '../../src/features/checkout/checkoutSlice'
import type { Transaction } from '../../src/features/transaction/transactionSlice'

/** Fake domain data shared by tests. */
export const aProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'prod-1',
  name: 'Wireless headphones',
  description: 'Over-ear, noise cancelling.',
  priceInCents: 25_000_000,
  availableStock: 5,
  imageUrl: '/products/wireless-headphones.webp',
  ...overrides,
})

export const aCustomer = (overrides: Partial<Customer> = {}): Customer => ({
  fullName: 'Ana Pérez',
  email: 'ana@example.test',
  phone: '3001234567',
  ...overrides,
})

export const aDelivery = (overrides: Partial<Delivery> = {}): Delivery => ({
  address: 'Calle 1 # 2-3',
  city: 'Medellín',
  region: 'Antioquia',
  postalCode: '050001',
  ...overrides,
})

export const aTransaction = (
  overrides: Partial<Transaction> = {},
): Transaction => ({
  id: 'txn-1',
  reference: 'REF-0001',
  status: 'PENDING',
  amounts: {
    productInCents: 25_000_000,
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 26_300_000,
  },
  ...overrides,
})
