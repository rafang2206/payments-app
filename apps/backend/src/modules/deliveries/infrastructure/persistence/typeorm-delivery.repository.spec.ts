import { Repository } from 'typeorm';
import { deliveryProps, IDS } from '../../../../../test/fixtures/entities';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fail, ok } from '../../../../shared/domain/result';
import { Delivery } from '../../domain/delivery';
import { DeliveryMapper } from './delivery.mapper';
import { DeliveryOrmEntity } from './delivery.orm-entity';
import { TypeOrmDeliveryRepository } from './typeorm-delivery.repository';

const delivery = Delivery.restore(deliveryProps());

const setup = () => {
  const builder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const rows = {
    findOneBy: jest.fn(),
    createQueryBuilder: jest.fn(() => builder),
  };
  const repository = new TypeOrmDeliveryRepository(
    rows as unknown as Repository<DeliveryOrmEntity>,
  );
  return { rows, builder, repository };
};

describe('TypeOrmDeliveryRepository', () => {
  it('finds a delivery, or null', async () => {
    const { rows, repository } = setup();
    rows.findOneBy
      .mockResolvedValueOnce(DeliveryMapper.toPersistence(delivery))
      .mockResolvedValueOnce(null);

    await expect(repository.findById(IDS.delivery)).resolves.toEqual(
      ok(delivery),
    );
    await expect(repository.findById(IDS.delivery)).resolves.toEqual(ok(null));
  });

  describe('updateAddressIfPending', () => {
    it('updates only the address of a pending delivery of a pending transaction', async () => {
      const { builder, repository } = setup();
      builder.execute.mockResolvedValue({ affected: 1 });

      await expect(
        repository.updateAddressIfPending(delivery),
      ).resolves.toEqual(ok(true));
      expect(builder.set).toHaveBeenCalledWith({
        address: delivery.address,
        city: delivery.city,
        region: delivery.region,
        postalCode: delivery.postalCode,
        updatedAt: delivery.updatedAt,
      });
      expect(builder.where).toHaveBeenCalledWith('id = :id', {
        id: IDS.delivery,
      });
      expect(builder.andWhere).toHaveBeenCalledWith('status = :pending', {
        pending: 'PENDING',
      });
      expect(builder.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('FROM transactions WHERE status'),
        { pendingTransaction: 'PENDING' },
      );
    });

    it('reports false when no row matched the conditions', async () => {
      const { builder, repository } = setup();
      builder.execute.mockResolvedValue({ affected: 0 });

      await expect(
        repository.updateAddressIfPending(delivery),
      ).resolves.toEqual(ok(false));
    });
  });

  it('turns a database failure into an UnexpectedError', async () => {
    const { rows, builder, repository } = setup();
    rows.findOneBy.mockRejectedValue(new Error('down'));
    builder.execute.mockRejectedValue(new Error('down'));

    await expect(repository.findById(IDS.delivery)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
    await expect(repository.updateAddressIfPending(delivery)).resolves.toEqual(
      fail(new UnexpectedError()),
    );
  });
});
