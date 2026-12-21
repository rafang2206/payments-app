import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { useAppDispatch, useAppSelector } from '#/app/hooks'
import type { Product } from '#/features/products/productsSlice'
import {
  detectBrand,
  digitsOnly,
  formatCardNumber,
  formatExpiry,
} from '#/shared/lib/card'
import { formatCop } from '#/shared/lib/money'
import { Button, Input, Modal, Select } from '#/shared/ui'
import { CardBrandLogo } from './CardBrandLogo'
import {
  checkoutCancelled,
  detailsSubmitted,
  selectCheckout,
} from './checkoutSlice'
import {
  INSTALLMENTS,
  initialDetails,
  toCheckoutDetails,
  validateDetails,
} from './detailsForm'
import type { DetailsField, DetailsValues } from './detailsForm'

const FORM_ID = 'checkout-details'

/** Reformats a value as it is typed, for the fields that have a format. */
const FORMATS: Partial<Record<DetailsField, (value: string) => string>> = {
  cardNumber: formatCardNumber,
  expiry: formatExpiry,
  cvc: (value) => digitsOnly(value).slice(0, 3),
}

const INSTALLMENT_OPTIONS = INSTALLMENTS.map((n) => ({
  value: String(n),
  label: n === 1 ? '1 cuota' : `${n} cuotas`,
}))

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="mb-4 text-sm font-semibold tracking-wide text-muted uppercase">
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

/**
 * Screen 2: card, customer and delivery details. The card fields stay in
 * this component's state and are gone when it closes; the customer and
 * delivery go to the store, so they survive a refresh.
 */
export function CheckoutDetailsModal({ product }: { product: Product }) {
  const dispatch = useAppDispatch()
  const { customer, delivery, quantity } = useAppSelector(selectCheckout)
  const [values, setValues] = useState(() => initialDetails(customer, delivery))
  // Errors show once a field was left, or after trying to continue.
  const [touched, setTouched] = useState<Set<DetailsField>>(() => new Set())
  const cardNumberRef = useRef<HTMLInputElement>(null)

  const errors = useMemo(() => validateDetails(values, new Date()), [values])
  const valid = Object.keys(errors).length === 0
  const brand = detectBrand(values.cardNumber)

  const touch = (name: DetailsField) =>
    setTouched((current) => new Set(current).add(name))

  const field = (name: DetailsField) => ({
    name,
    value: values[name],
    error: touched.has(name) ? errors[name] : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const raw = event.target.value
      const format = FORMATS[name]
      setValues((current: DetailsValues) => ({
        ...current,
        [name]: format ? format(raw) : raw,
      }))
    },
    onBlur: () => touch(name),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    // The button is disabled meanwhile; this only guards other submits.
    if (!valid) return
    dispatch(detailsSubmitted(toCheckoutDetails(values)))
  }

  return (
    <Modal
      open
      title="Datos de pago y entrega"
      onClose={() => dispatch(checkoutCancelled())}
      initialFocus={cardNumberRef}
      footer={
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            form={FORM_ID}
            size="lg"
            fullWidth
            disabled={!valid}
          >
            Continuar
          </Button>
          {!valid && (
            <p className="text-center text-xs text-muted">
              Completa los datos para continuar.
            </p>
          )}
        </div>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-8"
      >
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
            <p className="text-sm text-muted tabular-nums">
              {quantity} × {formatCop(product.priceInCents)}
            </p>
          </div>
        </div>

        <Section title="Tarjeta de crédito">
          <Input
            {...field('cardNumber')}
            ref={cardNumberRef}
            label="Número de tarjeta"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="0000 0000 0000 0000"
            trailing={<CardBrandLogo brand={brand} />}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              {...field('expiry')}
              label="Vencimiento"
              inputMode="numeric"
              autoComplete="cc-exp"
              placeholder="MM/AA"
            />
            <Input
              {...field('cvc')}
              label="CVC"
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder="123"
            />
          </div>
          <Input
            {...field('holder')}
            label="Nombre en la tarjeta"
            autoComplete="cc-name"
            autoCapitalize="characters"
          />
          <Select
            {...field('installments')}
            label="Cuotas"
            options={INSTALLMENT_OPTIONS}
          />
        </Section>

        <Section title="Tus datos">
          <Input
            {...field('fullName')}
            label="Nombre completo"
            autoComplete="name"
          />
          <Input
            {...field('email')}
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
          />
          <Input
            {...field('phone')}
            label="Teléfono"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="300 123 4567"
          />
        </Section>

        <Section title="Entrega">
          <Input
            {...field('address')}
            label="Dirección"
            autoComplete="street-address"
            placeholder="Calle 10 # 43-12, apto 301"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              {...field('city')}
              label="Ciudad"
              autoComplete="address-level2"
            />
            <Input
              {...field('region')}
              label="Departamento"
              autoComplete="address-level1"
            />
          </div>
          <Input
            {...field('postalCode')}
            label="Código postal (opcional)"
            inputMode="numeric"
            autoComplete="postal-code"
          />
        </Section>
      </form>
    </Modal>
  )
}
