# Hosted Shopify readiness: current owner decision

Updated 12 November 2026 under [RTL-196](../tickets/RTL-196-memory-only-shopify-and-cold-start.md). **NO DEPLOYMENT AT ALL.** The owner wants local implementation/validation and their own local test first. Earlier filled-secret/deployment authorizations do not override this hold.

The previous readiness work found a first-config504: the5s frontend bridge expired shortly before a cold backend replied. RTL-196 changes the config budget to20s, with21s Shopify/catalogue browser budgets; it adds no retry, Cloud Run minimum instance or service change. Actual local regression/runtime evidence belongs in [RTL-196 validation](../validation/RTL-196.md); the old public observation is retained in [RTL-191 validation](../validation/RTL-191.md).

## Selected architecture

- Browser owns temporary Retailor collection/photos/commerce. Shopify tokens, bindings and export mappings use bounded backend memory only, local and eventual hosted alike.
- Zero databases and no persistent Shopify bucket/filesystem. Old encrypted local SQLite state is not loaded or migrated. No scheduler, cleanup CLI, local worker/timer, private maintenance endpoint or heartbeat prerequisite.
- Remove and Disconnect explicitly attempt exact-owned deletion within the request. Unknown/partial results retain same-process state for deliberate retry; Reset/close/expiry does not delete products. Restart loses authorization; earlier exports may need direct Shopify removal.
- RTL-197 permits the full active 20-product collection, including all 15 samples. Verified removals free slots; unknown removals retain them. Explicit removal has a finite 68-call request budget for full product/collection deletion; user provider calls remain bounded at 400/shop/hour.
- Preserve existing shared registration, public Client ID, scopes, localhost ports, no address/key form and optional Skip. No outside-user installation guarantee or Distribution/review change.

## Current preparation versus later work

The owner already filled SHOPIFY_CLIENT_SECRET and SHOPIFY_ENCRYPTION_KEY version1 in the existing project. Prior metadata shows both enabled; no payload was read. No Shopify ledger bucket, cleanup identity or scheduler was created, and those proposals are cancelled. Existing deployed services/domain/checkout storage are unchanged by RTL-196.

Before any eventual release, the owner must authorize it again. Then current-image/security proof, precise existing-backend secret access/bindings, scoped OAuth request-log privacy, account URL changes and canonical-domain/native testing remain. There is no durable storage or scheduled cleanup prerequisite. [Exact future URL fields and preserved rollout settings](SHOPIFY-HOSTED-RELEASE.md).

For now use the [local setup/test guide](SHOPIFY-LOCAL-SETUP.md), [native acceptance worksheet](SHOPIFY-RESOURCES.md) and [actual progress](../validation/RTL-196.md). The active ticket separates completed local evidence from user-only Shopify sign-in/consent/import/export checks.
