import type { Product } from '../../src/features/products/productsSlice'
import type {
  Customer,
  Delivery,
} from '../../src/features/checkout/checkoutSlice'
import { purchaseKeyOf } from '../../src/features/transaction/transactionSlice'
import type { Transaction } from '../../src/features/transaction/transactionSlice'
import type { CardState } from '../../src/features/card/cardSlice'
import type { PurchaseQuote } from '../../src/features/checkout/quoteApi'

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
  statusMessage: null,
  paymentSent: false,
  purchaseKey: purchaseKeyOf({
    productId: 'prod-1',
    quantity: 1,
    customer: aCustomer(),
    delivery: aDelivery(),
  }),
  amounts: {
    productInCents: 25_000_000,
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 26_300_000,
  },
  ...overrides,
})

/** The server's quote for one `aProduct()`, with the test fees. */
export const aQuote = (
  overrides: Partial<PurchaseQuote> = {},
): PurchaseQuote => ({
  productId: 'prod-1',
  quantity: 1,
  unitPriceInCents: 25_000_000,
  amounts: {
    productAmountInCents: 25_000_000,
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 26_300_000,
  },
  ...overrides,
})

/** A tokenized card, as the card slice keeps it in memory. */
export const aTokenizedCard = (
  overrides: Partial<CardState> = {},
): CardState => ({
  token: 'tok_test_1',
  brand: 'VISA',
  lastFour: '4242',
  installments: 3,
  acceptanceToken: 'acceptance-token-fake',
  personalDataAuthToken: 'personal-data-token-fake',
  ...overrides,
})

/** `POST /transactions` as the backend answers it. */
export const aTransactionBody = (overrides: object = {}) => ({
  id: 'txn-1',
  reference: 'REF-0001',
  status: 'PENDING',
  statusMessage: null,
  productId: 'prod-1',
  customerId: 'cust-1',
  quantity: 1,
  currency: 'COP',
  amounts: {
    productAmountInCents: 25_000_000,
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 26_300_000,
  },
  paymentSent: false,
  reservationExpiresAt: '2026-12-21T12:15:00.000Z',
  delivery: {},
  ...overrides,
})
