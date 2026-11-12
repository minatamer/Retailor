import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryShopifyStore } from "./storage.js";
import { ShopifyLedger } from "./ledger.js";
import { OperationFailure } from "../security/errors.js";
import { SHOPIFY_LIMITS } from "@retailor/contracts/shopify";

const stores: MemoryShopifyStore[] = [];
async function make() {
  const store = new MemoryShopifyStore();
  stores.push(store);
  return {
    store,
    ledger: new ShopifyLedger(store, "a".repeat(64), "test-app"),
  };
}
afterEach(async () => {
  for (const store of stores.splice(0)) await store.close();
});

describe("bounded memory-only Shopify authority", () => {
  it("serializes admitted foreground changes, caps eight waiters and removes timed-out waiters", async () => {
    const { store, ledger } = await make();
    await ledger.transact((data) =>
      data.dispatches.push({
        kind: "user",
        owner: "e".repeat(64),
        expiresAt: 0,
      }),
    );
    let unblock: () => void = () => {},
      entered: () => void = () => {};
    const barrier = new Promise<void>((resolve) => {
        unblock = resolve;
      }),
      started = new Promise<void>((resolve) => {
        entered = resolve;
      });
    const original = store.read.bind(store);
    vi.spyOn(store, "read").mockImplementationOnce(async () => {
      entered();
      await barrier;
      return original();
    });
    const increment = () =>
      ledger.transact((data) => {
        data.dispatches[0]!.expiresAt++;
      });
    const first = increment();
    await started;
    const waiting = Array.from({ length: 8 }, increment);
    await expect(increment()).rejects.toMatchObject({ code: "BUSY" });
    unblock();
    await Promise.all([first, ...waiting]);
    expect(await ledger.inspect((data) => data.dispatches[0]!.expiresAt)).toBe(
      9,
    );

    let finish: () => void = () => {},
      held: () => void = () => {};
    const pause = new Promise<void>((resolve) => {
        finish = resolve;
      }),
      ready = new Promise<void>((resolve) => {
        held = resolve;
      });
    vi.spyOn(store, "read").mockImplementationOnce(async () => {
      held();
      await pause;
      return original();
    });
    const holder = increment();
    await ready;
    vi.useFakeTimers();
    try {
      const timeout = increment().catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(5000);
      expect(await timeout).toMatchObject({ code: "BUSY" });
    } finally {
      vi.useRealTimers();
      finish();
      await holder;
    }
    expect(await ledger.inspect((data) => data.dispatches[0]!.expiresAt)).toBe(
      10,
    );
  });
  it("retries at most three confirmed CAS conflicts and never retries an uncertain storage write", async () => {
    const { store, ledger } = await make();
    await ledger.transact(() => undefined);
    const replace = vi
      .spyOn(store, "replace")
      .mockRejectedValue(new OperationFailure("STALE", 409));
    await expect(ledger.transact(() => undefined)).rejects.toMatchObject({
      code: "STALE",
    });
    expect(replace).toHaveBeenCalledTimes(3);
    replace.mockClear().mockRejectedValue(new Error("unknown-write-result"));
    await expect(ledger.transact(() => undefined)).rejects.toThrow(
      "unknown-write-result",
    );
    expect(replace).toHaveBeenCalledTimes(1);
  });
  it("enforces the opaque storage envelope at the byte limit without replacing it on overflow", async () => {
    const { store } = await make();
    const exact = new Uint8Array(SHOPIFY_LIMITS.ledgerBytes + 4096);
    await store.replace("0", exact);
    const snapshot = await store.read();
    expect(snapshot.bytes?.byteLength).toBe(exact.byteLength);
    await expect(
      store.replace(snapshot.version, new Uint8Array(exact.byteLength + 1)),
    ).rejects.toMatchObject({ code: "TOO_LARGE" });
    expect((await store.read()).version).toBe(snapshot.version);
  });
  it("isolates instances, copies snapshots, rejects stale writes and forgets all bytes on close", async () => {
    const { store, ledger } = await make();
    await ledger.transact((data) =>
      data.dispatches.push({
        kind: "user",
        owner: "f".repeat(64),
        expiresAt: 123,
      }),
    );
    const snapshot = await store.read();
    expect(
      Buffer.from(snapshot.bytes!).includes(Buffer.from("dispatches")),
    ).toBe(false);
    const independent = await make();
    expect(await independent.ledger.inspect((data) => data.dispatches)).toEqual(
      [],
    );
    snapshot.bytes!.fill(0);
    expect(await ledger.inspect((data) => data.dispatches[0]?.expiresAt)).toBe(
      123,
    );
    await ledger.transact((data) => {
      data.dispatches[0]!.expiresAt = 124;
    });
    await expect(
      store.replace(snapshot.version, snapshot.bytes!),
    ).rejects.toMatchObject({ code: "STALE" });
    await ledger.close();
    await expect(store.read()).rejects.toMatchObject({ code: "UNAVAILABLE" });
    await expect(store.replace("2", new Uint8Array())).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
    const restarted = await make();
    expect(await restarted.ledger.inspect((data) => data.dispatches)).toEqual(
      [],
    );
  });
  it("rejects wrong keys, app identity and modified ciphertext in the same process", async () => {
    const { store, ledger } = await make();
    await ledger.transact(() => undefined);
    await expect(
      new ShopifyLedger(store, "b".repeat(64), "test-app").inspect(
        (data) => data,
      ),
    ).rejects.toMatchObject({ code: "UNAVAILABLE" });
    await expect(
      new ShopifyLedger(store, "a".repeat(64), "other-app").inspect(
        (data) => data,
      ),
    ).rejects.toMatchObject({ code: "UNAVAILABLE" });
    const snapshot = await store.read();
    snapshot.bytes![28] = snapshot.bytes![28]! ^ 1;
    await store.replace(snapshot.version, snapshot.bytes!);
    await expect(ledger.inspect((data) => data)).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
  });
});
