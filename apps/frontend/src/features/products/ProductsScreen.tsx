import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '#/app/hooks'
import { selectHasCardToken } from '#/features/card/cardSlice'
import { PaymentResult } from '#/features/transaction/PaymentResult'
import {
  payPurchase,
  resumePayment,
} from '#/features/transaction/paymentThunks'
import {
  selectIsPaymentInFlight,
  selectTransaction,
} from '#/features/transaction/transactionSlice'
import { CheckoutDetailsModal } from '#/features/checkout/CheckoutDetailsModal'
import { CheckoutSummary } from '#/features/checkout/CheckoutSummary'
import {
  checkoutCancelled,
  checkoutReset,
  checkoutStarted,
  detailsEditRequested,
  selectCheckout,
} from '#/features/checkout/checkoutSlice'
import { Button, Spinner } from '#/shared/ui'
import { ProductCard } from './ProductCard'
import { loadProducts } from './productsThunks'
import {
  selectProductById,
  selectProducts,
  selectProductsError,
  selectProductsStatus,
} from './productsSlice'
import type { Product } from './productsSlice'

const GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3'

/**
 * Screens 1 and 5: the catalog, with its stock, ready to pay. The checkout
 * (2 and 3) and the result (4) open over it.
 */
export function ProductsScreen() {
  const dispatch = useAppDispatch()
  const products = useAppSelector(selectProducts)
  const status = useAppSelector(selectProductsStatus)
  const error = useAppSelector(selectProductsError)

  const checkout = useAppSelector(selectCheckout)
  const selected = useAppSelector((state) =>
    selectProductById(state, checkout.productId),
  )
  const hasCardToken = useAppSelector(selectHasCardToken)
  const paymentInFlight = useAppSelector(selectIsPaymentInFlight)
  const transaction = useAppSelector(selectTransaction)

  // Always fresh on arrival: the stock may have changed since the last visit.
  useEffect(() => {
    void dispatch(loadProducts())
  }, [dispatch])

  // A checkout restored after a refresh whose product is gone is closed.
  const inCheckout = checkout.step === 'details' || checkout.step === 'summary'
  const orphaned = inCheckout && status === 'succeeded' && !selected
  useEffect(() => {
    if (orphaned) dispatch(checkoutCancelled())
  }, [orphaned, dispatch])

  // The card token lives only in memory: after a refresh on the summary, the
  // form asks for the card again (the customer and delivery are kept). Not
  // once the payment was sent: then its status is followed instead.
  const cardLost =
    checkout.step === 'summary' && !hasCardToken && !paymentInFlight
  useEffect(() => {
    if (cardLost) dispatch(detailsEditRequested())
  }, [cardLost, dispatch])

  // A result restored without its transaction has nothing to show.
  const resultLost = checkout.step === 'result' && !transaction
  useEffect(() => {
    if (resultLost) dispatch(checkoutReset())
  }, [resultLost, dispatch])

  // A payment sent before a refresh is followed until it is final.
  useEffect(() => {
    if (paymentInFlight) void dispatch(resumePayment())
  }, [paymentInFlight, dispatch])

  const pay = (product: Product) =>
    dispatch(checkoutStarted({ productId: product.id, quantity: 1 }))

  return (
    <section aria-labelledby="products-title" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1
          id="products-title"
          className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          Productos
        </h1>
        <p className="text-muted">Elige un producto y págalo con tarjeta.</p>
      </header>

      {status === 'failed' ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-card border border-danger/30 bg-danger-soft p-4 sm:p-5"
        >
          <p className="font-medium text-danger">{error}</p>
          <Button
            variant="secondary"
            onClick={() => void dispatch(loadProducts())}
          >
            Reintentar
          </Button>
        </div>
      ) : products.length === 0 && status !== 'succeeded' ? (
        <div className="flex flex-col gap-4" aria-busy="true">
          <Spinner label="Cargando productos" className="text-primary" />
          <ul className={GRID} aria-hidden="true">
            {[0, 1, 2].map((key) => (
              <li
                key={key}
                className="overflow-hidden rounded-card border border-line bg-surface"
              >
                <div className="aspect-[4/3] w-full bg-line motion-safe:animate-pulse sm:aspect-square" />
                <div className="flex flex-col gap-3 p-4">
                  <div className="h-5 w-2/3 rounded bg-line" />
                  <div className="h-4 w-full rounded bg-line" />
                  <div className="h-12 w-full rounded-control bg-line" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : products.length === 0 ? (
        <p className="rounded-card border border-line bg-surface p-5 text-muted">
          No hay productos a la venta por ahora.
        </p>
      ) : (
        <ul className={GRID}>
          {products.map((product, index) => (
            <li key={product.id} className="flex min-w-0">
              <ProductCard
                product={product}
                onPay={pay}
                priority={index === 0}
              />
            </li>
          ))}
        </ul>
      )}

      {checkout.step === 'details' && selected && (
        <CheckoutDetailsModal product={selected} />
      )}
      {checkout.step === 'summary' && selected && !cardLost && (
        <CheckoutSummary
          product={selected}
          onPay={() => void dispatch(payPurchase())}
          onCheckAgain={() => void dispatch(resumePayment())}
        />
      )}
      {checkout.step === 'result' && transaction && (
        <PaymentResult
          transaction={transaction}
          product={selected ?? undefined}
        />
      )}
    </section>
  )
}
