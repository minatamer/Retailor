import { z } from "zod";
import {
  CheckoutUrlSchema,
  checkoutUrlSessionId,
} from "@retailor/contracts/checkout";
import type { CheckoutQuote } from "@retailor/commerce/checkout";
import type { CheckoutStart } from "@retailor/contracts/checkout";
type Theme = CheckoutStart["brand"]["theme"];
import { boundedBytes } from "../security/bounded.js";
import { deny, OperationFailure } from "../security/errors.js";

const SessionSchema = z
  .object({
    id: z.string().regex(/^cs_test_[A-Za-z0-9_]+$/u),
    livemode: z.literal(false),
    status: z.enum(["open", "complete", "expired"]),
    payment_status: z.enum(["paid", "unpaid", "no_payment_required"]),
    amount_total: z.number().int().nonnegative(),
    currency: z.enum(["usd", "eur"]),
    url: CheckoutUrlSchema.nullable(),
  })
  .refine(({ id, url }) => url === null || checkoutUrlSessionId(url) === id, {
    path: ["url"],
    error: "Stripe checkout URL must match its sandbox session",
  });
const SessionField = SessionSchema.keyof();
const checkoutPathParts = new Set([
  "c",
  "checkout",
  "pay",
  "payment",
  "payments",
  "redirect",
  "session",
  "sessions",
  "s",
  "r",
  "p",
]);

function checkoutUrlShape(value: string) {
  const parsed = URL.parse(value);
  const hash = value.indexOf("#");
  const beforeFragment = hash < 0 ? value : value.slice(0, hash);
  const fragment = hash < 0 ? "" : value.slice(hash + 1);
  return {
    parseable: parsed !== null,
    exactHttpsPrefix: value.startsWith("https://"),
    host: !parsed
      ? "unparseable"
      : parsed.hostname === "checkout.stripe.com"
        ? "checkout.stripe.com"
        : parsed.hostname.endsWith(".stripe.com")
          ? "other-stripe-host"
          : "other-host",
    exactCheckoutAuthority:
      /^[A-Za-z][A-Za-z0-9+.-]*:\/\/checkout\.stripe\.com\//u.test(value),
    explicitPort: /:\d+$/u.test(
      /^[a-z][a-z0-9+.-]*:\/\/([^/?#\\]*)/iu.exec(value)?.[1] ?? "",
    ),
    userInfo: Boolean(parsed?.username || parsed?.password),
    path: (parsed?.pathname.split("/").slice(1, 5) ?? []).map((part) =>
      part === ""
        ? "empty"
        : checkoutPathParts.has(part)
          ? part
          : part.startsWith("cs_test_")
            ? "sandbox-session"
            : "redacted",
    ),
    whitespaceBeforeFragment: /\s/u.test(beforeFragment),
    whitespaceInFragment: /\s/u.test(fragment),
    backslashBeforeFragment: beforeFragment.includes("\\"),
    backslashInFragment: fragment.includes("\\"),
  };
}
interface StripeSessionIssue {
  field: z.infer<typeof SessionField> | "response";
  code: z.ZodIssue["code"];
  receivedType: string;
  urlShape?: ReturnType<typeof checkoutUrlShape>;
}
export class StripeSessionResponseFailure extends OperationFailure {
  readonly issues: readonly StripeSessionIssue[];

  constructor(value: unknown, validation: z.ZodError) {
    super("UPSTREAM_FAILED", 502);
    this.name = "StripeSessionResponseRejected";
    const response =
      value !== null && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
    this.issues = validation.issues.slice(0, 8).map(({ path, code }) => {
      const field = SessionField.safeParse(path[0]);
      const received = field.success ? response?.[field.data] : value;
      return {
        field: field.success ? field.data : "response",
        code,
        receivedType:
          received === undefined
            ? "missing"
            : received === null
              ? "null"
              : Array.isArray(received)
                ? "array"
                : typeof received,
        ...(field.success &&
        field.data === "url" &&
        typeof received === "string"
          ? { urlShape: checkoutUrlShape(received) }
          : {}),
      };
    });
  }
}
export type StripeSession = z.infer<typeof SessionSchema>;
export interface CheckoutPayment {
  create(
    input: {
      attemptId: string;
      quote: CheckoutQuote;
      name: string;
      theme: Theme;
      images: ReadonlyMap<string, string>;
      expiresAt: number;
    },
    signal: AbortSignal,
  ): Promise<StripeSession>;
  get(id: string, signal: AbortSignal): Promise<StripeSession>;
  expire(id: string, signal: AbortSignal): Promise<StripeSession>;
}
export function stripeSandbox(
  key: string,
  origin: string,
  fetcher: typeof fetch = fetch,
): CheckoutPayment {
  if (!/^(?:sk|rk)_test_[A-Za-z0-9]+$/u.test(key))
    throw new Error("Sandbox credentials required");
  const request = async (
    path: string,
    signal: AbortSignal,
    body?: URLSearchParams,
    idempotency?: string,
  ): Promise<unknown> => {
    const owned = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
    const response = await fetcher(`https://api.stripe.com/v1/${path}`, {
      method: body ? "POST" : "GET",
      signal: owned,
      redirect: "error",
      headers: {
        Authorization: `Bearer ${key}`,
        "Stripe-Version": "2026-09-30.endive",
        ...(body
          ? { "Content-Type": "application/x-www-form-urlencoded" }
          : {}),
        ...(idempotency ? { "Idempotency-Key": idempotency } : {}),
      },
      ...(body ? { body } : {}),
    });
    const bytes = await boundedBytes(response, 64 * 1024, owned);
    if (!response.ok)
      return deny(
        response.status === 401 || response.status === 403
          ? "OPERATOR_REQUIRED"
          : "UPSTREAM_FAILED",
        502,
      );
    try {
      return JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      );
    } catch {
      return deny("UPSTREAM_FAILED", 502);
    }
  };
  const session = (value: unknown) => {
    const parsed = SessionSchema.safeParse(value);
    if (!parsed.success)
      throw new StripeSessionResponseFailure(value, parsed.error);
    return parsed.data;
  };
  const checkedId = (id: string) =>
    /^cs_test_[A-Za-z0-9_]+$/u.test(id) ? id : deny("FORBIDDEN", 403);
  return {
    async create(input, signal) {
      const { quote } = input;
      let coupon: string | undefined;
      if (quote.discountAmount) {
        const data = new URLSearchParams({
          amount_off: String(quote.discountAmount),
          currency: quote.currency.toLowerCase(),
          duration: "once",
          name: quote.discountName,
          max_redemptions: "1",
          redeem_by: String(Math.floor(input.expiresAt / 1000)),
        });
        const result = z
          .object({
            id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/u),
            livemode: z.literal(false),
          })
          .safeParse(
            await request(
              "coupons",
              signal,
              data,
              `checkout-coupon-${input.attemptId}`,
            ),
          );
        if (!result.success) return deny("UPSTREAM_FAILED", 502);
        coupon = result.data.id;
      }
      const palette = {
        navy: "#242b60",
        ink: "#252820",
        cobalt: "#2347bd",
        oxblood: "#682f3c",
        pine: "#244a3d",
      };
      const data = new URLSearchParams({
        mode: "payment",
        "allowed_payment_method_types[0]": "card",
        "wallet_options[link][display]": "never",
        "adaptive_pricing[enabled]": "false",
        "branding_settings[display_name]": `${input.name} — Demo`,
        "branding_settings[button_color]": palette[input.theme],
        "branding_settings[background_color]": "#ffffff",
        "custom_text[submit][message]":
          "Sandbox demonstration. Use test details only. No real payment or shipment.",
        client_reference_id: input.attemptId,
        expires_at: String(Math.floor(input.expiresAt / 1000)),
        success_url: `${origin}/demo?checkout=success&attempt=${encodeURIComponent(input.attemptId)}`,
        cancel_url: `${origin}/demo?checkout=cancel&attempt=${encodeURIComponent(input.attemptId)}`,
      });
      for (const [index, line] of quote.lines.entries()) {
        const image = input.images.get(line.photoId);
        if (!image) return deny("INVALID_INPUT", 400);
        data.set(
          `line_items[${index}][price_data][currency]`,
          quote.currency.toLowerCase(),
        );
        data.set(
          `line_items[${index}][price_data][unit_amount]`,
          String(line.unitAmount),
        );
        data.set(
          `line_items[${index}][price_data][product_data][name]`,
          line.name,
        );
        data.set(
          `line_items[${index}][price_data][product_data][images][0]`,
          image,
        );
        data.set(`line_items[${index}][quantity]`, String(line.quantity));
      }
      if (quote.adjustment) {
        const index = quote.lines.length;
        data.set(
          `line_items[${index}][price_data][currency]`,
          quote.currency.toLowerCase(),
        );
        data.set(
          `line_items[${index}][price_data][unit_amount]`,
          String(quote.adjustment),
        );
        data.set(
          `line_items[${index}][price_data][product_data][name]`,
          "Currency rounding adjustment",
        );
        data.set(`line_items[${index}][quantity]`, "1");
      }
      if (quote.shipping) {
        data.set(
          "shipping_options[0][shipping_rate_data][type]",
          "fixed_amount",
        );
        data.set(
          "shipping_options[0][shipping_rate_data][fixed_amount][amount]",
          String(quote.shipping),
        );
        data.set(
          "shipping_options[0][shipping_rate_data][fixed_amount][currency]",
          quote.currency.toLowerCase(),
        );
        data.set(
          "shipping_options[0][shipping_rate_data][display_name]",
          "Sample delivery · nothing is shipped",
        );
      }
      if (coupon) data.set("discounts[0][coupon]", coupon);
      return session(
        await request(
          "checkout/sessions",
          signal,
          data,
          `checkout-session-${input.attemptId}`,
        ),
      );
    },
    async get(id, signal) {
      return session(
        await request(`checkout/sessions/${checkedId(id)}`, signal),
      );
    },
    async expire(id, signal) {
      return session(
        await request(
          `checkout/sessions/${checkedId(id)}/expire`,
          signal,
          new URLSearchParams(),
        ),
      );
    },
  };
}
