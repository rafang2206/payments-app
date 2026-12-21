import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithStore } from '../../../test/fixtures/render'
import { aCustomer, aDelivery, aProduct } from '../../../test/fixtures/state'
import { GatewayError, tokenizeCard } from '#/features/card/paymentGatewayApi'
import { fetchAcceptanceContracts } from '#/features/card/paymentTermsApi'
import { ApiError } from '#/shared/lib/http'
import { aContracts } from '../../../test/fixtures/gateway'
import { CheckoutDetailsModal } from './CheckoutDetailsModal'
import { CARD_REJECTED_ERROR } from './checkoutThunks'
import { initialCheckoutState } from './checkoutSlice'

jest.mock('#/features/card/paymentGatewayApi', () => ({
  ...jest.requireActual('#/features/card/paymentGatewayApi'),
  tokenizeCard: jest.fn(),
}))
jest.mock('#/features/card/paymentTermsApi', () => ({
  fetchAcceptanceContracts: jest.fn(),
}))
const contracts = jest.mocked(fetchAcceptanceContracts)
const tokenize = jest.mocked(tokenizeCard)

beforeEach(() => {
  contracts.mockReset().mockResolvedValue(aContracts())
  tokenize.mockReset().mockResolvedValue({
    token: 'tok_test_1',
    brand: 'VISA',
    lastFour: '4242',
  })
})

const acceptTerms = async () => {
  await userEvent.click(
    await screen.findByRole('checkbox', { name: /términos y condiciones/ }),
  )
  await userEvent.click(
    screen.getByRole('checkbox', { name: /tratamiento de mis datos/ }),
  )
}

const render = (checkout = {}) =>
  renderWithStore(<CheckoutDetailsModal product={aProduct()} />, {
    checkout: {
      ...initialCheckoutState,
      step: 'details',
      productId: 'prod-1',
      ...checkout,
    },
  })

/** Opens the modal and waits for the gateway terms to load. */
const open = async (checkout = {}) => {
  const rendered = render(checkout)
  await screen.findByRole('checkbox', { name: /términos y condiciones/ })
  return rendered
}

const fillCard = async () => {
  await userEvent.type(
    screen.getByLabelText('Número de tarjeta'),
    '4242424242424242',
  )
  await userEvent.type(screen.getByLabelText('Vencimiento'), '1230')
  await userEvent.type(screen.getByLabelText('CVC'), '123')
  await userEvent.type(
    screen.getByLabelText('Nombre en la tarjeta'),
    'ANA PEREZ',
  )
}

const fillContact = async () => {
  await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez')
  await userEvent.type(screen.getByLabelText('Email'), 'ana@example.test')
  await userEvent.type(screen.getByLabelText('Teléfono'), '3001234567')
  await userEvent.type(screen.getByLabelText('Dirección'), 'Calle 1 # 2-3')
  await userEvent.type(screen.getByLabelText('Ciudad'), 'Medellín')
  await userEvent.type(screen.getByLabelText('Departamento'), 'Antioquia')
}

const continueButton = () => screen.getByRole('button', { name: 'Continuar' })

describe('CheckoutDetailsModal', () => {
  it('shows the product and focuses the card number', async () => {
    await open({ quantity: 2 })

    const dialog = screen.getByRole('dialog', {
      name: 'Datos de pago y entrega',
    })
    expect(dialog).toHaveTextContent('Wireless headphones')
    expect(dialog).toHaveTextContent(/2 × \$\s250\.000/)
    expect(screen.getByLabelText('Número de tarjeta')).toHaveFocus()
    expect(continueButton()).toBeDisabled()
    expect(
      screen.getByText('Completa los datos para continuar.'),
    ).toBeInTheDocument()
  })

  it('formats the card as typed and shows its brand', async () => {
    await open()

    const number = screen.getByLabelText('Número de tarjeta')
    await userEvent.type(number, '5555555555554444')
    await userEvent.type(screen.getByLabelText('Vencimiento'), '0730')
    await userEvent.type(screen.getByLabelText('CVC'), '12345')

    expect(number).toHaveValue('5555 5555 5555 4444')
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument()
    expect(screen.getByLabelText('Vencimiento')).toHaveValue('07/30')
    expect(screen.getByLabelText('CVC')).toHaveValue('123')
  })

  it('shows a field error once the field is left, not while typing', async () => {
    await open()
    const number = screen.getByLabelText('Número de tarjeta')

    await userEvent.type(number, '4242424242424241')
    expect(number).not.toHaveAttribute('aria-invalid')

    await userEvent.tab()
    expect(number).toHaveAttribute('aria-invalid', 'true')
    expect(number).toHaveAccessibleDescription(
      'Revisa el número: no es válido.',
    )
  })

  it('tokenizes the card, saves the customer and delivery, never the card, and goes to the summary', async () => {
    const { store } = await open()
    await fillCard()
    await userEvent.selectOptions(screen.getByLabelText('Cuotas'), '3')
    await fillContact()

    expect(continueButton()).toBeDisabled()
    expect(
      screen.getByText('Acepta los términos para continuar.'),
    ).toBeInTheDocument()
    await acceptTerms()
    expect(continueButton()).toBeEnabled()
    await userEvent.click(continueButton())

    const { checkout, card } = store.getState()
    expect(checkout).toMatchObject({
      step: 'summary',
      customer: {
        fullName: 'Ana Pérez',
        email: 'ana@example.test',
        phone: '3001234567',
      },
      delivery: {
        address: 'Calle 1 # 2-3',
        city: 'Medellín',
        region: 'Antioquia',
        postalCode: '',
      },
    })
    expect(card).toMatchObject({
      token: 'tok_test_1',
      lastFour: '4242',
      installments: 3,
      acceptanceToken: 'acceptance-token-fake',
    })
    expect(JSON.stringify(store.getState())).not.toMatch(
      /4242 4242|4242424242424242|ANA PEREZ|12\/30/,
    )
  })

  it('fills in a saved customer and delivery', async () => {
    await open({ customer: aCustomer(), delivery: aDelivery() })

    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Pérez')
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Medellín')
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('')
  })

  it('does not continue with Enter while the form is incomplete', async () => {
    const { store } = await open({
      customer: aCustomer(),
      delivery: aDelivery(),
    })

    await userEvent.type(screen.getByLabelText('Nombre completo'), '{Enter}')

    expect(store.getState().checkout.step).toBe('details')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('links the gateway terms, opening in a new tab', async () => {
    await open()

    const terms = await screen.findByRole('link', {
      name: 'términos y condiciones',
    })
    expect(terms).toHaveAttribute('href', aContracts().acceptance.permalink)
    expect(terms).toHaveAttribute('target', '_blank')
    expect(terms).toHaveAttribute('rel', 'noopener noreferrer')
    expect(
      screen.getByRole('link', { name: 'tratamiento de mis datos personales' }),
    ).toHaveAttribute('href', aContracts().personalData.permalink)
  })

  it('announces the terms while they load, and offers a retry when they fail', async () => {
    contracts
      .mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline'))
      .mockResolvedValueOnce(aContracts())
    render()

    expect(screen.getByRole('status', { name: '' })).toHaveTextContent(
      'Cargando términos',
    )
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('No pudimos cargar los términos')

    await userEvent.click(
      within(alert).getByRole('button', { name: 'Reintentar' }),
    )

    expect(
      await screen.findByRole('checkbox', { name: /términos y condiciones/ }),
    ).toBeInTheDocument()
  })

  it('blocks the modal while verifying the card, and shows a rejection', async () => {
    let reject: (error: unknown) => void = () => {}
    tokenize.mockReturnValue(
      new Promise((_, fail) => {
        reject = fail
      }),
    )
    const { store } = await open()
    await fillCard()
    await fillContact()
    await acceptTerms()

    await userEvent.click(continueButton())

    const busy = screen.getByRole('button', { name: 'Verificando tarjeta…' })
    expect(busy).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: 'Cerrar' }),
    ).not.toBeInTheDocument()

    reject(new GatewayError('REJECTED'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      CARD_REJECTED_ERROR,
    )
    expect(continueButton()).toBeEnabled()
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue(
      '4242 4242 4242 4242',
    )
    expect(store.getState().checkout.step).toBe('details')
  })

  it('closes without paying, keeping the flow data', async () => {
    const { store } = await open({ customer: aCustomer() })

    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Cerrar',
      }),
    )

    expect(store.getState().checkout).toMatchObject({
      step: 'product',
      customer: aCustomer(),
    })
  })

  it('explains why the last payment sent the customer back here', async () => {
    renderWithStore(<CheckoutDetailsModal product={aProduct()} />, {
      checkout: {
        ...initialCheckoutState,
        step: 'details',
        productId: 'prod-1',
      },
      payment: { status: 'failed', error: 'La pasarela rechazó el pago.' },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La pasarela rechazó el pago.',
    )
  })
})
