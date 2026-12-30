import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  addressSchema,
  adminCategorySchema,
  adminCouponSchema,
  adminProductSchema,
  checkoutSchema,
  contactSchema,
  DELIVERY_METHODS,
  registerSchema,
  reviewSchema,
  SORT_OPTIONS,
} from '@shop/shared';
import { ka } from '@/locales/ka';
import { translateMessage } from '@/lib/i18n';

const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../test/**', '!../locales/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Every text passed to `t()`, `tx()` or `pluralize()` in the code. */
function usedTexts() {
  const found = new Map<string, string>();
  for (const [file, code] of Object.entries(sources)) {
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText();
        const arg = name === 'pluralize' ? node.arguments[1] : name === 't' || name === 'tx' ? node.arguments[0] : undefined;
        if (arg && ts.isStringLiteralLike(arg)) found.set(arg.text, file);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe('Georgian translations', () => {
  const texts = usedTexts();

  it('cover every text used in the interface', () => {
    expect(texts.size).toBeGreaterThan(1000);
    expect([...texts].filter(([text]) => !ka[text]).map(([text, file]) => `${file}: ${text}`)).toEqual([]);
  });

  it('keep the same placeholders as the English text', () => {
    const broken = Object.entries(ka).filter(([en, georgian]) => String(placeholders(en)) !== String(placeholders(georgian)));
    expect(broken.map(([en]) => en)).toEqual([]);
  });

  it('cover delivery methods and sorting', () => {
    const labels = [...DELIVERY_METHODS.flatMap((m) => [m.label, m.description]), ...SORT_OPTIONS.map((o) => o.label)];
    expect(labels.filter((label) => !ka[label])).toEqual([]);
  });

  it('cover the messages of form validation', () => {
    const inputs = [{}, { name: '', title: '', email: 'x', password: 'x', price: -1, message: 'x', subject: '', code: '?', images: [], rating: 0 }];
    const schemas = [addressSchema, adminCategorySchema, contactSchema, adminCouponSchema, checkoutSchema, adminProductSchema, registerSchema, reviewSchema];
    const messages = schemas.flatMap((s) => inputs.flatMap((input) => s.safeParse(input).error?.issues.map((i) => i.message) ?? []));
    expect(messages.length).toBeGreaterThan(20);
    expect([...new Set(messages)].filter((m) => !/[ა-ჰ]/.test(translateMessage(m)))).toEqual([]);
  });

  it('translate messages that contain names and numbers', () => {
    expect(translateMessage('"Aurora Lamp" is out of stock')).toBe('„Aurora Lamp“ გაყიდულია');
    expect(translateMessage('First name is required')).toBe('სავალდებულო ველი: სახელი');
    expect(translateMessage('This coupon requires a minimum subtotal of 50.00 ₾')).toContain('50.00 ₾');
  });
});
