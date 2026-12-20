import { stockReservationProps } from '../../../../../test/fixtures/entities';
import { StockReservation } from '../../domain/stock-reservation';
import { StockReservationOrmEntity } from './stock-reservation.orm-entity';
import { StockReservationMapper } from './stock-reservation.mapper';

describe('StockReservationMapper', () => {
  it('converts a domain entity into a row and back without losing data', () => {
    const stockReservation = StockReservation.restore(stockReservationProps());

    const row = StockReservationMapper.toPersistence(stockReservation);

    expect(row).toBeInstanceOf(StockReservationOrmEntity);
    expect(row).toEqual(expect.objectContaining(stockReservationProps()));
    expect(StockReservationMapper.toDomain(row)).toEqual(stockReservation);
  });
});
