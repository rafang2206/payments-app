import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1797807344839 implements MigrationInterface {
  name = 'InitialSchema1797807344839';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customers" ("id" uuid NOT NULL, "full_name" character varying(120) NOT NULL, "email" character varying(254) NOT NULL, "phone" character varying(16) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "customers_email_unique" UNIQUE ("email"), CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "products" ("id" uuid NOT NULL, "name" character varying(120) NOT NULL, "description" character varying(1000) NOT NULL, "price_in_cents" bigint NOT NULL, "stock" integer NOT NULL, "reserved_stock" integer NOT NULL DEFAULT '0', "image_url" character varying(500) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "products_reserved_stock_within_stock" CHECK ("reserved_stock" >= 0 AND "reserved_stock" <= "stock"), CONSTRAINT "products_price_positive" CHECK ("price_in_cents" > 0), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."transaction_status" AS ENUM('PENDING', 'APPROVED', 'DECLINED', 'ERROR', 'VOIDED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "transactions" ("id" uuid NOT NULL, "reference" character varying(64) NOT NULL, "status" "public"."transaction_status" NOT NULL DEFAULT 'PENDING', "quantity" integer NOT NULL, "product_amount_in_cents" bigint NOT NULL, "base_fee_in_cents" bigint NOT NULL, "delivery_fee_in_cents" bigint NOT NULL, "total_in_cents" bigint NOT NULL, "external_id" character varying(64), "customer_id" uuid NOT NULL, "product_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "transactions_external_id_unique" UNIQUE ("external_id"), CONSTRAINT "transactions_reference_unique" UNIQUE ("reference"), CONSTRAINT "transactions_total_is_sum" CHECK ("total_in_cents" = "product_amount_in_cents" + "base_fee_in_cents" + "delivery_fee_in_cents"), CONSTRAINT "transactions_amounts_non_negative" CHECK ("product_amount_in_cents" > 0 AND "base_fee_in_cents" >= 0 AND "delivery_fee_in_cents" >= 0), CONSTRAINT "transactions_quantity_positive" CHECK ("quantity" > 0), CONSTRAINT "PK_a219afd8dd77ed80f5a862f1db9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "transactions_customer_id_index" ON "transactions"  ("customer_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "transactions_product_id_index" ON "transactions"  ("product_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."delivery_status" AS ENUM('PENDING', 'ASSIGNED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "deliveries" ("id" uuid NOT NULL, "transaction_id" uuid NOT NULL, "address" character varying(200) NOT NULL, "city" character varying(80) NOT NULL, "region" character varying(80) NOT NULL, "postal_code" character varying(12), "status" "public"."delivery_status" NOT NULL DEFAULT 'PENDING', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "deliveries_transaction_id_unique" UNIQUE ("transaction_id"), CONSTRAINT "PK_a6ef225c5c5f0974e503bfb731f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."stock_reservation_status" AS ENUM('ACTIVE', 'CONSUMED', 'RELEASED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "stock_reservations" ("id" uuid NOT NULL, "product_id" uuid NOT NULL, "transaction_id" uuid NOT NULL, "quantity" integer NOT NULL, "status" "public"."stock_reservation_status" NOT NULL DEFAULT 'ACTIVE', "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "stock_reservations_transaction_id_unique" UNIQUE ("transaction_id"), CONSTRAINT "stock_reservations_quantity_positive" CHECK ("quantity" > 0), CONSTRAINT "PK_46ec0f5605d70f64654ad4e7bd9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "stock_reservations_product_id_index" ON "stock_reservations"  ("product_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "stock_reservations_status_expires_at_index" ON "stock_reservations"  ("status", "expires_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "transactions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "transactions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "stock_reservations" DROP CONSTRAINT "stock_reservations_transaction_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "stock_reservations" DROP CONSTRAINT "stock_reservations_product_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "deliveries" DROP CONSTRAINT "deliveries_transaction_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "transactions_product_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "transactions_customer_id_fkey"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."stock_reservations_status_expires_at_index"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."stock_reservations_product_id_index"`,
    );
    await queryRunner.query(`DROP TABLE "stock_reservations"`);
    await queryRunner.query(`DROP TYPE "public"."stock_reservation_status"`);
    await queryRunner.query(`DROP TABLE "deliveries"`);
    await queryRunner.query(`DROP TYPE "public"."delivery_status"`);
    await queryRunner.query(
      `DROP INDEX "public"."transactions_product_id_index"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."transactions_customer_id_index"`,
    );
    await queryRunner.query(`DROP TABLE "transactions"`);
    await queryRunner.query(`DROP TYPE "public"."transaction_status"`);
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(`DROP TABLE "customers"`);
  }
}
