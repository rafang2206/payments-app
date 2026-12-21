import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { RootState } from '#/app/store'
import { formatCop } from '#/shared/lib/money'
import { mockFetch } from '../../../test/fixtures/fetch'
import { renderWithStore } from '../../../test/fixtures/render'
import {
  aCustomer,
  aDelivery,
  aProduct,
  aQuote,
  aTokenizedCard,
  aTransaction,
} from '../../../test/fixtures/state'
import { CheckoutSummary } from './CheckoutSummary'
import { initialCheckoutState } from './checkoutSlice'
import { QUOTE_OUT_OF_STOCK_ERROR } from './quoteThunks'

const quote = aQuote({
  quantity: 2,
  amounts: {
    productAmountInCents: 50_000_000,
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 51_300_000,
  },
})

const open = (
  onPay?: () => void,
  extra: Partial<RootState> = {},
  onCheckAgain?: () => void,
) =>
  renderWithStore(
    <CheckoutSummary
      product={aProduct()}
      onPay={onPay}
      onCheckAgain={onCheckAgain}
    />,
    {
      checkout: {
        ...initialCheckoutState,
        step: 'summary',
        productId: 'prod-1',
        quantity: 2,
        customer: aCustomer(),
        delivery: aDelivery(),
      },
      card: aTokenizedCard(),
      ...extra,
    },
  )

/** The total as the screen reads it: Testing Library collapses its NBSP. */
const totalText = formatCop(51_300_000).replace(/\s/g, ' ')

const payButton = () => screen.getByRole('button', { name: /^Pagar/ })

describe('CheckoutSummary', () => {
  it('shows the breakdown from the server and the total on the pay button', async () => {
    const fetch = mockFetch({ body: quote })
    open(jest.fn())

    expect(screen.getByRole('status')).toHaveTextContent('Calculando el total')
    expect(payButton()).toBeDisabled()

    expect(
      await screen.findByText(totalText, { selector: 'dd' }),
    ).toBeInTheDocument()
    const terms = screen.getAllByRole('term').map((t) => t.textContent)
    const values = screen.getAllByRole('definition').map((d) => d.textContent)
    expect(terms).toEqual([
      `Producto (2 × ${formatCop(25_000_000)})`,
      'Tarifa base',
      'Envío',
      'Total',
    ])
    expect(values).toEqual([
      formatCop(50_000_000),
      formatCop(300_000),
      formatCop(1_000_000),
      formatCop(51_300_000),
    ])
    expect(
      screen.getByRole('button', { name: `Pagar ${formatCop(51_300_000)}` }),
    ).toBeEnabled()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('shows the card brand, last four digits and installments, and the delivery', async () => {
    mockFetch({ body: quote })
    open()

    expect(screen.getByRole('img', { name: 'VISA' })).toBeInTheDocument()
    expect(screen.getByText('•••• 4242')).toBeInTheDocument()
    expect(screen.getByText(/3 cuotas/)).toBeInTheDocument()
    expect(screen.getByText('Calle 1 # 2-3')).toBeInTheDocument()
    expect(screen.getByText('Medellín, Antioquia · 050001')).toBeInTheDocument()
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/4242 4242|tok_test/)
    await screen.findByText(totalText, { selector: 'dd' })
  })

  it('pays through onPay', async () => {
    mockFetch({ body: quote })
    const onPay = jest.fn()
    open(onPay)

    await userEvent.click(
      await screen.findByRole('button', {
        name: `Pagar ${formatCop(51_300_000)}`,
      }),
    )

    expect(onPay).toHaveBeenCalledTimes(1)
  })

  it('keeps pay off until the payment step provides it', async () => {
    mockFetch({ body: quote })
    open()

    await screen.findByText(totalText, { selector: 'dd' })
    expect(payButton()).toBeDisabled()
  })

  it('goes back to edit the details', async () => {
    mockFetch({ body: quote })
    const { store } = open()

    await userEvent.click(screen.getByRole('button', { name: 'Editar datos' }))

    expect(store.getState().checkout.step).toBe('details')
    expect(store.getState().checkout.customer).toEqual(aCustomer())
  })

  it('closes back to the products', async () => {
    mockFetch({ body: quote })
    const { store } = open()

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))

    expect(store.getState().checkout.step).toBe('product')
  })

  it('retries a failed quote', async () => {
    mockFetch({ reject: true }, { body: quote })
    open(jest.fn())

    const alert = await screen.findByRole('alert')
    await userEvent.click(
      within(alert).getByRole('button', { name: 'Reintentar' }),
    )

    expect(
      await screen.findByRole('button', {
        name: `Pagar ${formatCop(51_300_000)}`,
      }),
    ).toBeEnabled()
  })

  it('sends the customer back to the products when the stock ran out', async () => {
    mockFetch({
      status: 409,
      body: { statusCode: 409, code: 'INSUFFICIENT_STOCK', message: 'x' },
    })
    const { store } = open(jest.fn())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(QUOTE_OUT_OF_STOCK_ERROR)
    expect(payButton()).toBeDisabled()

    await userEvent.click(
      within(alert).getByRole('button', { name: 'Volver a los productos' }),
    )

    expect(store.getState().checkout.step).toBe('product')
  })

  it('locks the summary while paying', async () => {
    mockFetch({ body: quote })
    open(jest.fn(), { payment: { status: 'processing', error: null } })

    const busy = await screen.findByRole('button', { name: 'Procesando pago…' })
    expect(busy).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: 'Editar datos' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Cerrar' }),
    ).not.toBeInTheDocument()
  })

  it('stays locked for a payment sent and not final, showing the card used', async () => {
    mockFetch({ body: quote })
    open(jest.fn(), {
      card: { ...aTokenizedCard(), token: null, acceptanceToken: null },
      transaction: { current: aTransaction({ paymentSent: true }) },
    })

    expect(
      await screen.findByRole('button', { name: 'Procesando pago…' }),
    ).toBeDisabled()
    expect(screen.getByText('•••• 4242')).toBeInTheDocument()
  })

  it('explains a failed payment and lets the customer try again', async () => {
    mockFetch({ body: quote })
    const onPay = jest.fn()
    open(onPay, { payment: { status: 'failed', error: 'Sin unidades' } })

    expect(screen.getByRole('alert')).toHaveTextContent('Sin unidades')
    await userEvent.click(
      await screen.findByRole('button', {
        name: `Pagar ${formatCop(51_300_000)}`,
      }),
    )
    expect(onPay).toHaveBeenCalled()
  })

  it('offers to check again a payment that is taking long', async () => {
    mockFetch({ body: quote })
    const onCheckAgain = jest.fn()
    open(
      jest.fn(),
      {
        payment: { status: 'stalled', error: null },
        transaction: { current: aTransaction({ paymentSent: true }) },
      },
      onCheckAgain,
    )

    expect(
      screen.getByText(/Tu pago sigue en proceso con la pasarela/),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /^Pagar/ }),
    ).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Consultar de nuevo' }),
    )
    expect(onCheckAgain).toHaveBeenCalled()
  })

  it('hides the card block when there is no card to show', () => {
    mockFetch({ body: quote })
    open(jest.fn(), { card: { ...aTokenizedCard(), lastFour: null } })

    expect(screen.queryByText(/••••/)).not.toBeInTheDocument()
  })
})
