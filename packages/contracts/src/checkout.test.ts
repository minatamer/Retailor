import { describe, expect, it } from "vitest";
import { CheckoutResultSchema, CheckoutUrlSchema } from "./checkout.js";

const origin = "https://checkout.stripe.com";
const session = "cs_test_fixture";

describe("Stripe sandbox checkout destination", () => {
  it.each(["/pay", "/c/pay", "/regional_v2/pay", "/%72egional_v2/pay"])(
    "accepts %s on the browser result and preserves the Stripe fragment",
    (path) => {
      const url = `${origin}${path}/${session}#opaque-fixture`;
      expect(
        CheckoutResultSchema.parse({
          schemaVersion: 1,
          attemptId: "checkout_fixture",
          status: "open",
          currency: "USD",
          total: 7000,
          expiresAt: "2026-11-27T14:00:00.000Z",
          url,
        }).url,
      ).toBe(url);
    },
  );

  it.each([
    `https://example.invalid/regional_v2/pay/${session}`,
    `http://checkout.stripe.com/regional_v2/pay/${session}`,
    `https://checkout.stripe.com:443/regional_v2/pay/${session}`,
    `${origin}/regional_v2/pay/cs_live_fixture`,
    `${origin}/regional_v2/confirm/${session}`,
    `${origin}/region/extra/pay/${session}`,
    `${origin}/regional_v2/pay/${session}/extra`,
    `${origin}/region%2Fextra/pay/${session}`,
    `${origin}/%2e%2e/pay/${session}`,
  ])("rejects a URL outside the sandbox payment route: %s", (url) => {
    expect(CheckoutUrlSchema.safeParse(url).success).toBe(false);
  });
});
