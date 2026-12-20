import dataSource from '../data-source';
import { seedProducts } from './products.seed';

/**
 * Loads the seed data (`pnpm seed`, or `pnpm seed:prod` from `dist/`). Apply
 * the migrations first. Safe to run more than once.
 */
async function runSeeds(): Promise<void> {
  await dataSource.initialize();
  try {
    const products = await seedProducts(dataSource);
    console.log(`Seeded ${products} products`);
  } finally {
    await dataSource.destroy();
  }
}

runSeeds().catch((error: unknown) => {
  console.error('Seeding failed:', error);
  process.exitCode = 1;
});
