import { render, screen } from '@testing-library/react'
import { AppShell } from './AppShell'

describe('AppShell', () => {
  it('frames the page content and says payments are not real', () => {
    render(
      <AppShell>
        <p>Contenido</p>
      </AppShell>,
    )

    expect(screen.getByRole('banner')).toHaveTextContent('Tienda')
    expect(screen.getByRole('main')).toHaveTextContent('Contenido')
    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      /no se realizan cargos reales/,
    )
  })
})
