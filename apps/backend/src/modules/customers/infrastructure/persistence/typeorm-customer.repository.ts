import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnexpectedError } from '../../../../shared/domain/domain-error';
import { fromPromise, Result } from '../../../../shared/domain/result';
import { Customer } from '../../domain/customer';
import {
  CustomerRepository,
  UpsertedCustomer,
} from '../../domain/customer.repository';
import { CustomerMapper } from './customer.mapper';
import { CustomerOrmEntity } from './customer.orm-entity';

// The cause is already logged, without parameters, by RedactedTypeOrmLogger.
const storageFailure = () => new UnexpectedError();

interface UpsertedRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  created_at: Date;
  updated_at: Date;
  inserted: boolean;
}

// One statement, so the email's unique constraint settles concurrent calls.
// `xmax = 0` is true only for a row this statement inserted.
const UPSERT_BY_EMAIL = `
  INSERT INTO customers (id, full_name, email, phone, created_at, updated_at)
  VALUES ($1, $2, $3, $4, $5, $6)
  ON CONFLICT ON CONSTRAINT customers_email_unique DO UPDATE
    SET full_name = EXCLUDED.full_name,
        phone = EXCLUDED.phone,
        updated_at = EXCLUDED.updated_at
  RETURNING id, full_name, email, phone, created_at, updated_at,
            (xmax = 0) AS inserted`;

@Injectable()
export class TypeOrmCustomerRepository implements CustomerRepository {
  constructor(
    @InjectRepository(CustomerOrmEntity)
    private readonly rows: Repository<CustomerOrmEntity>,
  ) {}

  async findById(
    id: string,
  ): Promise<Result<Customer | null, UnexpectedError>> {
    const found = await fromPromise(
      this.rows.findOneBy({ id }),
      storageFailure,
    );
    return found.map((row) => (row ? CustomerMapper.toDomain(row) : null));
  }

  async upsertByEmail(
    customer: Customer,
  ): Promise<Result<UpsertedCustomer, UnexpectedError>> {
    const saved = await fromPromise(
      this.rows.query<UpsertedRow[]>(UPSERT_BY_EMAIL, [
        customer.id,
        customer.fullName,
        customer.email,
        customer.phone,
        customer.createdAt,
        customer.updatedAt,
      ]),
      storageFailure,
    );
    return saved.map(([row]) => ({
      created: row.inserted,
      customer: Customer.restore({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    }));
  }
}
