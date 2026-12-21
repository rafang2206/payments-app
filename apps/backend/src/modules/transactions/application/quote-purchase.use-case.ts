import { DomainError } from '../../../shared/domain/domain-error';
import { positiveInteger } from '../../../shared/domain/guards';
import { fail, ok, Result } from '../../../shared/domain/result';
import {
  insufficientStock,
  productNotFound,
} from '../../products/domain/product.errors';
import { ProductRepository } from '../../products/domain/product.repository';
import { CheckoutSettings } from '../domain/checkout';
import { PurchaseAmounts, purchaseAmounts } from '../domain/transaction';

export interface QuotePurchaseCommand {
  productId: string;
  quantity: number;
}

export interface PurchaseQuote {
  productId: string;
  quantity: number;
  unitPriceInCents: number;
  amounts: PurchaseAmounts;
}

/**
 * What a purchase would cost, with the same computation as the purchase,
 * for the checkout's summary. It reserves nothing: the purchase checks the
 * stock again when it is created. Fails with `PRODUCT_NOT_FOUND`, a
 * `ValidationError` or `INSUFFICIENT_STOCK` (not enough units available now).
 */
export class QuotePurchaseUseCase {
  constructor(
    private readonly products: ProductRepository,
    private readonly settings: CheckoutSettings,
  ) {}

  async execute(
    command: QuotePurchaseCommand,
  ): Promise<Result<PurchaseQuote, DomainError>> {
    const found = await this.products.findById(command.productId);
    return positiveInteger('quantity', command.quantity)
      .flatMap(() => found)
      .flatMap((product) =>
        product ? ok(product) : fail(productNotFound(command.productId)),
      )
      .flatMap((product) =>
        product.availableStock < command.quantity
          ? fail(insufficientStock(product.id))
          : ok({
              productId: product.id,
              quantity: command.quantity,
              unitPriceInCents: product.priceInCents,
              amounts: purchaseAmounts(
                product.priceInCents,
                command.quantity,
                this.settings.fees,
              ),
            }),
      );
  }
}
