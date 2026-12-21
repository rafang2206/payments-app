import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Productos
      </h1>
      <p className="text-muted">Elige un producto y págalo con tarjeta.</p>
    </section>
  )
}
