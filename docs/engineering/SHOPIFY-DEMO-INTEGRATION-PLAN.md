# Shopify integration: selected memory-only plan

Updated 12 November 2026. [RTL-196](../tickets/RTL-196-memory-only-shopify-and-cold-start.md) and the latest owner direction supersede the earlier durable SQLite/GCS ledger and automatic cleanup design. **NO DEPLOYMENT AT ALL.** This document records current behavior, not a cloud-action authorization. Earlier auth/product/UI/tour work is preserved, with historical evidence under RTL-162--195.

## Purpose and flow

Retailor is a temporary clothing web demo, not a Shopify mobile or embedded-admin app. Visitors optionally Connect before the storefront or in Owner workspace -> Connections, choose/authorize their store in Shopify, import selected clothing into Retailor, or explicitly export/review/update/remove Retailor draft products. Skip remains usable. No merchant-address form, visitor API key or preconnected developer store. Use the existing shared app registration/public Client ID and managed-install flow; no Distribution choice or App Store submission. Eligibility of unrelated organizations/ordinary merchants remains unverified; [research](../research/SHOPIFY-EXTERNAL-DEV-STORES.md) is not a universal-install guarantee.

## Bounded state and security

The browser owns its existing temporary fictional commerce graph/photos. The backend owns isolated encrypted process-memory Shopify bindings/tokens/product/collection mappings, using the existing ledger/domain rules with a memory store. No database, file, cloud object, worker, scheduler or new dependency. Credentials stay backend-only, absent from reports, public configuration and visitor storage. Constructor/import/health/config paths are inert; no provider or storage request.

Keep HttpOnly/SameSite cookie plus separate per-tab proof, original two-hour deadline,10-minute OAuth state, HMAC/timestamp/replay checks, exact app/shop/redirect identity, verified development-plan/currency/scopes and single-use code exchange. Token refresh stays leased, finite and unknown-outcome safe. Generation fencing rejects late/cancelled/reset results. Same-process CAS/leases isolate concurrent foreground/removal work. No cross-process or restart coordination is promised.

Retain128 bindings,10 installations,2MiB memory envelope,20 concurrent active/unresolved export slots, matching COMMERCE_LIMITS.activeProducts,20 products/page/five pages,24 local/import product variants (with the separate64-node provider browse/transport guard), eight images per product, bounded body/response/photo dimensions and existing catalogue/import capacity. Keep one foreground plus one removal operation, per-shop leases and finite rates. Lazy memory pruning does no external work; on a later transaction/inspection, connection records past the original demo deadline plus24h are discarded after active bounded leases settle. Idle memory has no timed physical-erasure guarantee. Restart/close clears memory sooner. It never extends a demo's two-hour write authority.

## Catalogue and explicit mutation

Automatic product/collection read on Connections entry; native collection selection/search/details/photos/prices/variants, Select all shown and explicit pagination. Gift cards are filtered and rejected. Import obtains current complete clothing data and sanitized image bytes, reviews local category/stock, then atomically adds to browser-owned Retailor; it is not inventory synchronization.

Export requires explicit selection and review of current available photos and exact fields. Shopify staged uploads transfer bytes directly; no Retailor photo bucket/tunnel. Products stay DRAFT and join the exact owned unpublished Retailor collection. Collection image uses the existing public logo only if blank; never replace an existing image. Update is explicit and retains photos. Verified removal frees a slot; new admission discards only confirmed-removed records to bound memory. Unknown or incomplete outcomes keep their slots and ownership mappings. Unknown writes must be checked/reconciled, never blindly retried. Local graph edits never auto-sync. Original merchant products/collections are untouched; titles/tags do not prove ownership.

## Manual removal lifecycle

Only authenticated explicit Remove or Disconnect may delete remote data or uninstall. Each bounded 55s/68-call run targets one connection. Remove verifies one mapped draft and keeps the connection. Disconnect fences new writes, reconciles unknown owned mutations, verifies deletes, removes the exact owned empty collection and then uninstalls. 400 user calls/shop/hour and the unchanged 120 removal calls/shop/hour, leases, actual upstream Retry-After and eight-attempt limits apply to deliberate retries. Ordinary transient failures add no obsolete automatic-worker wait. Unknown/partial results are kept only in the current process and shown as incomplete with an explicit Retry removal action. Status reads and signed webhooks do not start cleanup.

Reset/end forgets/fences authority and browser state with its existing bounded acknowledgement; it does not delete Shopify data. Closing the page, demo expiry, crash or scale-to-zero does not remove products. New connections cannot adopt earlier export mappings. Lost memory/access can require direct Shopify deletion. Visitor About/review/reset/tour copy must explain this, and must not promise expiry cleanup, background progress or restart recovery.

## Timeout and validation

Config bridge budget20s, Shopify/catalogue browser budgets21s, no retry/min-instance change. Explicit removal has a60s backend/65s bridge/66s browser budget around the55s sweep; other operation budgets remain separate.

[Ticket tasks/allocation](../tickets/RTL-196-memory-only-shopify-and-cold-start.md), [actual validation](../validation/RTL-196.md), [local owner guide](../operations/SHOPIFY-LOCAL-SETUP.md), [future hosted fields](../operations/SHOPIFY-HOSTED-RELEASE.md), [native worksheet](../operations/SHOPIFY-RESOURCES.md). Run focused regressions then the six settled gates and read-only review. Injected tests cannot establish native consent/import/export/media, outside-store policy or current production-image/public acceptance. Current source changes invalidate older exact-image evidence. No paid request, cloud mutation or deployment is part of this ticket.
