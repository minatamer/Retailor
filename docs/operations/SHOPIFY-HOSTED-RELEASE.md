# Shopify future hosted setup: memory-only, deployment prohibited

16 November2026: [RTL-200](../tickets/RTL-200-deploy-current-paid-demo.md) resumes paid deployment of the current demo, superseding the historical hold below. **Shopify remains disabled with Skip for now.** Preserve the existing absence of Shopify backend credentials; do not perform the optional future bindings/account URL changes described below. Existing five backend secret bindings and all deployment settings stay intact. Native Shopify sign-in/testing remains owner-only. [Current release evidence](../validation/RTL-200.md).

Updated 12 November 2026. [RTL-196](../tickets/RTL-196-memory-only-shopify-and-cold-start.md) supersedes RTL-191's persistent ledger and scheduler plan. **NO DEPLOYMENT AT ALL until a later explicit owner instruction.** This document is preparation only: no cloud mutation, registry push, revision, traffic, domain/DNS, scheduler activation or Shopify dashboard update is part of this task.

RTL-197 permits the full active collection (20 exports, including all 15 samples), reusable verified-removal slots and a bounded 68-call Disconnect. Native Shopify tests remain owner-only.

## Preserve the existing deployment

Future work must reuse project retailor-511714, region europe-west1, services retailor-frontend/retailor-backend, domain https://tryretailor.com, current service identities, paid mode, origins/audience, runtime limits, checkout-photo handling and existing secret bindings. Add no database, Shopify bucket, filesystem mount, background worker, scheduler, cleanup identity or new public backend. The old proposals for retailor-511714-shopify-ledger and retailor-shopify-cleanup are cancelled, not pending prerequisites. Neither was created during the recorded readiness checks.

Shopify uses isolated process memory in both environments. Restart/revision replacement/crash/scale-to-zero loses connections and mappings; overlapping replicas do not share them. No durable or cross-instance guarantee is claimed. Existing max-instance settings are preserved, not treated as a session-affinity guarantee. Old exports can require direct Shopify deletion. Native hosted flow remains unverified and no current release has been deployed.

The only additional backend bindings planned are SHOPIFY_CLIENT_SECRET:1 and SHOPIFY_ENCRYPTION_KEY:1, with least-privilege access for the existing backend identity. Their enabled version metadata was checked previously; payloads were not read. Keep them off the frontend and out of artifacts. Keep OAuth query URLs out of platform logs with the previously scoped policy while preserving content-free application/operator diagnostics and unrelated request logs. Do not apply IAM/log changes now.

## Exact Shopify form values for the eventual hosted test

Reuse the same app Client ID31874998d05aff3f0b7463e109913066. Do not change Distribution, submit review or claim universal installation.

| Field                                                                        | Eventual value                                             |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------- |
| App URL                                                                      | `https://tryretailor.com/api/retailor/v1/shopify/install`  |
| Allowed redirection URL                                                      | `https://tryretailor.com/api/retailor/v1/shopify/callback` |
| Optional retained local redirect                                             | `http://127.0.0.1:4310/api/retailor/v1/shopify/callback`   |
| Embed app in Shopify admin                                                   | Off                                                        |
| Use legacy install flow                                                      | Off                                                        |
| Scopes                                                                       | `read_products,write_products`                             |
| Webhooks API version                                                         | `2026-10`                                                  |
| Lifecycle/privacy webhook destination, when registering supported deliveries | `https://tryretailor.com/api/retailor/v1/shopify/webhook`  |

The hosted callback can be added alongside localhost before rollout. Switch the single App URL and release the updated configuration only when hosted routes are ready, immediately before the real hosted Connect test. Keep local App URL for today's local test. Retaining localhost as a callback does not preserve local store-picker routing once App URL points to production. These are app configuration changes, not App Store review. No account-setting change is performed by this fix.

## Later checks after deployment is separately authorized

Current application changes invalidate earlier image/fingerprint/security acceptance; rebuild and prove current Linux images rather than relabelling RTL-191 evidence. Keep existing finite limits and private backend. The old frontend rejects the new Shopify capability field, while the new frontend accepts the older response: promote compatible frontend before backend and rollback backend before frontend, preserving captured old revisions. A candidate tag alone cannot prove canonical-domain OAuth because its App URL/callback/cookie must agree.

Test real Connect/decline/store selection, automatic collection/product read, full-photo clothing import, reviewed photo export into Retailor collection, logo preservation, Update/Check/Remove/Disconnect, unrelated sentinel preservation and explicit retry. Verify Stripe sandbox, configured AI mode, domain and rollback separately. Test first config on a cold process against its finite20s bridge deadline. No paid/provider/native/public acceptance is inferred from local injected tests.

There is no expiry sweep, heartbeat, delayed cleanup job, durable recovery or automatic deletion on Reset/close. The operator/visitor docs and tour must say this plainly. Outside-organization dev-store and production merchant eligibility remain separate platform acceptance checks, not fixed by deployment.
