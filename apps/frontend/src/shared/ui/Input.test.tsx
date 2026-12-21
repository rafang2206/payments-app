import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Input } from './Input'

describe('Input', () => {
  it('is labelled and accepts typing', async () => {
    const onChange = jest.fn()
    render(<Input label="Nombre en la tarjeta" onChange={onChange} />)

    const input = screen.getByLabelText('Nombre en la tarjeta')
    await userEvent.type(input, 'Ana')

    expect(input).toHaveValue('Ana')
    expect(onChange).toHaveBeenCalledTimes(3)
    expect(input).not.toHaveAttribute('aria-invalid')
    expect(input).not.toHaveAttribute('aria-describedby')
  })

  it('links its hint to the field', () => {
    render(<Input label="CVC" hint="3 o 4 dígitos" />)

    expect(screen.getByLabelText('CVC')).toHaveAccessibleDescription(
      '3 o 4 dígitos',
    )
  })

  it('marks the field invalid and announces the error instead of the hint', () => {
    render(
      <Input
        label="Número de tarjeta"
        hint="16 dígitos"
        error="El número no es válido"
        trailing={<span>VISA</span>}
      />,
    )

    const input = screen.getByLabelText('Número de tarjeta')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('El número no es válido')
    expect(screen.queryByText('16 dígitos')).not.toBeInTheDocument()
    expect(screen.getByText('VISA')).toBeInTheDocument()
  })
})
