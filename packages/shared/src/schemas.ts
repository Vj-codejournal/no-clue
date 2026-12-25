import { z } from 'zod';
import {
  DARE_MAX_LENGTH,
  INDIAN_STATES,
  MAX_BOXES_PER_ORDER,
  ORDER_NUMBER_ALPHABET,
  ORDER_NUMBER_LENGTH,
  ORDER_NUMBER_PREFIX,
  ORDER_STATUSES,
} from './constants.ts';

/**
 * Messages are short codes, not sentences. The browser turns a code into copy,
 * so wording lives in one place and can be translated.
 */
export const FIELD_CODES = [
  'required',
  'too_long',
  'bad_phone',
  'bad_pincode',
  'bad_order_number',
  'bad_state',
  'bad_quantity',
  'too_many',
  'invalid',
] as const;
export type FieldCode = (typeof FIELD_CODES)[number];

/** Removes control and invisible characters, then collapses runs of white space. */
export const cleanLine = (value: string): string =>
  value
    .normalize('NFC')
    // Keeps the zero-width joiner (U+200D): Hindi conjuncts and many emoji need it.
    .replace(/[\p{Cc}\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

/** Length as a person counts it: one emoji or one Hindi letter with its signs is 1. */
const segmenter = new Intl.Segmenter('en-IN', { granularity: 'grapheme' });
export const visibleLength = (value: string): number => {
  let count = 0;
  for (const part of segmenter.segment(value)) if (part.segment) count += 1;
  return count;
};

const line = (max: number) =>
  z
    .string({ error: 'required' })
    .max(max * 8, 'too_long')
    .transform(cleanLine)
    .pipe(z.string().min(1, 'required').max(max, 'too_long'));

/** Accepts the ways people type an Indian mobile number and stores +91XXXXXXXXXX. */
export const phoneSchema = z
  .string({ error: 'required' })
  .max(30, 'bad_phone')
  .transform((raw, ctx) => {
    const digits = raw.replace(/[\s().-]/g, '');
    if (!digits) {
      ctx.addIssue({ code: 'custom', message: 'required' });
      return z.NEVER;
    }
    const match = /^(?:\+91|0091|91|0)?([6-9]\d{9})$/.exec(digits);
    if (!match) {
      ctx.addIssue({ code: 'custom', message: 'bad_phone' });
      return z.NEVER;
    }
    return `+91${match[1]}`;
  });

const orderNumberPattern = new RegExp(`^[${ORDER_NUMBER_ALPHABET}]{${ORDER_NUMBER_LENGTH}}$`);

/** "nk 7f3k9q", "NK7F3K9Q" and "NK-7F3K9Q" all mean the same order. */
export const orderNumberSchema = z
  .string({ error: 'required' })
  .max(30, 'bad_order_number')
  .transform((raw, ctx) => {
    const compact = raw.toUpperCase().replace(/[\s#-]/g, '');
    if (!compact) {
      ctx.addIssue({ code: 'custom', message: 'required' });
      return z.NEVER;
    }
    const code = compact.startsWith(ORDER_NUMBER_PREFIX)
      ? compact.slice(ORDER_NUMBER_PREFIX.length)
      : compact;
    if (!orderNumberPattern.test(code)) {
      ctx.addIssue({ code: 'custom', message: 'bad_order_number' });
      return z.NEVER;
    }
    return `${ORDER_NUMBER_PREFIX}-${code}`;
  });

/** Ids of cities and products: small letters, digits and dashes. */
export const slugSchema = z.string({ error: 'required' }).regex(/^[a-z0-9-]{1,40}$/, 'invalid');

export const cartItemSchema = z.strictObject({
  productId: slugSchema,
  quantity: z
    .int('bad_quantity')
    .min(1, 'bad_quantity')
    .max(MAX_BOXES_PER_ORDER, 'too_many'),
});

export const createOrderSchema = z.strictObject({
  items: z
    .array(cartItemSchema)
    .min(1, 'required')
    .max(10, 'too_many')
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, 'invalid')
    .refine((items) => items.reduce((n, i) => n + i.quantity, 0) <= MAX_BOXES_PER_ORDER, 'too_many'),
  name: line(60),
  phone: phoneSchema,
  address: line(200),
  city: line(60),
  state: z.enum(INDIAN_STATES, { error: 'bad_state' }),
  pincode: z
    .string({ error: 'required' })
    .trim()
    .min(1, 'required')
    .regex(/^[1-9]\d{5}$/, 'bad_pincode'),
});
/** What a form holds while someone types. */
export type CreateOrderInput = z.input<typeof createOrderSchema>;
/** What the API stores, after cleaning. */
export type CreateOrder = z.output<typeof createOrderSchema>;

export const verifySchema = z.strictObject({
  orderNumber: orderNumberSchema,
  phone: phoneSchema,
});
export type VerifyInput = z.input<typeof verifySchema>;

export const dareTextSchema = z
  .string({ error: 'required' })
  .max(DARE_MAX_LENGTH * 20, 'too_long')
  .transform(cleanLine)
  .pipe(
    z
      .string()
      .min(1, 'required')
      .refine((text) => visibleLength(text) <= DARE_MAX_LENGTH, 'too_long'),
  );
export const createDareSchema = z.strictObject({ text: dareTextSchema });

/* ---------- admin ---------- */

export const adminLoginSchema = z.strictObject({ password: z.string().min(1, 'required').max(200) });

export const setTripSchema = z.strictObject({ currentStopId: slugSchema });

export const updateStopSchema = z.strictObject({
  date: z.iso.date('invalid'),
  happening: line(120),
});

export const updateProductSchema = z.strictObject({ soldOut: z.boolean() });

export const updateOrderStatusSchema = z.strictObject({ status: z.enum(ORDER_STATUSES) });

/** An approved dare can stay a dare, or become a milestone reward or a stop's event. */
export const reviewDareSchema = z.discriminatedUnion('decision', [
  z.strictObject({ decision: z.literal('reject') }),
  z.strictObject({ decision: z.literal('approve') }),
  z.strictObject({ decision: z.literal('milestone'), milestone: z.int().positive() }),
  z.strictObject({ decision: z.literal('event'), stopId: slugSchema }),
]);
export type ReviewDare = z.infer<typeof reviewDareSchema>;

export const listQuerySchema = z.strictObject({
  status: slugSchema.optional(),
  search: z.string().max(60).transform(cleanLine).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListQuery = z.input<typeof listQuerySchema>;
