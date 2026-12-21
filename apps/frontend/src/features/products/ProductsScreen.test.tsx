import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockFetch } from '../../../test/fixtures/fetch'
import { renderWithStore } from '../../../test/fixtures/render'
import {
  aCustomer,
  aDelivery,
  aProduct,
  aQuote,
  aTokenizedCard,
  aTransaction,
  aTransactionBody,
} from '../../../test/fixtures/state'
import { ProductsScreen } from './ProductsScreen'
import { PRODUCTS_LOAD_ERROR } from './productsThunks'
import { initialCheckoutState } from '#/features/checkout/checkoutSlice'

const catalog = [
  aProduct(),
  aProduct({ id: 'prod-2', name: 'Desk lamp', availableStock: 0 }),
]

describe('ProductsScreen', () => {
  it('announces the load, then lists the catalog', async () => {
    mockFetch({ body: catalog })
    renderWithStore(<ProductsScreen />)

    expect(screen.getByRole('status')).toHaveTextContent('Cargando productos')
    expect(
      await screen.findByRole('article', { name: 'Wireless headphones' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('article', { name: 'Desk lamp' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('refreshes a catalog it already had, showing it meanwhile', async () => {
    mockFetch({ body: [aProduct({ availableStock: 2 })] })
    renderWithStore(<ProductsScreen />, {
      products: { items: [aProduct()], status: 'succeeded', error: null },
    })

    expect(screen.getByText('5 disponibles')).toBeInTheDocument()
    expect(await screen.findByText('Últimas 2 unidades')).toBeInTheDocument()
  })

  it('opens the checkout of the chosen product', async () => {
    mockFetch({ body: catalog })
    const { store } = renderWithStore(<ProductsScreen />)
    const card = await screen.findByRole('article', {
      name: 'Wireless headphones',
    })

    await userEvent.click(
      within(card).getByRole('button', {
        name: 'Pagar con tarjeta de crédito',
      }),
    )

    expect(store.getState().checkout).toMatchObject({
      step: 'details',
      productId: 'prod-1',
      quantity: 1,
    })
  })

  it('opens the details modal for the chosen product', async () => {
    mockFetch({ body: catalog })
    renderWithStore(<ProductsScreen />)
    const card = await screen.findByRole('article', {
      name: 'Wireless headphones',
    })

    await userEvent.click(
      within(card).getByRole('button', {
        name: 'Pagar con tarjeta de crédito',
      }),
    )

    expect(
      screen.getByRole('dialog', { name: 'Datos de pago y entrega' }),
    ).toHaveTextContent('Wireless headphones')
  })

  it('closes a restored checkout whose product is gone', async () => {
    mockFetch({ body: catalog })
    const { store } = renderWithStore(<ProductsScreen />, {
      checkout: {
        ...initialCheckoutState,
        step: 'details',
        productId: 'prod-gone',
      },
    })

    expect(
      await screen.findByRole('article', { name: 'Wireless headphones' }),
    ).toBeInTheDocument()
    expect(store.getState().checkout.step).toBe('product')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the summary over the products once the card is tokenized', async () => {
    mockFetch({ body: catalog }, { body: aQuote() })
    renderWithStore(<ProductsScreen />, {
      checkout: {
        ...initialCheckoutState,
        step: 'summary',
        productId: 'prod-1',
        customer: aCustomer(),
        delivery: aDelivery(),
      },
      card: aTokenizedCard(),
    })

    expect(
      await screen.findByRole('dialog', { name: 'Resumen de tu compra' }),
    ).toBeInTheDocument()
  })

  it('asks for the card again when a refresh lost it on the summary', async () => {
    mockFetch({ body: catalog })
    const { store } = renderWithStore(<ProductsScreen />, {
      checkout: {
        ...initialCheckoutState,
        step: 'summary',
        productId: 'prod-1',
        customer: aCustomer(),
        delivery: aDelivery(),
      },
    })

    expect(
      await screen.findByRole('dialog', { name: 'Datos de pago y entrega' }),
    ).toBeInTheDocument()
    expect(store.getState().checkout.step).toBe('details')
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Pérez')
  })

  it('closes a restored summary whose product is gone', async () => {
    mockFetch({ body: catalog })
    const { store } = renderWithStore(<ProductsScreen />, {
      checkout: { ...initialCheckoutState, step: 'summary', productId: 'x' },
      card: aTokenizedCard(),
    })

    expect(
      await screen.findByRole('article', { name: 'Wireless headphones' }),
    ).toBeInTheDocument()
    expect(store.getState().checkout.step).toBe('product')
  })

  it('shows the result over the catalog', async () => {
    mockFetch({ body: catalog })
    renderWithStore(<ProductsScreen />, {
      checkout: {
        ...initialCheckoutState,
        step: 'result',
        productId: 'prod-1',
      },
      transaction: {
        current: aTransaction({ status: 'APPROVED', paymentSent: true }),
      },
    })

    expect(
      await screen.findByRole('dialog', { name: 'Pago aprobado' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('1 × Wireless headphones'),
    ).toBeInTheDocument()
  })

  it('closes a restored result that lost its transaction', async () => {
    mockFetch({ body: catalog })
    const { store } = renderWithStore(<ProductsScreen />, {
      checkout: {
        ...initialCheckoutState,
        step: 'result',
        productId: 'prod-1',
      },
    })

    await waitFor(() => expect(store.getState().checkout.step).toBe('product'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('pays from the summary', async () => {
    const fetch = mockFetch(
      { body: catalog },
      { body: aQuote() },
      { status: 201, body: { id: 'cust-1' } },
      { status: 201, body: aTransactionBody() },
      { body: { status: 'APPROVED', statusMessage: null } },
    )
    const { store } = renderWithStore(<ProductsScreen />, {
      checkout: {
        ...initialCheckoutState,
        step: 'summary',
        productId: 'prod-1',
        customer: aCustomer(),
        delivery: aDelivery(),
      },
      card: aTokenizedCard(),
    })

    await userEvent.click(
      await screen.findByRole('button', { name: /^Pagar \$/ }),
    )

    await waitFor(() => expect(store.getState().checkout.step).toBe('result'))
    expect(fetch).toHaveBeenCalledTimes(5)
    expect(store.getState().transaction.current?.status).toBe('APPROVED')
  })

  it('follows a payment sent before a refresh instead of asking for the card', async () => {
    mockFetch(
      { body: catalog },
      { body: aQuote() },
      { body: aTransactionBody({ status: 'APPROVED' }) },
    )
    const { store } = renderWithStore(<ProductsScreen />, {
      checkout: {
        ...initialCheckoutState,
        step: 'summary',
        productId: 'prod-1',
        customer: aCustomer(),
        delivery: aDelivery(),
      },
      transaction: { current: aTransaction({ paymentSent: true }) },
    })

    expect(
      await screen.findByRole('button', { name: 'Procesando pago…' }),
    ).toBeDisabled()
    await waitFor(() => expect(store.getState().checkout.step).toBe('result'), {
      timeout: 5000,
    })
  })

  it('shows the error and retries', async () => {
    mockFetch(
      { status: 500, body: { code: 'UNEXPECTED_ERROR', message: 'x' } },
      { body: catalog },
    )
    renderWithStore(<ProductsScreen />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      PRODUCTS_LOAD_ERROR,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(
      await screen.findByRole('article', { name: 'Wireless headphones' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says when there is nothing for sale', async () => {
    mockFetch({ body: [] })
    renderWithStore(<ProductsScreen />)

    expect(
      await screen.findByText('No hay productos a la venta por ahora.'),
    ).toBeInTheDocument()
  })
})
