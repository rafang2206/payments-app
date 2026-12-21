import { Badge } from '#/shared/ui'

/** At or under this many units, the badge warns that few are left. */
export const LOW_STOCK = 3

/** The units a customer can buy now, as a colored label. */
export function StockBadge({ available }: { available: number }) {
  if (available <= 0) {
    return <Badge tone="danger">Agotado</Badge>
  }
  if (available <= LOW_STOCK) {
    return (
      <Badge tone="warning">
        {available === 1 ? 'Última unidad' : `Últimas ${available} unidades`}
      </Badge>
    )
  }
  return <Badge tone="success">{available} disponibles</Badge>
}
