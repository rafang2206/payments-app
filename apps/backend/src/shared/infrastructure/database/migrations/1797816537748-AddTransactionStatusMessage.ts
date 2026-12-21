import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTransactionStatusMessage1797816537748 implements MigrationInterface {
  name = 'AddTransactionStatusMessage1797816537748';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD "status_message" character varying(255)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "status_message"`,
    );
  }
}
