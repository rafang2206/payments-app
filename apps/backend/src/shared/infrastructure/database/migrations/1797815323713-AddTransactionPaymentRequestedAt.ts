import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTransactionPaymentRequestedAt1797815323713 implements MigrationInterface {
  name = 'AddTransactionPaymentRequestedAt1797815323713';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD "payment_requested_at" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "payment_requested_at"`,
    );
  }
}
