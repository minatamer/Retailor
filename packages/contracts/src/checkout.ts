import { z } from "zod";
import { IdSchema } from "./core.js";
import { GraphSchema, TimestampSchema } from "./commerce.js";
import {
  CurrencySchema,
  CurrencyScopeSchema,
  DisplayMinorSchema,
} from "./currency.js";
import { EncodedPhotoSchema } from "./photos.js";
import { ThemeSchema } from "./design.js";

export const CHECKOUT_LIMITS = Object.freeze({
  bodyBytes: 10 * 1024 * 1024,
  responseBytes: 8192,
  deadlineMs: 120_000,
  sessionMs: 31 * 60_000,
  imageLinkMs: 60 * 60_000,
  identities: 128,
  attempts: 4,
  active: 2,
  photos: 8,
  statusReads: 12,
});
const hostedCheckoutUrl =
  /^https:\/\/checkout\.stripe\.com\/(?:([^/?#\s\\]+)\/)?pay\/(cs_test_[A-Za-z0-9_]+)(?:[?#][^\s\\]*)?$/u;

export function checkoutUrlSessionId(value: string): string | undefined {
  const match = hostedCheckoutUrl.exec(value);
  if (!match) return undefined;
  const [, namespace, sessionId] = match;
  if (namespace) {
    // A namespace may be encoded, but it must stay one ordinary path segment.
    try {
      const decoded = decodeURIComponent(namespace);
      if (
        decoded === "." ||
        decoded === ".." ||
        !/^[A-Za-z0-9._~-]+$/u.test(decoded)
      )
        return undefined;
    } catch {
      return undefined;
    }
  }
  return sessionId;
}

export const CheckoutUrlSchema = z
  .string()
  .max(4096)
  .refine((value) => checkoutUrlSessionId(value) !== undefined, {
    error: "Invalid Stripe sandbox checkout URL",
    abort: true,
  });
export const CheckoutIdentityResultSchema = z.strictObject({
  schemaVersion: z.literal(1),
  ready: z.literal(true),
});
export const CheckoutStartSchema = z.strictObject({
  schemaVersion: z.literal(1),
  attemptId: IdSchema,
  graph: GraphSchema,
  availablePhotoIds: z.array(IdSchema).max(32),
  scope: CurrencyScopeSchema,
  promoApplied: z.boolean(),
  expectedTotal: DisplayMinorSchema,
  brand: z.strictObject({
    name: z.string().trim().min(1).max(80),
    theme: ThemeSchema,
  }),
  photos: z.array(EncodedPhotoSchema).min(1).max(CHECKOUT_LIMITS.photos),
});
export type CheckoutStart = z.infer<typeof CheckoutStartSchema>;
export const CheckoutControlSchema = z.strictObject({
  schemaVersion: z.literal(1),
  attemptId: IdSchema,
});
export const CheckoutResultSchema = z.strictObject({
  schemaVersion: z.literal(1),
  attemptId: IdSchema,
  status: z.enum(["open", "complete", "cancelled", "expired"]),
  currency: CurrencySchema,
  total: DisplayMinorSchema,
  expiresAt: TimestampSchema,
  url: CheckoutUrlSchema.nullable(),
});
export type CheckoutResult = z.infer<typeof CheckoutResultSchema>;
export const PendingCheckoutSchema = z.strictObject({
  attemptId: IdSchema,
  orderId: IdSchema.optional(),
  workspaceId: IdSchema,
  scenarioId: IdSchema,
  revision: z.number().int().nonnegative(),
  witness: z.string().max(8192),
  scope: CurrencyScopeSchema,
  total: DisplayMinorSchema,
  expiresAt: TimestampSchema,
  promoApplied: z.boolean(),
  brand: z.strictObject({
    name: z.string().min(1).max(80),
    theme: ThemeSchema,
  }),
});
export type PendingCheckout = z.infer<typeof PendingCheckoutSchema>;
