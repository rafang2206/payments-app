import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithStore } from '../../../test/fixtures/render'
import { aCustomer, aDelivery, aProduct } from '../../../test/fixtures/state'
import { CheckoutDetailsModal } from './CheckoutDetailsModal'
import { initialCheckoutState } from './checkoutSlice'

const open = (checkout = {}) =>
  renderWithStore(<CheckoutDetailsModal product={aProduct()} />, {
    checkout: {
      ...initialCheckoutState,
      step: 'details',
      productId: 'prod-1',
      ...checkout,
    },
  })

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
  it('shows the product and focuses the card number', () => {
    open({ quantity: 2 })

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
    open()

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
    open()
    const number = screen.getByLabelText('Número de tarjeta')

    await userEvent.type(number, '4242424242424241')
    expect(number).not.toHaveAttribute('aria-invalid')

    await userEvent.tab()
    expect(number).toHaveAttribute('aria-invalid', 'true')
    expect(number).toHaveAccessibleDescription(
      'Revisa el número: no es válido.',
    )
  })

  it('saves the customer and delivery, never the card, and goes to the summary', async () => {
    const { store } = open()
    await fillCard()
    await userEvent.selectOptions(screen.getByLabelText('Cuotas'), '3')
    await fillContact()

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
    expect(JSON.stringify(store.getState())).not.toMatch(/4242|ANA PEREZ/)
    expect(card.token).toBeNull()
  })

  it('fills in a saved customer and delivery', () => {
    open({ customer: aCustomer(), delivery: aDelivery() })

    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Pérez')
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Medellín')
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('')
  })

  it('does not continue with Enter while the form is incomplete', async () => {
    const { store } = open({ customer: aCustomer(), delivery: aDelivery() })

    await userEvent.type(screen.getByLabelText('Nombre completo'), '{Enter}')

    expect(store.getState().checkout.step).toBe('details')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('closes without paying, keeping the flow data', async () => {
    const { store } = open({ customer: aCustomer() })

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
})
