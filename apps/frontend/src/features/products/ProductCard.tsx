import { useId } from 'react'
import { formatCop } from '#/shared/lib/money'
import { Button } from '#/shared/ui'
import { StockBadge } from './StockBadge'
import type { Product } from './productsSlice'

interface ProductCardProps {
  product: Product
  onPay: (product: Product) => void
  /**
   * The first card's image is the largest thing on screen when the page
   * opens: it loads right away instead of lazily, so it paints sooner.
   */
  priority?: boolean
}

/** One product: image, name, description, price, stock and the pay button. */
export function ProductCard({
  product,
  onPay,
  priority = false,
}: ProductCardProps) {
  const titleId = useId()
  const soldOut = product.availableStock <= 0

  return (
    <article
      aria-labelledby={titleId}
      className="flex w-full min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card"
    >
      <img
        src={product.imageUrl}
        alt={product.name}
        width={800}
        height={800}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        className="aspect-[4/3] w-full bg-canvas object-cover sm:aspect-square"
      />
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            {product.name}
          </h2>
          <p className="text-sm text-muted">{product.description}</p>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-xl font-bold text-ink tabular-nums">
            <span className="sr-only">Precio: </span>
            {formatCop(product.priceInCents)}
          </p>
          <StockBadge available={product.availableStock} />
        </div>
        <Button
          size="lg"
          fullWidth
          disabled={soldOut}
          onClick={() => onPay(product)}
        >
          {soldOut
            ? 'Sin unidades disponibles'
            : 'Pagar con tarjeta de crédito'}
        </Button>
      </div>
    </article>
  )
}
