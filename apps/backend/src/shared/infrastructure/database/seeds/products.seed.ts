import { DataSource } from 'typeorm';
import { Product } from '../../../../modules/products/domain/product';
import { ProductMapper } from '../../../../modules/products/infrastructure/persistence/product.mapper';
import { ProductOrmEntity } from '../../../../modules/products/infrastructure/persistence/product.orm-entity';

/**
 * Fictional products for the catalogue. Ids are fixed so that the seed can
 * run again without creating duplicates. Images are served by the frontend
 * from `apps/frontend/public/products/` (800 × 800 WebP).
 */
const PRODUCTS = [
  {
    id: '5b3c8a1e-2f4d-4e6a-9b7c-1d2e3f4a5b01',
    name: 'Audífonos inalámbricos Nébula',
    description:
      'Audífonos de diadema con cancelación activa de ruido, Bluetooth 5.3 y hasta 40 horas de batería. Plegables y con estuche de viaje.',
    priceInCents: 24_990_000,
    stock: 15,
    imageUrl: '/products/wireless-headphones.webp',
  },
  {
    id: '5b3c8a1e-2f4d-4e6a-9b7c-1d2e3f4a5b02',
    name: 'Reloj inteligente Pulso',
    description:
      'Pantalla AMOLED de 1,8", GPS, medición de frecuencia cardiaca y oxígeno en sangre, resistente al agua (5 ATM) y 10 días de batería.',
    priceInCents: 38_990_000,
    stock: 8,
    imageUrl: '/products/smartwatch.webp',
  },
  {
    id: '5b3c8a1e-2f4d-4e6a-9b7c-1d2e3f4a5b03',
    name: 'Parlante portátil Ola',
    description:
      'Sonido 360° de 20 W, resistente al agua y al polvo (IP67), 12 horas de reproducción y correa para llevarlo a todas partes.',
    priceInCents: 17_990_000,
    stock: 20,
    imageUrl: '/products/portable-speaker.webp',
  },
  {
    id: '5b3c8a1e-2f4d-4e6a-9b7c-1d2e3f4a5b04',
    name: 'Lámpara de escritorio Lumen',
    description:
      'Lámpara LED con brazo articulado, cinco temperaturas de color, regulación de intensidad y puerto USB-C para cargar el celular.',
    priceInCents: 12_990_000,
    stock: 5,
    imageUrl: '/products/desk-lamp.webp',
  },
] as const;

/**
 * Inserts the catalogue, or refreshes its texts, price and image if it is
 * already there. The stock is only set on insert: running the seed again never
 * touches live stock or reservations.
 */
export async function seedProducts(dataSource: DataSource): Promise<number> {
  const now = new Date();
  const rows = PRODUCTS.map((product) =>
    Product.create({
      ...product,
      reservedStock: 0,
      createdAt: now,
      updatedAt: now,
    }).match({
      ok: (entity) => ProductMapper.toPersistence(entity),
      fail: (error) => {
        throw new Error(`Invalid seed product ${product.id}: ${error.code}`);
      },
    }),
  );

  await dataSource
    .createQueryBuilder()
    .insert()
    .into(ProductOrmEntity)
    .values(rows)
    .orUpdate(
      ['name', 'description', 'price_in_cents', 'image_url', 'updated_at'],
      ['id'],
    )
    .execute();

  return rows.length;
}
