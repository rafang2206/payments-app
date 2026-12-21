import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { initialCheckoutState } from '#/features/checkout/checkoutSlice'
import type { RootState } from '#/app/store'
import { formatCop } from '#/shared/lib/money'
import { mockFetch } from '../../../test/fixtures/fetch'
import { renderWithStore } from '../../../test/fixtures/render'
import {
  aCustomer,
  aDelivery,
  aProduct,
  aTokenizedCard,
  aTransaction,
} from '../../../test/fixtures/state'
import { PaymentResult } from './PaymentResult'
import type { Transaction } from './transactionSlice'

const total = formatCop(26_300_000).replace(/\s/g, ' ')

const show = (
  transaction: Transaction,
  extra: Partial<RootState> = {},
  withProduct = true,
) =>
  renderWithStore(
    <PaymentResult
      transaction={transaction}
      product={withProduct ? aProduct() : undefined}
    />,
    {
      checkout: {
        ...initialCheckoutState,
        step: 'result',
        productId: 'prod-1',
        quantity: 1,
        customer: aCustomer(),
        delivery: aDelivery(),
      },
      transaction: { current: transaction },
      card: { ...aTokenizedCard(), token: null },
      ...extra,
    },
  )

describe('PaymentResult', () => {
  it('confirms an approved payment with its number, reference and amount', () => {
    show(aTransaction({ status: 'APPROVED', paymentSent: true }))

    expect(
      screen.getByRole('dialog', { name: 'Pago aprobado' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Aprobado')).toBeInTheDocument()
    expect(screen.getByText('Total pagado').nextSibling).toHaveTextContent(
      total,
    )
    expect(screen.getByText('REF-0001')).toBeInTheDocument()
    expect(screen.getByText('txn-1')).toBeInTheDocument()
    expect(screen.getByText('1 × Wireless headphones')).toBeInTheDocument()
    expect(screen.getByText('•••• 4242', { exact: false })).toBeInTheDocument()
    expect(screen.getByText(/Entrega/).nextSibling).toHaveTextContent(
      aDelivery().city,
    )
    expect(
      screen.getByRole('button', { name: 'Volver a los productos' }),
    ).toHaveFocus()
  })

  it('explains a declined payment with the gateway reason', () => {
    show(
      aTransaction({
        status: 'DECLINED',
        statusMessage: 'Fondos insuficientes',
        paymentSent: true,
      }),
    )

    expect(
      screen.getByRole('dialog', { name: 'Pago rechazado' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Motivo: Fondos insuficientes')).toBeInTheDocument()
    expect(screen.getByText('Total')).toBeInTheDocument()
    expect(screen.queryByText('Entrega')).not.toBeInTheDocument()
  })

  it.each([
    ['ERROR', 'No se pudo completar el pago'],
    ['VOIDED', 'Pago anulado'],
    ['PENDING', 'Pago en proceso'],
  ] as const)('names the %s status', (status, title) => {
    show(aTransaction({ status }))

    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument()
    expect(screen.queryByText(/Motivo/)).not.toBeInTheDocument()
  })

  it('shows what it still has after a refresh: no product or card', () => {
    show(
      aTransaction({ status: 'APPROVED' }),
      {
        card: { ...aTokenizedCard(), token: null, brand: null, lastFour: null },
      },
      false,
    )

    expect(screen.getByText('REF-0001')).toBeInTheDocument()
    expect(screen.queryByText('Producto')).not.toBeInTheDocument()
    expect(screen.queryByText('Tarjeta')).not.toBeInTheDocument()
  })

  it.each([
    ['the button', 'Volver a los productos'],
    ['the close button', 'Cerrar'],
  ])('ends the flow and reloads the stock with %s', async (_, name) => {
    const fetch = mockFetch({ body: [aProduct({ availableStock: 4 })] })
    const { store } = show(aTransaction({ status: 'APPROVED' }))

    await userEvent.click(screen.getByRole('button', { name }))

    await waitFor(() =>
      expect(store.getState().products.items[0]?.availableStock).toBe(4),
    )
    expect(fetch).toHaveBeenCalledTimes(1)
    const state = store.getState()
    expect(state.checkout).toEqual(initialCheckoutState)
    expect(state.transaction.current).toBeNull()
    expect(state.card.lastFour).toBeNull()
  })
})
