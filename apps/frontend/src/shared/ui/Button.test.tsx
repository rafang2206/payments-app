import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from './Button'

describe('Button', () => {
  it('is a plain button that runs its action', async () => {
    const onClick = jest.fn()
    render(<Button onClick={onClick}>Pagar</Button>)

    const button = screen.getByRole('button', { name: 'Pagar' })
    expect(button).toHaveAttribute('type', 'button')
    await userEvent.click(button)

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('can submit a form', () => {
    render(
      <Button type="submit" variant="secondary" size="lg" fullWidth>
        Continuar
      </Button>,
    )

    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit')
  })

  it('blocks repeated clicks while loading and says what is happening', async () => {
    const onClick = jest.fn()
    render(
      <Button loading loadingText="Procesando pago…" onClick={onClick}>
        Pagar
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Procesando pago…' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('keeps its label while loading without a loading text', () => {
    render(
      <Button loading variant="ghost">
        Reintentar
      </Button>,
    )

    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeDisabled()
  })
})
