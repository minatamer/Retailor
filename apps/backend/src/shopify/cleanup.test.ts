import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { shopifyFixture } from "../../../../test/fixtures/shopify.js";
import { ShopifyCatalogue } from "./catalogue.js";
import { SHOPIFY_LIMITS } from "@retailor/contracts/shopify";
import { ShopifyCleanup, CLEANUP } from "./cleanup.js";
import { ShopifyWebhooks } from "./webhooks.js";
import { ShopifyRateLimit } from "./rate-limit.js";
import { deny } from "../security/errors.js";
import request from "supertest";
import { createApp } from "../http/app.js";
import { composeRuntime } from "../runtime/compose.js";
import { parseEnvironment } from "../config/environment.js";
import { ShopifyService } from "./service.js";
import { ShopifyLedger, SHOPIFY_MEMORY_RECOVERY_MS } from "./ledger.js";
import { MemoryShopifyStore } from "./storage.js";
import { ShopifyAccessRejected } from "./provider.js";

const open: Awaited<ReturnType<typeof shopifyFixture>>[] = [];
async function setup() {
  const h = await shopifyFixture();
  open.push(h);
  const catalogue = new ShopifyCatalogue(h.auth, h.provider),
    cleanup = new ShopifyCleanup(h.auth, catalogue),
    webhooks = new ShopifyWebhooks(h.auth, "fixture-test-only");
  const send = () =>
    catalogue.export(h.cookie, h.proof, h.input, false, h.signal());
  const end = () => cleanup.request(h.cookie, h.proof, "workspace");
  const sweep = () => cleanup.sweep(h.signal(), h.cookie, h.proof, "workspace");
  const current = () => h.ledger.inspect((data) => data.installations[0]!);
  const webhook = async (
    topic = "app/uninstalled",
    delivery = "delivery-1",
    body: object = { id: 1, myshopify_domain: h.shop },
  ) => {
    const raw = Buffer.from(JSON.stringify(body));
    return webhooks.accept(
      raw,
      createHmac("sha256", "fixture-test-only").update(raw).digest("base64"),
      topic,
      delivery,
    );
  };
  return {
    ...h,
    catalogue,
    cleanup,
    webhooks,
    send,
    end,
    sweep,
    current,
    webhook,
  };
}

it("requires the matching cookie, tab proof and workspace for manual removal", async () => {
  const h = await setup();
  await h.send();
  const remove = vi.spyOn(h.provider, "remove");
  await expect(
    h.cleanup.request(h.cookie, "b".repeat(64), "workspace"),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    h.cleanup.sweep(h.signal(), h.cookie, h.proof, "foreign"),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(remove).not.toHaveBeenCalled();
  expect((await h.current()).endedAt).toBeNull();
});

afterEach(async () => {
  await Promise.all(open.splice(0).map((h) => h.close()));
});

describe("explicit process-memory Shopify removal", () => {
  it("retries an ordinary transient removal failure only on the next explicit request, without an obsolete worker delay", async () => {
    const h = await setup();
    await h.send();
    const remove = vi
      .spyOn(h.provider, "remove")
      .mockRejectedValueOnce(new Error("temporary failure"));
    await h.end();
    await h.sweep();
    expect(remove).toHaveBeenCalledTimes(1);
    expect((await h.current()).state).toBe("cleanup_pending");
    await h.end();
    await h.sweep();
    expect(remove).toHaveBeenCalledTimes(2);
    expect((await h.current()).state).toBe("cleaned");
    expect(h.provider.snapshot(h.shop)).toHaveLength(0);
  });
  it.each(["disconnect", "end"] as const)(
    "only %s's explicit Disconnect variant removes remote products",
    async (operation) => {
      const h = await setup();
      await h.send();
      const remove = vi.spyOn(h.provider, "remove");
      const app = createApp(
        {
          ...composeRuntime(parseEnvironment({}), () => "req_manual"),
          shopify: h.auth,
          shopifyCatalogue: h.catalogue,
          shopifyCleanup: h.cleanup,
        },
        () => {},
      );
      const response = await request(app)
        .post(`/v1/shopify/${operation}`)
        .set("Origin", "http://127.0.0.1:4310")
        .set("Cookie", `retailor_shopify=${h.cookie}`)
        .set("x-retailor-shopify-tab", h.proof)
        .send({ schemaVersion: 1, workspaceId: "workspace" });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        ended: true,
        state: operation === "disconnect" ? "cleaned" : "disconnected",
      });
      expect(remove).toHaveBeenCalledTimes(operation === "disconnect" ? 1 : 0);
      expect(h.provider.snapshot(h.shop)).toHaveLength(
        operation === "disconnect" ? 0 : 1,
      );
      if (operation === "end")
        expect(await h.ledger.inspect((data) => data.installations)).toEqual(
          [],
        );
    },
  );
  it("retains truthful disconnected progress if the hosted first pass fails", async () => {
    const h = await setup();
    await h.send();
    vi.spyOn(h.cleanup, "sweep").mockRejectedValueOnce(
      new Error("PRIVATE_STORAGE_FAILURE"),
    );
    const app = createApp({
      ...composeRuntime(parseEnvironment({}), () => "req_hosted_pending"),
      shopify: h.auth,
      shopifyCatalogue: h.catalogue,
      shopifyCleanup: h.cleanup,
    });
    const response = await request(app)
      .post("/v1/shopify/disconnect")
      .set("Origin", "http://127.0.0.1:4310")
      .set("Cookie", `retailor_shopify=${h.cookie}`)
      .set("x-retailor-shopify-tab", h.proof)
      .send({ schemaVersion: 1, workspaceId: "workspace" });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      ended: true,
      state: "cleanup_pending",
    });
    expect(JSON.stringify(response.body)).not.toContain(
      "PRIVATE_STORAGE_FAILURE",
    );
    expect((await h.current()).products[0]?.state).toBe("ready");
  });
  it("does no work for an already cancelled removal request", async () => {
    const h = await setup(),
      owner = new AbortController();
    owner.abort();
    await expect(
      h.cleanup.sweep(owner.signal, h.cookie, h.proof, "workspace"),
    ).rejects.toThrow();
    expect((await h.current()).lease).toBeNull();
  });
  it.each(["reset", "expire", "unknown"] as const)(
    "reclaims only a never-dispatched authorization reservation after %s",
    async (ending) => {
      const h = await setup(),
        shop = "abandoned.myshopify.com";
      const first = await h.auth.session(undefined, {
        schemaVersion: 1,
        workspaceId: "first",
        createdAt: h.clock(),
      });
      await h.auth.connect(first.cookie, first.result.tabProof, {
        schemaVersion: 1,
        workspaceId: "first",
        returnTo: "onboarding",
      });
      const selected = await h.auth.install(
        first.cookie,
        h.provider.installQuery(shop, h.clock()),
      );
      const exchange = vi.spyOn(h.provider, "exchange");
      if (ending === "unknown") {
        exchange.mockRejectedValueOnce(new Error("Unknown exchange result"));
        expect(
          (
            await h.auth.callback(
              first.cookie,
              h.provider.consent(
                shop,
                new URL(selected.authorizationUrl).searchParams.get("state")!,
                true,
                h.clock(),
              ),
              h.signal(),
            )
          ).outcome,
        ).toBe("needs_attention");
      }
      if (ending === "expire") h.advance(600001);
      else
        await h.cleanup.request(first.cookie, first.result.tabProof, "first");
      const second = await h.auth.session(undefined, {
        schemaVersion: 1,
        workspaceId: "second",
        createdAt: h.clock(),
      });
      await h.auth.connect(second.cookie, second.result.tabProof, {
        schemaVersion: 1,
        workspaceId: "second",
        returnTo: "connections",
      });
      const selecting = h.auth.install(
        second.cookie,
        h.provider.installQuery(shop, h.clock()),
      );
      if (ending === "unknown") {
        await expect(selecting).rejects.toMatchObject({ code: "BUSY" });
        expect(exchange).toHaveBeenCalledTimes(1);
      } else {
        expect(new URL((await selecting).authorizationUrl).hostname).toBe(shop);
        await expect(
          h.auth.callback(
            first.cookie,
            h.provider.consent(
              shop,
              new URL(selected.authorizationUrl).searchParams.get("state")!,
              true,
              h.clock(),
            ),
            h.signal(),
          ),
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
        expect(exchange).not.toHaveBeenCalled();
      }
    },
  );
  it("cancels an unselected attempt on reset before it can reserve a store", async () => {
    const h = await setup();
    const issued = await h.auth.session(h.cookie, {
      schemaVersion: 1,
      workspaceId: "unselected",
      createdAt: h.clock(),
    });
    await h.auth.connect(issued.cookie, issued.result.tabProof, {
      schemaVersion: 1,
      workspaceId: "unselected",
      returnTo: "onboarding",
    });
    await h.cleanup.request(
      issued.cookie,
      issued.result.tabProof,
      "unselected",
    );
    await expect(
      h.auth.install(
        issued.cookie,
        h.provider.installQuery("other.myshopify.com", h.clock()),
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(
      await h.ledger.inspect((data) =>
        data.installations.map((item) => item.shop),
      ),
    ).toEqual([h.shop]);
  });
  it("blocks foreground and cleanup work after native access is rejected", async () => {
    const h = await setup();
    await h.send();
    const read = vi
      .spyOn(h.provider, "read")
      .mockRejectedValue(new ShopifyAccessRejected());
    const result = await h.auth.status(h.cookie, h.proof, "workspace");
    await expect(
      h.catalogue.check(
        h.cookie,
        h.proof,
        "workspace",
        result.exports[0]!.id,
        h.signal(),
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await h.current()).accessBlocked).toBe(true);
    await h.end();
    await h.sweep();
    expect(read).toHaveBeenCalledTimes(1);
    expect((await h.current()).state).toBe("needs_attention");
    expect(h.provider.snapshot(h.shop)).toHaveLength(1);
  });
  it("does not retain rotated credentials returned after memory expiry", async () => {
    const h = await setup();
    await h.end();
    const deadline = (await h.current()).expiresAt + SHOPIFY_MEMORY_RECOVERY_MS;
    h.advance(deadline - h.clock() - 1);
    vi.spyOn(h.provider, "refresh").mockImplementationOnce(
      async (_shop, tokens) => {
        h.advance(1);
        return {
          ...tokens,
          access: "late_rotated_access",
          expiresAt: h.clock() + 3600000,
        };
      },
    );
    const work = vi.fn();
    await expect(
      h.auth.withRemoval(
        h.shop,
        h.signal(),
        () => {},
        work,
        (await h.current()).bindingId,
      ),
    ).rejects.toMatchObject({ code: "STALE" });
    expect(work).not.toHaveBeenCalled();
    expect(await h.ledger.inspect((data) => data.installations)).toEqual([]);
  });
  it("caps uncertain uninstall reconciliation without replaying the mutation", async () => {
    const h = await setup();
    await h.end();
    const uninstall = vi
      .spyOn(h.provider, "uninstall")
      .mockRejectedValue(new Error("lost response"));
    const identity = vi.spyOn(h.provider, "identity");
    await h.sweep();
    for (let n = 1; n < CLEANUP.attempts; n++) {
      h.advance((await h.current()).maintenanceDue - h.clock());
      await h.sweep();
    }
    h.advance(60000);
    await h.sweep();
    expect(uninstall).toHaveBeenCalledTimes(1);
    expect(identity).toHaveBeenCalledTimes(7);
    expect((await h.current()).maintenanceAttempts).toBe(8);
  });
  it("preserves the per-shop hourly allowance after a verified disconnect and reconnect", async () => {
    const h = await setup();
    await h.end();
    await h.sweep();
    await h.ledger.transact((data) => {
      data.installations[0]!.calls = {
        start: h.clock(),
        count: SHOPIFY_LIMITS.userCallsPerHour - 1,
      };
    });
    const connect = await h.begin();
    const exchange = vi.spyOn(h.provider, "exchange");
    await expect(
      h.auth.callback(
        h.cookie,
        h.provider.consent(
          h.shop,
          new URL(connect.authorizationUrl).searchParams.get("state")!,
          true,
          h.clock(),
        ),
        h.signal(),
      ),
    ).rejects.toMatchObject({ code: "BUSY" });
    expect(exchange).not.toHaveBeenCalled();
  });
  it("refuses a different immutable store identity during retained-ledger reauthorization", async () => {
    const h = await setup();
    await h.send();
    await h.ledger.transact((data) => {
      data.installations[0]!.state = "needs_attention";
    });
    const identity = h.provider.identity.bind(h.provider);
    vi.spyOn(h.provider, "identity").mockImplementation(async (...args) => ({
      ...(await identity(...args)),
      id: "gid://shopify/Shop/2",
    }));
    const connect = await h.begin();
    const result = await h.auth.callback(
      h.cookie,
      h.provider.consent(
        h.shop,
        new URL(connect.authorizationUrl).searchParams.get("state")!,
        true,
        h.clock(),
      ),
      h.signal(),
    );
    expect(result.outcome).toBe("needs_attention");
    expect((await h.current()).shopId).toBe("gid://shopify/Shop/1");
  });
  it("releases every occupied slot after verified disconnect and reconnect", async () => {
    const h = await setup();
    for (let n = 0; n < 15; n++) {
      const input = structuredClone(h.input);
      input.product.id = `tee_${n}`;
      await h.catalogue.export(h.cookie, h.proof, input, false, h.signal());
    }
    await h.end();
    await h.sweep();
    const connection = await h.begin();
    await h.auth.callback(
      h.cookie,
      h.provider.consent(
        h.shop,
        new URL(connection.authorizationUrl).searchParams.get("state")!,
        true,
        h.clock(),
      ),
      h.signal(),
    );
    const extra = structuredClone(h.input);
    extra.product.id = "after_reconnect";
    const create = vi.spyOn(h.provider, "create");
    expect(
      (await h.auth.status(h.cookie, h.proof, "workspace")).exportSlotsUsed,
    ).toBe(0);
    expect(
      (await h.catalogue.export(h.cookie, h.proof, extra, false, h.signal()))
        .export.state,
    ).toBe("ready");
    expect(create).toHaveBeenCalledTimes(1);
  }, 15000);
  it("removes only the requesting connection, leaves other ended sessions untouched and stays within its call cap", async () => {
    const h = await setup();
    await h.send();
    await h.end();
    const before = await h.current();
    await h.ledger.transact((data) => {
      const other = structuredClone(before);
      other.shop = "other.myshopify.com";
      other.bindingId = "e".repeat(64);
      data.installations.push(other);
      data.bindings.push({
        ...data.bindings[0]!,
        id: other.bindingId,
        shop: other.shop,
        workspaceId: "foreign_workspace",
      });
    });
    const result = await h.sweep();
    expect(result.calls).toBeLessThanOrEqual(CLEANUP.calls);
    expect(result.visited).toBe(1);
    expect((await h.current()).state).toBe("cleaned");
    expect(
      await h.ledger.inspect(
        (data) => data.installations[1]?.products[0]?.state,
      ),
    ).toBe("ready");
    expect(
      await h.ledger.inspect((data) => data.installations[1]?.tokens),
    ).not.toBeNull();
  });
  it("aborts an outstanding provider operation at the fifty-five second sweep deadline", async () => {
    const h = await setup();
    await h.send();
    await h.end();
    let entered!: () => void;
    const waiting = new Promise<void>((resolve) => {
      entered = resolve;
    });
    vi.spyOn(h.provider, "remove").mockImplementation(async (context) => {
      entered();
      await new Promise<void>((_resolve, reject) => {
        context.signal.addEventListener(
          "abort",
          () => reject(new Error("aborted")),
          { once: true },
        );
      });
      return false;
    });
    vi.useFakeTimers();
    try {
      const running = h.sweep();
      await waiting;
      await vi.advanceTimersByTimeAsync(55000);
      await running;
      expect((await h.current()).lease).toBeNull();
      expect((await h.current()).products[0]?.state).toBe("removal_pending");
      expect((await h.current()).tokens).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it("loses removal authority after restart and leaves earlier exports in Shopify", async () => {
    const h = await setup();
    await h.send();
    await h.auth.close();
    const auth = new ShopifyService(
      new ShopifyLedger(
        new MemoryShopifyStore(),
        "f".repeat(64),
        "fixture-app",
        h.clock,
      ),
      h.provider,
      "fixture-app",
      h.clock,
    );
    try {
      const cleanup = new ShopifyCleanup(
        auth,
        new ShopifyCatalogue(auth, h.provider),
      );
      await expect(
        cleanup.request(h.cookie, h.proof, "workspace"),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        cleanup.sweep(h.signal(), h.cookie, h.proof, "workspace"),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(h.provider.snapshot(h.shop)).toHaveLength(1);
      expect(await auth.ledger.inspect((data) => data.installations)).toEqual(
        [],
      );
    } finally {
      await auth.close();
    }
  });
  it("prevents two simultaneous manual requests from deleting or uninstalling concurrently", async () => {
    const h = await setup();
    await h.send();
    await h.end();
    let release!: () => void, entered!: () => void;
    const waiting = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const original = h.provider.remove.bind(h.provider);
    const remove = vi
      .spyOn(h.provider, "remove")
      .mockImplementationOnce(async (...args) => {
        entered();
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return original(...args);
      });
    const first = h.sweep();
    await waiting;
    const other = new ShopifyCleanup(h.auth, h.catalogue);
    expect(
      (await other.sweep(h.signal(), h.cookie, h.proof, "workspace")).calls,
    ).toBe(0);
    release();
    await first;
    expect(remove).toHaveBeenCalledTimes(1);
    expect((await h.current()).state).toBe("cleaned");
  });
  it("removes one owned product while preserving connection and a merchant sentinel", async () => {
    const h = await setup(),
      result = await h.send(),
      remote = h.provider.snapshot(h.shop)[0]!;
    h.provider.seed(h.shop, {
      ...remote,
      id: "gid://shopify/Product/999",
      handle: "sentinel",
      metafield: null,
    });
    await h.cleanup.request(h.cookie, h.proof, "workspace", result.export.id);
    await expect(h.send()).rejects.toMatchObject({ code: "STALE" });
    await h.sweep();
    expect(h.provider.snapshot(h.shop).map((product) => product.id)).toEqual([
      "gid://shopify/Product/999",
    ]);
    expect((await h.current()).state).toBe("connected");
    expect((await h.current()).products[0]?.state).toBe("removed");
    expect((await h.current()).tokens).not.toBeNull();
  });
  it("deletes before uninstall, erases credentials, and handles a zero-product end", async () => {
    const h = await setup();
    await h.send();
    const remove = vi.spyOn(h.provider, "remove"),
      original = h.provider.uninstall.bind(h.provider);
    const uninstall = vi
      .spyOn(h.provider, "uninstall")
      .mockImplementation(async (context) => {
        expect(h.provider.snapshot(h.shop)).toHaveLength(0);
        expect(remove).toHaveBeenCalledTimes(1);
        return original(context);
      });
    expect((await h.end()).state).toBe("cleanup_pending");
    await h.sweep();
    expect((await h.current()).state).toBe("cleaned");
    expect((await h.current()).tokens).toBeNull();
    expect(uninstall).toHaveBeenCalledTimes(1);
    await h.sweep();
    expect(uninstall).toHaveBeenCalledTimes(1);
    const empty = await setup();
    await empty.end();
    await empty.sweep();
    expect((await empty.current()).state).toBe("cleaned");
  });
  it("expires authorization and lazily forgets retained memory without remote cleanup", async () => {
    const h = await setup();
    await h.send();
    const remove = vi.spyOn(h.provider, "remove"),
      uninstall = vi.spyOn(h.provider, "uninstall");
    h.advance(7200000);
    await expect(
      h.auth.status(h.cookie, h.proof, "workspace"),
    ).rejects.toMatchObject({ code: "STALE" });
    expect(h.provider.snapshot(h.shop)).toHaveLength(1);
    h.advance(SHOPIFY_MEMORY_RECOVERY_MS);
    expect(await h.ledger.inspect((data) => data.installations)).toEqual([]);
    expect(await h.ledger.inspect((data) => data.bindings)).toEqual([]);
    // Lazy reads actually discard expired encrypted memory, even if the clock moves back.
    h.advance(-SHOPIFY_MEMORY_RECOVERY_MS);
    expect(await h.ledger.inspect((data) => data.installations)).toEqual([]);
    expect(remove).not.toHaveBeenCalled();
    expect(uninstall).not.toHaveBeenCalled();
  });
  it("records late creates after end and cleans them after the foreground lease releases", async () => {
    const h = await setup(),
      original = h.provider.create.bind(h.provider);
    vi.spyOn(h.provider, "create").mockImplementationOnce(async (...args) => {
      const result = await original(...args);
      await h.end();
      await h.sweep();
      expect(h.provider.snapshot(h.shop)).toHaveLength(1);
      return result;
    });
    await expect(h.send()).rejects.toMatchObject({ code: "STALE" });
    expect((await h.current()).products[0]?.remoteId).toBeTruthy();
    await h.sweep();
    expect(h.provider.snapshot(h.shop)).toHaveLength(0);
    expect((await h.current()).state).toBe("cleaned");
  });
  it("honors Retry-After, caps attempts and erases credentials even if cleanup never succeeds", async () => {
    const h = await setup();
    await h.send();
    await h.end();
    const remove = vi
      .spyOn(h.provider, "remove")
      .mockRejectedValue(new ShopifyRateLimit(3600000));
    await h.sweep();
    expect(remove).toHaveBeenCalledTimes(1);
    h.advance(60000);
    await h.sweep();
    expect(remove).toHaveBeenCalledTimes(1);
    for (let n = 2; n <= 8; n++) {
      h.advance((await h.current()).products[0]!.cleanupDue - h.clock());
      await h.sweep();
      expect(remove).toHaveBeenCalledTimes(n);
    }
    await h.sweep();
    expect(remove).toHaveBeenCalledTimes(8);
    expect((await h.current()).state).toBe("needs_attention");
    h.advance(
      (await h.current()).expiresAt +
        SHOPIFY_MEMORY_RECOVERY_MS -
        1 -
        h.clock(),
    );
    expect((await h.current()).tokens).not.toBeNull();
    h.advance(1);
    expect(await h.ledger.inspect((data) => data.installations)).toEqual([]);
  });
  it("does not blindly replay an unknown uninstall", async () => {
    const h = await setup();
    await h.end();
    const uninstall = vi
      .spyOn(h.provider, "uninstall")
      .mockRejectedValueOnce(new Error("lost uninstall result"));
    await h.sweep();
    h.advance(120000);
    await h.sweep();
    expect(uninstall).toHaveBeenCalledTimes(1);
    expect((await h.current()).uninstallDispatched).toBe(true);
    expect((await h.current()).state).toBe("needs_attention");
  });
  it("exports with the live boundary selected without a worker heartbeat", async () => {
    const h = await setup();
    Object.defineProperty(h.provider, "simulated", { value: false });
    h.advance(120001);
    expect((await h.send()).export.state).toBe("ready");
    expect(h.provider.snapshot(h.shop)).toHaveLength(1);
  });
});

describe("signed lifecycle and privacy deliveries", () => {
  it("review regression: own uninstall delivery preserves verified cleaned state", async () => {
    const h = await setup();
    await h.end();
    await h.sweep();
    await h.webhook();
    expect((await h.current()).state).toBe("cleaned");
  });
  it("review regression: a newer delivery is not discarded by an older identity probe", async () => {
    const h = await setup();
    await h.webhook();
    const identity = h.provider.identity.bind(h.provider);
    vi.spyOn(h.provider, "identity").mockImplementationOnce(async (...args) => {
      const result = await identity(...args);
      await h.webhook("shop/redact", "newer-redaction", {
        shop_id: 1,
        shop_domain: h.shop,
      });
      return result;
    });
    await h.sweep();
    expect((await h.current()).notice).toBe("redact");
    expect((await h.current()).state).toBe("needs_attention");
  });
  it("review regression: an uncertain foreground refresh is not replayed by maintenance", async () => {
    const h = await setup();
    h.advance(3590000);
    const refresh = vi
      .spyOn(h.provider, "refresh")
      .mockRejectedValueOnce(new Error("lost rotated credentials"));
    await expect(
      h.auth.withConnection(
        h.cookie,
        h.proof,
        "workspace",
        h.signal(),
        async () => {},
      ),
    ).rejects.toThrow("lost rotated credentials");
    await h.end();
    await h.sweep();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect((await h.current()).refreshUnknown).toBe(true);
  });
  it("reconnects the same unexpired proof only for retained cleanup without extending the session", async () => {
    const h = await setup();
    await h.send();
    const before = await h.current();
    vi.spyOn(h.provider, "identity").mockImplementationOnce(async () =>
      deny("FORBIDDEN", 403),
    );
    await h.webhook();
    await h.sweep();
    const connect = await h.begin();
    const params = {
      code: "recovery",
      shop: h.shop,
      state: new URL(connect.authorizationUrl).searchParams.get("state")!,
      timestamp: String(Math.floor(h.clock() / 1000)),
    };
    const canonical = Object.entries(params)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => `${key}=${value}`)
      .join("&");
    await h.auth.callback(
      h.cookie,
      new URLSearchParams({
        ...params,
        hmac: createHmac("sha256", "fixture-test-only")
          .update(canonical)
          .digest("hex"),
      }).toString(),
      h.signal(),
    );
    const recovered = await h.current();
    expect(recovered.state).toBe("cleanup_pending");
    expect(recovered.expiresAt).toBe(before.expiresAt);
    expect(recovered.products[0]?.remoteId).toBe(before.products[0]?.remoteId);
    await h.sweep();
    expect((await h.current()).state).toBe("cleaned");
  });
  it("verifies bounded raw HTTP bytes and retains the private bridge Origin requirement", async () => {
    const h = await setup();
    const app = createApp(
      {
        ...composeRuntime(parseEnvironment({}), () => "req_webhook"),
        shopify: h.auth,
        shopifyCatalogue: h.catalogue,
        shopifyCleanup: h.cleanup,
        shopifyWebhooks: h.webhooks,
      },
      () => {},
    );
    const body = JSON.stringify({ id: 1, myshopify_domain: h.shop });
    const post = (signature: string) =>
      request(app)
        .post("/v1/shopify/webhook")
        .set("Origin", "http://127.0.0.1:4310")
        .set("Content-Type", "application/json")
        .set("x-shopify-topic", "app/uninstalled")
        .set("x-shopify-webhook-id", "http-delivery")
        .set("x-shopify-hmac-sha256", signature)
        .send(body);
    expect(
      (await request(app).post("/v1/shopify/webhook").send({})).status,
    ).toBe(403);
    expect((await post("a".repeat(43) + "=")).status).toBe(401);
    expect(
      (
        await post(
          createHmac("sha256", "fixture-test-only")
            .update(body)
            .digest("base64"),
        )
      ).body.accepted,
    ).toBe(true);
    const ended = await request(app)
      .post("/v1/shopify/disconnect")
      .set("Origin", "http://127.0.0.1:4310")
      .set("Cookie", `retailor_shopify=${h.cookie}`)
      .set("x-retailor-shopify-tab", h.proof)
      .send({ schemaVersion: 1, workspaceId: "workspace" });
    expect(ended.status).toBe(200);
    expect(ended.body.state).toBe("cleaned");
  });
  it("rejects invalid/raw-modified/oversized signatures and prevents topic/header substitution", async () => {
    const h = await setup();
    await expect(
      h.webhooks.accept(Buffer.from("{"), undefined, "shop/redact", "id"),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      h.webhooks.accept(new Uint8Array(65537), "x", "shop/redact", "id"),
    ).rejects.toMatchObject({ status: 413 });
    await expect(
      h.webhook("shop/redact", "x", {
        shop_id: 1,
        shop_domain: h.shop,
        customer: { id: 4 },
      }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect((await h.current()).state).toBe("connected");
  });
  it("acknowledges without refresh and preserves a current install after a stale uninstall", async () => {
    const h = await setup();
    const refresh = vi.spyOn(h.provider, "refresh"),
      identity = vi.spyOn(h.provider, "identity");
    await h.webhook();
    await h.webhook();
    expect(refresh).not.toHaveBeenCalled();
    expect(identity).not.toHaveBeenCalled();
    expect(await h.ledger.inspect((data) => data.deliveries.length)).toBe(1);
    expect((await h.current()).state).toBe("needs_attention");
    await h.sweep();
    expect((await h.current()).state).toBe("connected");
    expect((await h.current()).tokens).not.toBeNull();
  });
  it("reports externally revoked access honestly and erases applicable redacted metadata", async () => {
    const h = await setup();
    await h.send();
    vi.spyOn(h.provider, "identity").mockImplementation(async () =>
      deny("FORBIDDEN", 403),
    );
    await h.webhook();
    await h.sweep();
    expect((await h.current()).state).toBe("needs_attention");
    expect((await h.current()).tokens).toBeNull();
    expect(h.provider.snapshot(h.shop)).toHaveLength(1);
    await h.webhook("shop/redact", "redaction", {
      shop_id: 1,
      shop_domain: h.shop,
    });
    expect(await h.ledger.inspect((data) => data.installations)).toEqual([]);
  });
});
