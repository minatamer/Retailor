# RTL-202 — Patch the public frontend and refresh checkout dependencies

Locally implemented and validated · Security · Medium product priority · 27 November 2026

Next.js `16.4.6`, `body-parser` `2.4.0`, `qs` `6.17.1` and `fast-xml-parser` `5.12.1` are locked. The final exact local Linux images, advisory comparison and fake-mode browser checks are recorded in [local evidence](../validation/RTL-202.md). The existing deployed release is outside this ticket's local scope.

## Finding and exposure

OSV matched 11 advisories on five package versions across 442 locked coordinates. Local `015d564`, GitHub `8d80b94` and documented hosted `ac78259` have the same affected versions. Next 16.4.1 is affected by seven advisories fixed at 16.4.5, including the image optimizer issue. Retailor uses `next/image` across the public landing and demo. App Router cache, Edge and response-forwarding advisories have additional conditions. The normal JSON bridge reconstructs responses and the source review found no Cache Components or Edge route opt-in. Verify the optimizer and packaged request paths. [Next.js security release](https://github.com/vercel/next.js/releases/tag/v16.4.5)

Express brings in `body-parser@2.3.0` and `qs@6.16.0`. Body-parser is upstream High. Retailor rejects encoded browser requests and uses `inflate: false` on its production parser mounts. The `qs` advisory concerns a particular stringify mode whose use on visitor inputs was unconfirmed. `@google-cloud/storage` brings in `fast-xml-parser@5.11.2` on the private checkout storage path. Its upstream Low condition has no confirmed visitor-controlled XML path. `minimatch@10.2.6` is a tooling watch with no visitor glob path identified. The documented images already use Node 24.22.3. [Body-parser](https://github.com/advisories/GHSA-27r3-jxmh-p828) · [qs](https://github.com/advisories/GHSA-6pq8-jhm2-2vcw) · [XML parser](https://github.com/advisories/GHSA-474x-hrwr-fgx4) · [Minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249)

## Proposed change

Upgrade Next to a verified maintained 16.4 patch at or above 16.4.5. Select a compatible Express release or narrow resolution for body-parser 2.4.0+ and review qs 6.16.1+. Preserve the identity-only body policy. Assess the storage client update path to XML parser 5.12.0+ and tooling ownership for minimatch. Record deferred findings with reachability and rationale. Compare frozen production and full lock graphs with current advisories and verify the rebuilt amd64 images separately, including their native and base packages.

## Affected features and retests

| Feature | Verify after the fix |
| --- | --- |
| Landing, demo and catalogue images | Trusted raster and brand assets, photo thumbnails and public entry load normally. Optimizer rejects unsupported sources and formats. Validate origin seal and security headers in the packaged frontend. |
| Admission and AI | Verify pending/retry/cancel, same-session admission and fake catalogue recognition, Tailor and logo flows. Confirm invalid encoding/oversized JSON rejects and later valid requests succeed in isolated tests. |
| Shopping and checkout | Cover mocked create, return/status/cancel, fallback, exact totals, idempotency and private photo storage put/read/cleanup. Preserve transport and request bounds and useful error copy. |
| Shopify | Verify the public Connect control remains disabled with Skip for now usable. Use mocked route tests for configured import/export and signed callbacks if the bridge/parser changes. |

Run settled root and exact-image checks with fake or injected providers. Preserve private diagnostics and retain independent IAM/edge and release evidence for a separately authorized rollout.
