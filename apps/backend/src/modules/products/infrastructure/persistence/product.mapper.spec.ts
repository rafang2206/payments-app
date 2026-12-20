import { productProps } from '../../../../../test/fixtures/entities';
import { Product } from '../../domain/product';
import { ProductOrmEntity } from './product.orm-entity';
import { ProductMapper } from './product.mapper';

describe('ProductMapper', () => {
  it('converts a domain entity into a row and back without losing data', () => {
    const product = Product.restore(productProps());

    const row = ProductMapper.toPersistence(product);

    expect(row).toBeInstanceOf(ProductOrmEntity);
    expect(row).toEqual(expect.objectContaining(productProps()));
    expect(ProductMapper.toDomain(row)).toEqual(product);
  });
});
