/** The stock figures of one product, without the rest of its data. */
export interface ProductStock {
  productId: string;
  /** Physical units in the warehouse. */
  stock: number;
  /** Units set aside for transactions that are still in progress. */
  reservedStock: number;
  /** Units a customer can still buy: `stock - reservedStock`. */
  availableStock: number;
}

export function productStock(
  productId: string,
  stock: number,
  reservedStock: number,
): ProductStock {
  return {
    productId,
    stock,
    reservedStock,
    availableStock: stock - reservedStock,
  };
}
