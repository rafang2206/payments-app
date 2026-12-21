import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useAppDispatch, useAppSelector } from '#/app/hooks'
import { selectCard } from '#/features/card/cardSlice'
import { CardBrandLogo } from '#/features/checkout/CardBrandLogo'
import { selectCheckout } from '#/features/checkout/checkoutSlice'
import type { Product } from '#/features/products/productsSlice'
import { cn } from '#/shared/lib/cn'
import { formatCop } from '#/shared/lib/money'
import { Badge, Button, Modal } from '#/shared/ui'
import type { BadgeTone } from '#/shared/ui'
import { finishPurchase } from './paymentThunks'
import type { Transaction, TransactionStatus } from './transactionSlice'

interface Outcome {
  title: string
  badge: string
  tone: BadgeTone
  message: string
}

const OUTCOMES: Record<TransactionStatus, Outcome> = {
  APPROVED: {
    title: 'Pago aprobado',
    badge: 'Aprobado',
    tone: 'success',
    message: 'Tu compra quedó confirmada. Te enviaremos el pedido.',
  },
  DECLINED: {
    title: 'Pago rechazado',
    badge: 'Rechazado',
    tone: 'danger',
    message: 'No se hizo ningún cobro. Puedes intentarlo con otra tarjeta.',
  },
  ERROR: {
    title: 'No se pudo completar el pago',
    badge: 'Error',
    tone: 'danger',
    message: 'No se hizo ningún cobro. Inténtalo de nuevo más tarde.',
  },
  VOIDED: {
    title: 'Pago anulado',
    badge: 'Anulado',
    tone: 'warning',
    message: 'El pago se anuló y no se hizo ningún cobro.',
  },
  PENDING: {
    title: 'Pago en proceso',
    badge: 'En proceso',
    tone: 'info',
    message: 'La pasarela aún no confirma el pago. No vuelvas a pagar.',
  },
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 font-medium text-ink wrap-anywhere sm:text-right">
        {children}
      </dd>
    </div>
  )
}

function StatusIcon({ approved }: { approved: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-16 items-center justify-center rounded-full',
        approved
          ? 'bg-success-soft text-success'
          : 'bg-danger-soft text-danger',
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-8"
      >
        {approved ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        ) : (
          <path d="M7 7l10 10M17 7L7 17" />
        )}
      </svg>
    </span>
  )
}

interface PaymentResultProps {
  transaction: Transaction
  /** The product bought, when it is still in the catalog. */
  product?: Product
}

/**
 * Screen 4: the final status of the payment, with its number, reference and
 * amount. "Back to the products" ends the flow and shows the updated stock.
 */
export function PaymentResult({ transaction, product }: PaymentResultProps) {
  const dispatch = useAppDispatch()
  const { quantity, delivery } = useAppSelector(selectCheckout)
  const card = useAppSelector(selectCard)
  const back = useRef<HTMLButtonElement>(null)

  const outcome = OUTCOMES[transaction.status]
  const approved = transaction.status === 'APPROVED'
  const finish = () => void dispatch(finishPurchase())

  return (
    <Modal
      open
      title={outcome.title}
      onClose={finish}
      initialFocus={back}
      footer={
        <Button ref={back} size="lg" fullWidth onClick={finish}>
          Volver a los productos
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <StatusIcon approved={approved} />
          <Badge tone={outcome.tone}>{outcome.badge}</Badge>
          <p className="text-ink">{outcome.message}</p>
          {!approved && transaction.statusMessage && (
            <p className="text-sm text-muted">
              Motivo: {transaction.statusMessage}
            </p>
          )}
        </div>

        <dl className="flex flex-col gap-3 rounded-card border border-line p-4">
          <Row label={approved ? 'Total pagado' : 'Total'}>
            <span className="tabular-nums">
              {formatCop(transaction.amounts.totalInCents)}
            </span>
          </Row>
          <Row label="Referencia">{transaction.reference}</Row>
          <Row label="Número de transacción">
            <span className="font-mono text-sm">{transaction.id}</span>
          </Row>
          {product && (
            <Row label="Producto">
              {quantity} × {product.name}
            </Row>
          )}
          {card.brand && card.lastFour && (
            <Row label="Tarjeta">
              <span className="inline-flex items-center gap-2">
                <CardBrandLogo brand={card.brand} />
                •••• {card.lastFour}
              </span>
            </Row>
          )}
          {approved && delivery && (
            <Row label="Entrega">
              {delivery.address}, {delivery.city}
            </Row>
          )}
        </dl>
      </div>
    </Modal>
  )
}
