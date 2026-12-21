import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useAppDispatch, useAppSelector } from '#/app/hooks'
import { selectCard } from '#/features/card/cardSlice'
import type { Product } from '#/features/products/productsSlice'
import { formatCop } from '#/shared/lib/money'
import { Button, Modal, Spinner } from '#/shared/ui'
import { CardBrandLogo } from './CardBrandLogo'
import {
  checkoutCancelled,
  detailsEditRequested,
  selectCheckout,
} from './checkoutSlice'
import { selectQuote } from './quoteSlice'
import { QUOTE_OUT_OF_STOCK_ERROR, loadQuote } from './quoteThunks'

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}

function Row({
  label,
  value,
  strong = false,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div
      className={
        strong
          ? 'flex items-baseline justify-between gap-4 border-t border-line pt-3 text-lg font-bold text-ink'
          : 'flex items-baseline justify-between gap-4 text-ink'
      }
    >
      <dt className={strong ? undefined : 'text-muted'}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

interface CheckoutSummaryProps {
  product: Product
  /** "Pay": wired by the payment step (F8). Without it, the button is off. */
  onPay?: () => void
}

/**
 * Screen 3: the summary, as the front layer of a backdrop over the product
 * page. The amounts come from the server; the card shows only its brand and
 * last four digits. From here the customer goes back to edit, or pays.
 */
export function CheckoutSummary({ product, onPay }: CheckoutSummaryProps) {
  const dispatch = useAppDispatch()
  const checkout = useAppSelector(selectCheckout)
  const card = useAppSelector(selectCard)
  const { status, quote, error } = useAppSelector(selectQuote)

  useEffect(() => {
    void dispatch(loadQuote(product.id, checkout.quantity))
  }, [dispatch, product.id, checkout.quantity])

  const ready =
    status === 'succeeded' &&
    quote?.productId === product.id &&
    quote.quantity === checkout.quantity
  const { customer, delivery } = checkout

  return (
    <Modal
      open
      title="Resumen de tu compra"
      onClose={() => dispatch(checkoutCancelled())}
      footer={
        <div className="flex flex-col gap-2">
          <Button
            size="lg"
            fullWidth
            disabled={!ready || !onPay}
            onClick={onPay}
          >
            {ready ? `Pagar ${formatCop(quote.amounts.totalInCents)}` : 'Pagar'}
          </Button>
          <Button
            variant="ghost"
            fullWidth
            onClick={() => dispatch(detailsEditRequested())}
          >
            Editar datos
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 rounded-control bg-canvas p-3">
          <img
            src={product.imageUrl}
            alt=""
            width={56}
            height={56}
            className="size-14 shrink-0 rounded-control object-cover"
          />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{product.name}</p>
            <p className="text-sm text-muted">
              {checkout.quantity} × {formatCop(product.priceInCents)}
            </p>
          </div>
        </div>

        <Block title="Total a pagar">
          {status === 'failed' ? (
            <div role="alert" className="flex flex-col items-start gap-3">
              <p className="text-sm text-danger">{error}</p>
              {error === QUOTE_OUT_OF_STOCK_ERROR ? (
                <Button
                  variant="secondary"
                  onClick={() => dispatch(checkoutCancelled())}
                >
                  Volver a los productos
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() =>
                    void dispatch(loadQuote(product.id, checkout.quantity))
                  }
                >
                  Reintentar
                </Button>
              )}
            </div>
          ) : ready ? (
            <dl className="flex flex-col gap-2">
              <Row
                label={`Producto (${quote.quantity} × ${formatCop(quote.unitPriceInCents)})`}
                value={formatCop(quote.amounts.productAmountInCents)}
              />
              <Row
                label="Tarifa base"
                value={formatCop(quote.amounts.baseFeeInCents)}
              />
              <Row
                label="Envío"
                value={formatCop(quote.amounts.deliveryFeeInCents)}
              />
              <Row
                label="Total"
                value={formatCop(quote.amounts.totalInCents)}
                strong
              />
            </dl>
          ) : (
            <Spinner label="Calculando el total" className="text-primary" />
          )}
        </Block>

        <Block title="Pago">
          <p className="flex flex-wrap items-center gap-2 text-ink">
            <CardBrandLogo brand={card.brand} />
            <span className="tabular-nums">•••• {card.lastFour}</span>
            <span className="text-muted">
              ·{' '}
              {card.installments === 1
                ? '1 cuota'
                : `${card.installments} cuotas`}
            </span>
          </p>
        </Block>

        {customer && delivery && (
          <Block title="Entrega">
            <address className="flex flex-col text-ink not-italic">
              <span className="font-medium">{customer.fullName}</span>
              <span>{delivery.address}</span>
              <span>
                {delivery.city}, {delivery.region}
                {delivery.postalCode ? ` · ${delivery.postalCode}` : ''}
              </span>
              <span className="text-muted">
                {customer.email} · {customer.phone}
              </span>
            </address>
          </Block>
        )}
      </div>
    </Modal>
  )
}
