import { ApiError, apiRequest } from '#/shared/lib/http'
import type { Product } from './productsSlice'

const isProduct = (value: unknown): value is Product => {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.description === 'string' &&
    Number.isInteger(p.priceInCents) &&
    Number.isInteger(p.availableStock) &&
    typeof p.imageUrl === 'string'
  )
}

/** Only the fields the UI uses; the API sends more. */
const toProduct = (p: Product): Product => ({
  id: p.id,
  name: p.name,
  description: p.description,
  priceInCents: p.priceInCents,
  availableStock: p.availableStock,
  imageUrl: p.imageUrl,
})

/** `GET /products`: the catalog, checked before it reaches the store. */
export async function fetchProducts(): Promise<Array<Product>> {
  const body = await apiRequest('/products')
  if (!Array.isArray(body) || !body.every(isProduct)) {
    throw new ApiError('INVALID_RESPONSE', 'Unexpected products response')
  }
  return body.map(toProduct)
}
