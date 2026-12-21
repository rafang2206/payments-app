import { createFileRoute } from '@tanstack/react-router'
import { ProductsScreen } from '#/features/products/ProductsScreen'

export const Route = createFileRoute('/')({ component: ProductsScreen })
