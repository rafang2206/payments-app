import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Select } from './Select'

const options = [
  { value: '1', label: '1 cuota' },
  { value: '2', label: '2 cuotas' },
]

describe('Select', () => {
  it('is labelled and changes its value', async () => {
    const onChange = jest.fn()
    render(<Select label="Cuotas" options={options} onChange={onChange} />)

    const select = screen.getByLabelText('Cuotas')
    await userEvent.selectOptions(select, '2')

    expect(select).toHaveValue('2')
    expect(onChange).toHaveBeenCalled()
    expect(select).not.toHaveAttribute('aria-describedby')
  })

  it('links its hint', () => {
    render(<Select label="Cuotas" options={options} hint="Sin intereses" />)

    expect(screen.getByLabelText('Cuotas')).toHaveAccessibleDescription(
      'Sin intereses',
    )
  })
})
