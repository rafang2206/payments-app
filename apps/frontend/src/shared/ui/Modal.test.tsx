import { useRef, useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Modal } from './Modal'

function Harness({
  dismissible = true,
  withInitialFocus = false,
  empty = false,
}: {
  dismissible?: boolean
  withInitialFocus?: boolean
  empty?: boolean
}) {
  const [open, setOpen] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir</button>
      <Modal
        open={open}
        title="Datos de pago"
        onClose={() => setOpen(false)}
        dismissible={dismissible}
        initialFocus={withInitialFocus ? nameRef : undefined}
        footer={empty ? undefined : <button>Continuar</button>}
      >
        {empty ? (
          <p>Procesando…</p>
        ) : (
          <label>
            Nombre
            <input ref={nameRef} />
          </label>
        )}
      </Modal>
    </>
  )
}

const openModal = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
  return screen.getByRole('dialog', { name: 'Datos de pago' })
}

describe('Modal', () => {
  it('renders nothing while closed', () => {
    render(<Harness />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens as a labelled modal dialog, focused, and locks the page scroll', async () => {
    render(<Harness />)

    const dialog = await openModal()

    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('makes the page behind inert while open, and restores it on close', async () => {
    const outside = document.createElement('div')
    outside.inert = true
    document.body.append(outside)
    const { container } = render(<Harness />)

    const dialog = await openModal()

    expect(container.inert).toBe(true)
    expect(dialog.closest('body > *')).not.toBe(container)
    expect((dialog.closest('body > *') as HTMLElement).inert).toBeFalsy()

    await userEvent.keyboard('{Escape}')

    expect(container.inert).toBe(false)
    // What was already inert before opening is left as it was.
    expect(outside.inert).toBe(true)
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus()
    outside.remove()
  })

  it('focuses the given element on open', async () => {
    render(<Harness withInitialFocus />)

    await openModal()

    expect(screen.getByLabelText('Nombre')).toHaveFocus()
  })

  it('keeps the focus inside while tabbing, both ways', async () => {
    render(<Harness />)
    await openModal()
    const close = screen.getByRole('button', { name: 'Cerrar' })
    const submit = screen.getByRole('button', { name: 'Continuar' })

    await userEvent.tab()
    expect(close).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByLabelText('Nombre')).toHaveFocus()
    await userEvent.tab()
    expect(submit).toHaveFocus()
    await userEvent.tab()
    expect(close).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(submit).toHaveFocus()
  })

  it('wraps to the last element on shift+tab from the dialog itself', async () => {
    render(<Harness />)
    await openModal()

    await userEvent.tab({ shift: true })

    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveFocus()
  })

  it.each([
    [
      'the close button',
      () => userEvent.click(screen.getByRole('button', { name: 'Cerrar' })),
    ],
    ['Escape', () => userEvent.keyboard('{Escape}')],
    ['the backdrop', () => userEvent.click(screen.getByTestId('backdrop'))],
  ])('closes with %s and gives the focus back', async (_, close) => {
    render(<Harness />)
    await openModal()

    await close()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('cannot be dismissed while not dismissible, and keeps the focus on the dialog without focusable content', async () => {
    render(<Harness dismissible={false} empty />)
    const dialog = await openModal()

    expect(
      screen.queryByRole('button', { name: 'Cerrar' }),
    ).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByTestId('backdrop'))
    await userEvent.tab()

    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveFocus()
  })

  it('ignores other keys', async () => {
    render(<Harness />)
    await openModal()

    await userEvent.keyboard('a')

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
