import type { CartLine } from '@shop/shared';

export const lineStock = (line: CartLine) => (line.variant ? line.variant.stock : line.product.stock);
