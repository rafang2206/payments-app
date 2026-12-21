import { Repository } from 'typeorm';
import { productProps } from '../../../../../test/fixtures/entities';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { Product } from '../../domain/product';
import { ProductMapper } from './product.mapper';
import { ProductOrmEntity } from './product.orm-entity';
import { TypeOrmProductRepository } from './typeorm-product.repository';

const product = Product.restore(productProps());
const row = ProductMapper.toPersistence(product);
const ID = product.id;

const setup = () => {
  const rows = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    findOne: jest.fn(),
  };
  const repository = new TypeOrmProductRepository(
    rows as unknown as Repository<ProductOrmEntity>,
  );
  return { rows, repository };
};

describe('TypeOrmProductRepository', () => {
  describe('findAll', () => {
    it('returns domain products ordered by name', async () => {
      const { rows, repository } = setup();
      rows.find.mockResolvedValue([row]);

      await expect(repository.findAll()).resolves.toEqual(ok([product]));
      expect(rows.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
    });
  });

  describe('findById', () => {
    it('returns the domain product', async () => {
      const { rows, repository } = setup();
      rows.findOneBy.mockResolvedValue(row);

      await expect(repository.findById(ID)).resolves.toEqual(ok(product));
      expect(rows.findOneBy).toHaveBeenCalledWith({ id: ID });
    });

    it('returns null when there is no such product', async () => {
      const { rows, repository } = setup();
      rows.findOneBy.mockResolvedValue(null);

      await expect(repository.findById(ID)).resolves.toEqual(ok(null));
    });
  });

  describe('findStockById', () => {
    it('reads only the stock columns', async () => {
      const { rows, repository } = setup();
      rows.findOne.mockResolvedValue({ id: ID, stock: 10, reservedStock: 2 });

      await expect(repository.findStockById(ID)).resolves.toEqual(
        ok({ productId: ID, stock: 10, reservedStock: 2, availableStock: 8 }),
      );
      expect(rows.findOne).toHaveBeenCalledWith({
        select: { id: true, stock: true, reservedStock: true },
        where: { id: ID },
      });
    });

    it('returns null when there is no such product', async () => {
      const { rows, repository } = setup();
      rows.findOne.mockResolvedValue(null);

      await expect(repository.findStockById(ID)).resolves.toEqual(ok(null));
    });
  });

  it('turns a database failure into an UnexpectedError', async () => {
    const { rows, repository } = setup();
    const down = new Error('connection terminated');
    rows.find.mockRejectedValue(down);
    rows.findOneBy.mockRejectedValue(down);
    rows.findOne.mockRejectedValue(down);
    const failure = fail(new UnexpectedError());

    await expect(repository.findAll()).resolves.toEqual(failure);
    await expect(repository.findById(ID)).resolves.toEqual(failure);
    await expect(repository.findStockById(ID)).resolves.toEqual(failure);
  });
});
