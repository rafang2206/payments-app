import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Checkbox } from './Checkbox'

describe('Checkbox', () => {
  it('toggles from its label, which may hold a link', async () => {
    const onChange = jest.fn()
    render(
      <Checkbox onChange={onChange}>
        Acepto los <a href="https://example.test/terms">términos</a>
      </Checkbox>,
    )

    const box = screen.getByRole('checkbox', { name: 'Acepto los términos' })
    await userEvent.click(box)

    expect(box).toBeChecked()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('link', { name: 'términos' })).toBeInTheDocument()
  })
})
