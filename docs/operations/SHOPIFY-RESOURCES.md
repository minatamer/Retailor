# Shopify resources and native test worksheet

Updated 12 November 2026 for [RTL-196](../tickets/RTL-196-memory-only-shopify-and-cold-start.md). **No deployment or cloud resource changes.** Previous durable bucket/Cloud Run Job/Scheduler proposals are cancelled. No database, persistent Shopify storage, cleanup job, cron endpoint or cleanup identity is required or planned.

Current local needs: existing Retailor app registration, eligible USD Shopify dev store with product-install permission, the app-wide Client secret and existing32-byte encryption key in the ignored backend environment, and ordinary localhost ports4310/4311. Public Client ID/provider are source-controlled. No visitor keys/store-address form, tunnel or certificate. [Exact setup](SHOPIFY-LOCAL-SETUP.md).

For a later separately authorized hosted release, reuse the existing project/services/domain and add only the two backend secret bindings/access and the scoped OAuth request-log privacy configuration. Preserve checkout resources and runtime settings. [Hosted guide](SHOPIFY-HOSTED-RELEASE.md) contains exact future URLs and remaining actual checks. Outside-organization dev-store eligibility is unverified; no review/distribution decision is made here.

## Native acceptance record

The owner alone signs in and performs native Shopify tests. The agent must not sign in or exercise the merchant account. Automated no-network/provider-shaped tests do not fill these boxes. Record actual store class, browser, date, observed outcome and a safe request reference if any; never record tokens, OAuth query strings, secret values or merchant/customer content.

- [ ] Fresh local same-browser Connect, Shopify-owned store choice/consent and callback to Connected; connecting creates nothing.
- [ ] Decline/cancel, Skip and fresh-demo recovery after server restart.
- [ ] Automatic first product/collection loading, collection selection, details/photos/prices/variants and explicit pagination; gift cards excluded.
- [ ] Selected clothing import with sanitized photos, description, exact prices and reviewed fictional stock; atomic confirm/cancel/duplicate handling; Shopify unchanged.
- [ ] Select all and reviewed export of all 15 samples (up to the full 20-product active collection), with all photos/variants/SKUs/USD fields into the owned Retailor collection; actual media Ready and unpublished status.
- [ ] Retailor collection logo filled only when empty; preexisting image untouched.
- [ ] Explicit Update/Check, then one owned Remove with a preexisting merchant sentinel preserved.
- [ ] Verified Remove frees a slot, re-export makes a new owned draft and pending/unknown removals keep their slots.
- [ ] Disconnect removes every mapped draft in the full collection (verify Products, not just collection membership), verifies/removes its owned empty collection, then closes app access. Partial outcomes remain incomplete with explicit retry; no background deletion.
- [ ] Closing/reset/expiry does not remove products. Restart loses authority; earlier exports remain for direct Shopify deletion, not automatic adoption by a fresh demo.
- [ ] Desktop/phone, keyboard/focus, pending/error/retry states and local storefront/tour/Stripe preservation.
- [ ] Separate-organization install, only if later tested with an actually unrelated eligible store; local own-store success is insufficient.
- [ ] Hosted App URL/callback/webhook/IAM/logging/domain/native flows, only after separate deployment authorization.

Current authoritative results are [RTL-196 validation](../validation/RTL-196.md). Historical results under RTL-162--195 retain their dated source and limitations. Do not claim a current native check from an old screenshot or from simulation.
