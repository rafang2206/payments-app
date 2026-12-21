import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aProduct } from '../../../test/fixtures/state'
import { ProductCard } from './ProductCard'

describe('ProductCard', () => {
  it('shows the product with its price in COP and its stock', () => {
    render(<ProductCard product={aProduct()} onPay={jest.fn()} />)

    const card = screen.getByRole('article', { name: 'Wireless headphones' })
    expect(card).toHaveTextContent('Over-ear, noise cancelling.')
    expect(card).toHaveTextContent(/Precio: \$\s250\.000/)
    expect(card).toHaveTextContent('5 disponibles')
    const image = screen.getByRole('img', { name: 'Wireless headphones' })
    expect(image).toHaveAttribute('src', '/products/wireless-headphones.webp')
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('width', '800')
    expect(image).toHaveAttribute('height', '800')
  })

  it('starts the payment of this product', async () => {
    const onPay = jest.fn()
    render(<ProductCard product={aProduct()} onPay={onPay} />)

    await userEvent.click(
      screen.getByRole('button', { name: 'Pagar con tarjeta de crédito' }),
    )

    expect(onPay).toHaveBeenCalledWith(aProduct())
  })

  it('cannot be paid when sold out', () => {
    render(
      <ProductCard
        product={aProduct({ availableStock: 0 })}
        onPay={jest.fn()}
      />,
    )

    expect(
      screen.getByRole('button', { name: 'Sin unidades disponibles' }),
    ).toBeDisabled()
    expect(screen.getByText('Agotado')).toBeInTheDocument()
  })

  it('loads the image of the first card right away', () => {
    render(<ProductCard product={aProduct()} onPay={jest.fn()} priority />)

    const image = screen.getByRole('img', { name: 'Wireless headphones' })
    expect(image).toHaveAttribute('loading', 'eager')
    expect(image).toHaveAttribute('fetchpriority', 'high')
  })
})
