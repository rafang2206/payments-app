import { deliveryProps } from '../../../../../test/fixtures/entities';
import { Delivery } from '../../domain/delivery';
import { DeliveryOrmEntity } from './delivery.orm-entity';
import { DeliveryMapper } from './delivery.mapper';

describe('DeliveryMapper', () => {
  it('converts a domain entity into a row and back without losing data', () => {
    const delivery = Delivery.restore(deliveryProps());

    const row = DeliveryMapper.toPersistence(delivery);

    expect(row).toBeInstanceOf(DeliveryOrmEntity);
    expect(row).toEqual(expect.objectContaining(deliveryProps()));
    expect(DeliveryMapper.toDomain(row)).toEqual(delivery);
  });
});
