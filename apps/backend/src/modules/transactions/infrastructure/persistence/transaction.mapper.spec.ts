import { transactionProps } from '../../../../../test/fixtures/entities';
import { Transaction } from '../../domain/transaction';
import { TransactionOrmEntity } from './transaction.orm-entity';
import { TransactionMapper } from './transaction.mapper';

describe('TransactionMapper', () => {
  it('converts a domain entity into a row and back without losing data', () => {
    const transaction = Transaction.restore(transactionProps());

    const row = TransactionMapper.toPersistence(transaction);

    expect(row).toBeInstanceOf(TransactionOrmEntity);
    expect(row).toEqual(expect.objectContaining(transactionProps()));
    expect(TransactionMapper.toDomain(row)).toEqual(transaction);
  });
});
