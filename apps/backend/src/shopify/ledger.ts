import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { SHOPIFY_LIMITS } from "@retailor/contracts/shopify";
import { deny, OperationFailure } from "../security/errors.js";
import { LedgerSchema, emptyLedger } from "./model.js";
import type { LedgerData } from "./model.js";
import type { ShopifyStore } from "./storage.js";

// Lazy memory expiry does no provider work. The original two-hour session is
// followed by at most24h for explicit removal in this same server process.
export const SHOPIFY_MEMORY_RECOVERY_MS = 86_400_000;

/** Bounded process-local transactions; no persistence or replica coordination. */
export class ShopifyLedger {
  private busy = false;
  private waiters: {
    resolve: () => void;
    reject: (error: unknown) => void;
    timer: ReturnType<typeof setTimeout>;
  }[] = [];
  private readonly key: Buffer;
  private readonly aad: Buffer;
  constructor(
    readonly store: ShopifyStore,
    key: string,
    appId: string,
    private readonly clock: () => number = Date.now,
  ) {
    if (!/^[a-f0-9]{64}$/u.test(key) || !appId) deny("UNAVAILABLE", 503);
    this.key = Buffer.from(key, "hex");
    this.aad = Buffer.from(`retailor:shopify:v1:${appId}`);
  }
  private decode(bytes: Uint8Array | null): LedgerData {
    if (!bytes) return emptyLedger();
    try {
      if (
        bytes.byteLength < 29 ||
        bytes.byteLength > SHOPIFY_LIMITS.ledgerBytes + 28
      )
        return deny("UNAVAILABLE", 503);
      const input = Buffer.from(bytes),
        decipher = createDecipheriv(
          "aes-256-gcm",
          this.key,
          input.subarray(0, 12),
        );
      decipher.setAAD(this.aad);
      decipher.setAuthTag(input.subarray(12, 28));
      const plain = Buffer.concat([
        decipher.update(input.subarray(28)),
        decipher.final(),
      ]);
      return LedgerSchema.parse(JSON.parse(plain.toString("utf8")));
    } catch {
      return deny("UNAVAILABLE", 503);
    }
  }
  private prune(data: LedgerData) {
    const now = this.clock();
    const before =
      data.installations.length + data.bindings.length + data.deliveries.length;
    data.installations = data.installations.filter((item) => {
      const active = item.lease !== null && item.lease.expiresAt > now;
      if (!data.bindings.some((binding) => binding.id === item.bindingId))
        return active;
      return item.expiresAt + SHOPIFY_MEMORY_RECOVERY_MS > now || active;
    });
    data.bindings = data.bindings.filter(
      (item) =>
        item.expiresAt + SHOPIFY_MEMORY_RECOVERY_MS > now ||
        data.installations.some(
          (installation) => installation.bindingId === item.id,
        ),
    );
    data.deliveries = data.deliveries.filter((item) => item.expiresAt > now);
    return (
      before !==
      data.installations.length + data.bindings.length + data.deliveries.length
    );
  }
  private encode(data: LedgerData) {
    const plain = Buffer.from(JSON.stringify(LedgerSchema.parse(data)));
    if (plain.length > SHOPIFY_LIMITS.ledgerBytes)
      return deny("TOO_LARGE", 413);
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", this.key, iv);
    cipher.setAAD(this.aad);
    const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  }
  private async acquire() {
    if (!this.busy) {
      this.busy = true;
      return;
    }
    if (this.waiters.length >= 8) return deny("BUSY", 429);
    await new Promise<void>((resolve, reject) => {
      const waiter: (typeof this.waiters)[number] = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index >= 0) this.waiters.splice(index, 1);
          reject(new OperationFailure("BUSY", 429));
        }, 5000),
      };
      this.waiters.push(waiter);
    });
  }
  private release() {
    const next = this.waiters.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve();
    } else this.busy = false;
  }
  async transact<T>(change: (data: LedgerData) => T): Promise<T> {
    await this.acquire();
    try {
      // A confirmed in-process CAS conflict may replay only this synchronous
      // side-effect-free transform. Never retry provider HTTP.
      for (let attempt = 0; attempt < 3; attempt++) {
        const snapshot = await this.store.read(),
          data = this.decode(snapshot.bytes);
        this.prune(data);
        const result = change(data);
        if (result instanceof Promise) return deny("INVALID_INPUT", 400);
        try {
          await this.store.replace(snapshot.version, this.encode(data));
          return result;
        } catch (error) {
          if (!(
            error instanceof OperationFailure &&
            error.code === "STALE" &&
            attempt < 2
          ))
            throw error;
        }
      }
      return deny("STALE", 409);
    } finally {
      this.release();
    }
  }
  async inspect<T>(read: (data: LedgerData) => T): Promise<T> {
    await this.acquire();
    try {
      const snapshot = await this.store.read(),
        data = this.decode(snapshot.bytes);
      if (this.prune(data))
        await this.store.replace(snapshot.version, this.encode(data));
      return read(data);
    } finally {
      this.release();
    }
  }
  async close() {
    await this.acquire();
    try {
      await this.store.close();
      this.key.fill(0);
    } finally {
      this.release();
    }
  }
}
