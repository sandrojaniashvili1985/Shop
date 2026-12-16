import { useMemo, useState } from 'react';
import { LOW_STOCK_THRESHOLD, MAX_CART_QUANTITY, type ProductDetail, type ProductVariant } from '@shop/shared';

export type OptionStatus = 'available' | 'soldout' | 'unavailable';

export interface ColorOption {
  value: string;
  hex: string | null;
  status: OptionStatus;
}

export interface SizeOption {
  value: string;
  status: OptionStatus;
}

const unique = <T,>(items: T[]) => Array.from(new Set(items));

function statusOf(variants: ProductVariant[]): OptionStatus {
  if (!variants.length) return 'unavailable';
  return variants.some((v) => v.stock > 0) ? 'available' : 'soldout';
}

/**
 * Derives color/size options from a product's variants, tracks the shopper's selection and
 * resolves it to a concrete variant. Options are evaluated against the other dimension's
 * current selection so impossible combinations can be disabled.
 */
export function useVariantSelection(product: ProductDetail) {
  const variants = product.variants;
  const colors = useMemo(() => unique(variants.map((v) => v.color).filter((c): c is string => !!c)), [variants]);
  const sizes = useMemo(() => unique(variants.map((v) => v.size).filter((s): s is string => !!s)), [variants]);

  const [color, setColor] = useState<string | null>(() => (colors.length === 1 ? colors[0] : null));
  const [size, setSize] = useState<string | null>(() => (sizes.length === 1 ? sizes[0] : null));

  const colorOptions = useMemo<ColorOption[]>(
    () =>
      colors.map((c) => {
        const matches = variants.filter((v) => v.color === c && (!size || v.size === size));
        return { value: c, hex: variants.find((v) => v.color === c)?.colorHex ?? null, status: statusOf(matches) };
      }),
    [colors, variants, size],
  );

  const sizeOptions = useMemo<SizeOption[]>(
    () =>
      sizes.map((s) => {
        const matches = variants.filter((v) => v.size === s && (!color || v.color === color));
        return { value: s, status: statusOf(matches) };
      }),
    [sizes, variants, color],
  );

  const hasColors = colors.length > 0;
  const hasSizes = sizes.length > 0;

  const selectedVariant = useMemo(() => {
    if (!variants.length) return null;
    if ((hasColors && !color) || (hasSizes && !size)) return null;
    return variants.find((v) => (!hasColors || v.color === color) && (!hasSizes || v.size === size)) ?? null;
  }, [variants, hasColors, hasSizes, color, size]);

  const missing: string[] = [];
  if (hasColors && !color) missing.push('color');
  if (hasSizes && !size) missing.push('size');

  const stock = variants.length ? (selectedVariant ? selectedVariant.stock : product.stock) : product.stock;
  const maxQuantity = Math.max(1, Math.min(MAX_CART_QUANTITY, stock));
  const stockStatus: 'in' | 'low' | 'out' = stock <= 0 ? 'out' : stock <= LOW_STOCK_THRESHOLD ? 'low' : 'in';

  return {
    hasVariants: variants.length > 0,
    hasColors,
    hasSizes,
    color,
    size,
    selectColor: (value: string | null) => setColor((current) => (current === value ? null : value)),
    selectSize: (value: string | null) => setSize((current) => (current === value ? null : value)),
    reset: () => {
      setColor(colors.length === 1 ? colors[0] : null);
      setSize(sizes.length === 1 ? sizes[0] : null);
    },
    colorOptions,
    sizeOptions,
    selectedVariant,
    missing,
    isComplete: !variants.length || !!selectedVariant,
    stock,
    stockStatus,
    maxQuantity,
  };
}

export type VariantSelection = ReturnType<typeof useVariantSelection>;
