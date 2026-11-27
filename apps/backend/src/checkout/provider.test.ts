import { describe, expect, it, vi } from "vitest";
import { stripeSandbox } from "./provider.js";
import { checkoutFixture } from "../../test/checkout-fixture.js";
import { checkoutQuote } from "@retailor/commerce/checkout";
import { failureDiagnostic } from "../http/diagnostics.js";

const validSession = {
  id: "cs_test_result",
  livemode: false,
  status: "open",
  payment_status: "unpaid",
  amount_total: 6000,
  currency: "usd",
  url: "https://checkout.stripe.com/regional_v2/pay/cs_test_result#opaque-fixture",
};

describe("fixed sandbox Stripe transport", () => {
  it("sends visible variants, real selected image URLs, exact discount and per-session name without collecting app payment fields", async () => {
    const input = checkoutFixture();
    const fetcher = vi.fn<typeof fetch>(async (url, init) => {
      const path = String(url);
      expect(init?.redirect).toBe("error");
      if (path.endsWith("/coupons"))
        return Response.json({ id: "coupon_test", livemode: false });
      return Response.json({
        ...validSession,
        amount_total: input.expectedTotal,
      });
    });
    const provider = stripeSandbox(
      "rk_test_fixture",
      "http://127.0.0.1:4310",
      fetcher,
    );
    const session = await provider.create(
      {
        attemptId: input.attemptId,
        quote: checkoutQuote(
          input.graph,
          new Set(input.availablePhotoIds),
          input.scope,
          true,
        ),
        name: input.brand.name,
        theme: input.brand.theme,
        images: new Map([
          ["photo", "https://storage.googleapis.com/private/selected"],
        ]),
        expiresAt: Date.now() + 1_801_000,
      },
      new AbortController().signal,
    );
    expect(session.url).toBe(validSession.url);
    expect(fetcher).toHaveBeenCalledTimes(2);
    const body = fetcher.mock.calls[1]![1]!.body as URLSearchParams;
    expect(body.get("branding_settings[display_name]")).toBe(
      "Moonthread — Demo",
    );
    expect(body.get("line_items[0][price_data][product_data][name]")).toContain(
      "Blue · 30/30",
    );
    expect(body.get("line_items[0][price_data][product_data][images][0]")).toBe(
      "https://storage.googleapis.com/private/selected",
    );
    expect(body.get("line_items[0][quantity]")).toBe("2");
    expect(body.get("discounts[0][coupon]")).toBe("coupon_test");
    expect(body.get("success_url")).toBe(
      "http://127.0.0.1:4310/demo?checkout=success&attempt=checkout_test",
    );
    expect(body.has("customer_email")).toBe(false);
    expect(body.get("adaptive_pricing[enabled]")).toBe("false");
    expect(body.get("allowed_payment_method_types[0]")).toBe("card");
    expect(body.get("wallet_options[link][display]")).toBe("never");
    expect(body.has("saved_payment_method_options[payment_method_save]")).toBe(
      false,
    );
    expect(body.has("payment_intent_data[setup_future_usage]")).toBe(false);
    expect(body.has("customer_creation")).toBe(false);
  });
  it("rejects live keys and keeps upstream authorization errors generic", async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(() =>
      stripeSandbox("sk_live_forbidden", "http://127.0.0.1:4310", fetcher),
    ).toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    const provider = stripeSandbox(
      "sk_test_fixture",
      "http://127.0.0.1:4310",
      fetcher,
    );
    fetcher.mockResolvedValueOnce(
      Response.json(
        { error: { message: "private exception text" } },
        { status: 403 },
      ),
    );
    await expect(
      provider.get("cs_test_result", new AbortController().signal),
    ).rejects.toMatchObject({
      code: "OPERATOR_REQUIRED",
      message: "OPERATOR_REQUIRED",
    });
  });
  it.each([
    {
      response: { ...validSession, livemode: true },
      issue: {
        field: "livemode",
        code: "invalid_value",
        receivedType: "boolean",
      },
    },
    {
      response: {
        ...validSession,
        url: "https://private-provider-data.invalid/checkout/sessions/cs_test_private-provider-data?key=private-provider-data#private-provider-data\\",
      },
      issue: {
        field: "url",
        code: "custom",
        receivedType: "string",
        urlShape: {
          parseable: true,
          exactHttpsPrefix: true,
          host: "other-host",
          exactCheckoutAuthority: false,
          explicitPort: false,
          userInfo: false,
          path: ["checkout", "sessions", "sandbox-session"],
          whitespaceBeforeFragment: false,
          whitespaceInFragment: false,
          backslashBeforeFragment: false,
          backslashInFragment: true,
        },
      },
    },
    {
      response: { ...validSession, currency: null },
      issue: { field: "currency", code: "invalid_value", receivedType: "null" },
    },
    {
      response: { ...validSession, url: undefined },
      issue: { field: "url", code: "invalid_type", receivedType: "missing" },
    },
    {
      response: { ...validSession, id: "cs_test_other" },
      issue: { field: "url", code: "custom", receivedType: "string" },
    },
    {
      response: ["private-provider-data"],
      issue: { field: "response", code: "invalid_type", receivedType: "array" },
    },
  ])(
    "records a private schema diagnostic for $issue.field ($issue.receivedType)",
    async ({ response, issue }) => {
      const input = checkoutFixture();
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValue(Response.json(response));
      const provider = stripeSandbox(
        "rk_test_fixture",
        "http://127.0.0.1:4310",
        fetcher,
      );
      const attempt = provider.create(
        {
          attemptId: input.attemptId,
          quote: checkoutQuote(
            input.graph,
            new Set(input.availablePhotoIds),
            input.scope,
            false,
          ),
          name: input.brand.name,
          theme: input.brand.theme,
          images: new Map([
            ["photo", "https://storage.googleapis.com/private/selected"],
          ]),
          expiresAt: Date.now() + 1_801_000,
        },
        new AbortController().signal,
      );
      await expect(attempt).rejects.toMatchObject({
        code: "UPSTREAM_FAILED",
        status: 502,
        message: "UPSTREAM_FAILED",
      });

      const error = await attempt.catch((failure: unknown) => failure);
      const diagnostic = failureDiagnostic(
        error,
        "req_session_test",
        "/v1/checkout/start",
        "UPSTREAM_FAILED",
        502,
      );
      expect(diagnostic).toMatchObject({
        requestId: "req_session_test",
        operation: "checkout/start",
        exception: "StripeSessionResponseRejected",
        stripeSessionIssues: [issue],
      });
      expect(JSON.stringify(diagnostic)).not.toMatch(
        /private-provider-data|cs_test_result|cs_test_other|opaque-fixture|rk_test_fixture|storage\.googleapis\.com/u,
      );
    },
  );
});
