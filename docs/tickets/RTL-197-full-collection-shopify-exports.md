# RTL-197 — Full-collection Shopify exports and reusable slots

Status: **Implemented and locally validated — 12 November 2026; owner native Shopify test pending.** Documented before application edits. All six gates and 912/912 tests pass; final read-only review has no actionable findings. Local execute/validate work only. **NO DEPLOYMENT. No Shopify sign-in or native merchant testing by the agent; the owner tests their Shopify account.**

## Owner scope and prior work

Allow export of the entire active Retailor collection, including all 15 sample garments. Confirmed removal must free an export slot. Disconnect must remove every mapped Retailor export and then its owned collection before uninstalling. Preserve the existing RTL-196 memory-only setup, zero databases, no persistent Shopify storage or scheduled cleanup. Existing RTL-196 unstaged changes are related, preserved baseline work, not new RTL-197 implementation. No staging, commits, push, cloud or account changes.

[Allocation](../commit-plans/RTL-197.md) and [validation](../validation/RTL-197.md).

## Tasks and acceptance

1. **Collection capacity.** Match Shopify active export capacity to Retailor's existing `COMMERCE_LIMITS.activeProducts` (20), rather than the former ten lifetime intents. Select all and multi-product review/confirmation must support all 15 samples and the full active collection. Share the limit across contracts, backend and browser; keep finite array/byte/rate/deadline bounds.
2. **Reusable slots.** Count active or unresolved intents, including failed/unknown/removal-pending exports, until absence is verified. A confirmed removed export frees a slot immediately; exporting it again creates a new bounded owned intent. Compact only confirmed-removed records on subsequent admission so repeated removal/export cannot grow memory unboundedly. No hidden remote adoption or unsafe reuse of uncertain outcomes. Replace lifetime-counter state/copy with truthful occupied-slot semantics.
3. **Complete explicit disconnect.** Size the finite per-request cleanup call budget for a healthy maximum-size collection: ownership read, delete and absence read per product, then owned-empty-collection read/delete/read and uninstall, with bounded refresh/identity allowance. Delete all mapped products before deleting the collection and uninstalling. Never infer product deletion from collection deletion. Preserve unrelated products and collections. If a merchant adds unrelated content to the owned collection, preserve it and report incomplete removal rather than deleting it. Keep finite timeouts, actual throttling, attempts, cancellation, generation fences and explicit retry; no worker or hidden retries. Adjust other count budgets only if full-collection regression evidence proves the existing bound blocks a healthy flow; document any such change.
4. **Tests and docs.** Cover at least 15 photo-bearing exports, full capacity/overflow, removal/re-export, unresolved slots, bounded repeated reuse, full Disconnect removal order/absence and foreign-content preservation. Cover the browser's full selection/review/confirmation and returned slot counts. Update maintained setup, behavior, plan, resources and release docs; supersede earlier lifetime-cap descriptions without rewriting historical evidence. Provide an owner-only native checklist.
5. **Execute/validate.** Run focused no-network tests, settle the changes, perform a read-only complete-ticket review, independently reproduce/fix findings, then run all six required gates. Record actual commands and limits. Do not sign into Shopify, use merchant APIs, deploy, create persistent storage, change secrets or claim native Shopify success. No browser/account handoff is required; the owner tests it themselves.

## Precision references

- [Retailor limits](../../packages/contracts/src/commerce.ts), [Shopify contracts](../../packages/contracts/src/shopify.ts).
- [Export admission](../../apps/backend/src/shopify/catalogue.ts), [session/status/rates](../../apps/backend/src/shopify/service.ts), [bounded memory model](../../apps/backend/src/shopify/model.ts).
- [Manual removal](../../apps/backend/src/shopify/cleanup.ts), [owned collection removal](../../apps/backend/src/shopify/collection.ts).
- [Real session entry: reviewShopify/confirmShopify](../../apps/frontend/src/features/session/controller.ts).
- [Browser controller](../../apps/frontend/src/features/shopify/controller.ts), [selection](../../apps/frontend/src/features/shopify/selection.ts), [Connections](../../apps/frontend/src/features/shopify/connections.tsx).
- [Current Shopify guide](../operations/SHOPIFY.md), [local owner checklist](../operations/SHOPIFY-LOCAL-SETUP.md), [RTL-196](RTL-196-memory-only-shopify-and-cold-start.md).

Completion is local implementation and evidence, with native Shopify acceptance explicitly for the owner. Existing images/security fingerprints become historical after source changes. No deployment acceptance or authorization is supplied.
