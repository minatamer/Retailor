import { SHOPIFY_LIMITS } from "@retailor/contracts/shopify";
import { deny } from "../security/errors.js";

export interface BlobSnapshot {
  version: string;
  bytes: Uint8Array | null;
}
export interface ShopifyStore {
  read(): Promise<BlobSnapshot>;
  replace(version: string, bytes: Uint8Array): Promise<void>;
  close(): Promise<void>;
}

/** Process-local authority only. Never opens a file, database or cloud client. */
export class MemoryShopifyStore implements ShopifyStore {
  private bytes: Uint8Array | null = null;
  private version = 0;
  private closed = false;
  async read() {
    if (this.closed) return deny("UNAVAILABLE", 503);
    return {
      version: String(this.version),
      bytes: this.bytes ? Uint8Array.from(this.bytes) : null,
    };
  }
  async replace(version: string, bytes: Uint8Array) {
    if (this.closed) return deny("UNAVAILABLE", 503);
    if (version !== String(this.version)) return deny("STALE", 409);
    if (bytes.byteLength > SHOPIFY_LIMITS.ledgerBytes + 4096)
      return deny("TOO_LARGE", 413);
    const next = Uint8Array.from(bytes);
    this.bytes?.fill(0);
    this.bytes = next;
    this.version++;
  }
  async close() {
    this.closed = true;
    this.bytes?.fill(0);
    this.bytes = null;
  }
}
