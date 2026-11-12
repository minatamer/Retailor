import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { parseEnvironment } from "./environment.js";
import { composeRuntime } from "../runtime/compose.js";
import { createApp } from "../http/app.js";
import { MemoryShopifyStore } from "../shopify/storage.js";
import { configuredShopify } from "./shopify.js";
import { SHOPIFY_APP, SHOPIFY_HOSTED } from "./shopify-app.js";
import type { Environment } from "./environment.js";

const credentials = {
  SHOPIFY_CLIENT_SECRET: "test-only-secret",
  SHOPIFY_ENCRYPTION_KEY: "a".repeat(64),
};
const appConfig = {
  ...SHOPIFY_APP,
  clientId: "test-app",
};
const runtimeWith = (env: Environment, app = appConfig) =>
  composeRuntime(
    env,
    () => "req_config",
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    (environment) => configuredShopify(environment, app),
  );
describe("inert Shopify runtime configuration", () => {
  it("allows explicit keyless simulation, exercises consent without Shopify HTTP, and rejects it in production", async () => {
    const fixtureConfig = { ...appConfig, provider: "fixture" as const };
    expect(
      configuredShopify(
        parseEnvironment({
          APP_ENV: "production",
          FAKE_MODE: "false",
          FRONTEND_ORIGIN: "https://retailor.example",
        }),
        fixtureConfig,
      ),
    ).toBeUndefined();
    const runtime = runtimeWith(parseEnvironment({}), fixtureConfig);
    const app = createApp(runtime, () => {});
    const post = (operation: string, body: object, cookie = "", proof = "") =>
      request(app)
        .post(`/v1/shopify/${operation}`)
        .set("Origin", "http://127.0.0.1:4310")
        .set("Cookie", cookie)
        .set("x-retailor-shopify-tab", proof)
        .send(body);
    try {
      const initial = await post("session", {
        schemaVersion: 1,
        workspaceId: "fixture_workspace",
        createdAt: Date.now(),
      });
      const cookie = (
        initial.headers["set-cookie"] as unknown as string[]
      )[0]!.split(";")[0]!;
      const proof = initial.body.tabProof as string,
        control = { schemaVersion: 1, workspaceId: "fixture_workspace" };
      const connect = () =>
        post(
          "connect",
          {
            ...control,
            returnTo: "connections",
          },
          cookie,
          proof,
        );
      expect((await connect()).status).toBe(200);
      expect(
        (await post("simulate", { ...control, approved: false }, cookie, proof))
          .body.outcome,
      ).toBe("cancelled");
      expect((await post("status", control, cookie, proof)).body.state).toBe(
        "disconnected",
      );
      await connect();
      expect(
        (
          await post(
            "simulate",
            { ...control, approved: true },
            cookie,
            "a".repeat(64),
          )
        ).status,
      ).toBe(403);
      expect(
        (await post("simulate", { ...control, approved: true }, cookie, proof))
          .body.outcome,
      ).toBe("connected");
      const status = (await post("status", control, cookie, proof)).body;
      expect(status.simulated).toBe(true);
      expect(status.exports).toEqual([]);
      const products = (
        await post("products", { ...control, cursor: null }, cookie, proof)
      ).body;
      expect(products.products[0]?.owned).toBe(false);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      await runtime.shopify?.close();
    }
  });
  it("ignores obsolete environment selection and never simulates a keyless normal runtime", () => {
    const runtime = composeRuntime(
      parseEnvironment({
        SHOPIFY_PROVIDER: "fixture",
        SHOPIFY_CLIENT_ID: "old-app",
      }),
      () => "req_default",
    );
    expect(runtime.shopify).toBeUndefined();
    expect(runtime.capabilities.shopify.available).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([
    { env: {}, app: appConfig },
    { env: credentials, app: { ...appConfig, clientId: "" } },
    { env: credentials, app: { ...appConfig, clientId: "app&redirect=evil" } },
    {
      env: credentials,
      app: { ...appConfig, clientId: "https://evil.example" },
    },
    { env: { ...credentials, SHOPIFY_ENCRYPTION_KEY: "bad" }, app: appConfig },
    { env: credentials, app: { ...appConfig, clientId: "a".repeat(201) } },
    { env: credentials, app: { ...appConfig, storageBucket: "obsolete" } },
  ])(
    "refuses incomplete/unsafe app credentials without a fixture fallback",
    ({ env, app }) => {
      const runtime = runtimeWith(parseEnvironment(env), app);
      expect(runtime.shopify).toBeUndefined();
      expect(runtime.capabilities.shopify.available).toBe(false);
      expect(runtime.capabilities.paidEnabled).toBe(false);
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it("constructs live local and production memory-only connections without opening state or dispatching from health/config", async () => {
    const read = vi.spyOn(MemoryShopifyStore.prototype, "read");
    for (const production of [false, true]) {
      const env = parseEnvironment({
        ...credentials,
        ...(production
          ? {
              APP_ENV: "production",
              FAKE_MODE: "false",
              FRONTEND_ORIGIN: SHOPIFY_HOSTED.origin,
            }
          : {}),
      });
      const runtime = production
        ? composeRuntime(env, () => "req_config")
        : runtimeWith(env);
      expect(runtime.shopify).toBeDefined();
      expect(runtime.shopify?.ledger.store).toBeInstanceOf(MemoryShopifyStore);
      expect(runtime.shopify?.provider.simulated).toBe(false);
      const app = createApp(runtime, () => {});
      expect((await request(app).get("/v1/health")).status).toBe(200);
      const config = await request(app).get("/v1/config");
      expect(config.body.shopify.available).toBe(true);
      expect(JSON.stringify(config.body)).not.toContain("test-only-secret");
      expect(read).not.toHaveBeenCalled();
      expect(
        (
          await request(app)
            .post("/internal/shopify/cleanup")
            .set("Origin", env.FRONTEND_ORIGIN)
        ).status,
      ).toBe(404);
      await runtime.shopify?.close();
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([
    { SHOPIFY_CLIENT_SECRET: "" },
    { SHOPIFY_ENCRYPTION_KEY: "" },
    { FRONTEND_ORIGIN: "https://foreign.example" },
  ])("keeps incomplete/foreign production unavailable: %j", (override) => {
    expect(
      configuredShopify(
        parseEnvironment({
          ...credentials,
          APP_ENV: "production",
          FAKE_MODE: "false",
          FRONTEND_ORIGIN: SHOPIFY_HOSTED.origin,
          ...override,
        }),
      ),
    ).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not substitute another production app identity", () => {
    expect(
      configuredShopify(
        parseEnvironment({
          ...credentials,
          APP_ENV: "production",
          FAKE_MODE: "false",
          FRONTEND_ORIGIN: SHOPIFY_HOSTED.origin,
        }),
        appConfig,
      ),
    ).toBeUndefined();
  });
});
