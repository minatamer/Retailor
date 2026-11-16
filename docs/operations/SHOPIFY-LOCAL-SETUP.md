# Connect Shopify locally: setup and owner test

Current hosted state,16 November2026: [RTL-200](../validation/RTL-200.md) deploys the demo in paid mode at `https://tryretailor.com`, with Shopify unavailable and Connect disabled/Skip for now retained. No Shopify credential or account change is made. The November12 deployment hold below is historical and superseded for this release; this reference does not enable a new public connection route.

**16 November 2026, [RTL-199](../tickets/RTL-199-disable-public-shopify-connect.md): public Connect is paused.** The onboarding and dashboard CTA is disabled, with a hover/focus/click explanation that Shopify connections are currently unavailable and visitors can continue without Shopify. The owner's final decision retains **Skip for now** and offers no contact-the-owner or store-allowlisting route. The reference setup/native checklist below is retained for future owner testing; it is not a currently executable public UI connection recipe. This change creates no owner bypass or allowlist and changes no Shopify app/account setting. Existing connections retain their explicit removal/retry controls. A frontend-disabled CTA is not a backend access-control guarantee.

Updated 12 November 2026, [RTL-196](../tickets/RTL-196-memory-only-shopify-and-cold-start.md). **No deployment, database, persistent Shopify storage or scheduled cleanup.** Both live and simulated connections use temporary backend memory; the demo storefront/photos remain in the browser. Existing app secrets are already owner-filled. No secret values are read or copied by this change.

## Existing registration and exact local form

Use the existing Retailor app in Shopify's Dev Dashboard, inside Codex's in-app browser. Do not create a replacement app, select Distribution or submit for review. Current organization-independent installation eligibility remains unverified; Skip stays available.

| Field                      | Local value                                              |
| -------------------------- | -------------------------------------------------------- |
| App name                   | Retailor                                                 |
| App URL                    | `http://127.0.0.1:4310/api/retailor/v1/shopify/install`  |
| Allowed redirection URL    | `http://127.0.0.1:4310/api/retailor/v1/shopify/callback` |
| Embed app in Shopify admin | Off                                                      |
| Use legacy install flow    | Unchecked                                                |
| Scopes                     | `read_products,write_products`                           |
| Webhooks API version       | `2026-10`                                                |

Release a changed settings version only when actually changing account settings; this is separate from App Store review. The current task does not change the dashboard. Keep the App URL local for today's local test. Once the shared App URL is changed to the hosted install route, the generic local store-picker return is affected even if localhost remains an allowed callback. [Future hosted fields](SHOPIFY-HOSTED-RELEASE.md).

The public Client ID is already hardcoded as31874998d05aff3f0b7463e109913066 in `apps/backend/src/config/shopify-app.ts`. Keep its provider live for real testing. The only Shopify environment values are private app-wide credentials in ignored `apps/backend/.env.local`:

```dotenv
SHOPIFY_CLIENT_SECRET=
SHOPIFY_ENCRYPTION_KEY=
```

Get Client secret from Apps -> Retailor -> Settings -> Credentials. The encryption key is a local32-byte random hex secret used for encrypted process-memory records; it is not a merchant credential or database. For a new setup only, CMD/PowerShell can generate it with:

```cmd
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
```

No SHOPIFY_SHOP, merchant access token, visitor key, bucket, database, scheduler, provider env switch or CLI is required. Client ID identifies the Retailor app, not the developer's store. Each eligible visitor authorizes their own store through Connect. Never paste secret values or callback queries into chat/source/screenshots.

## Run with the existing ports

Check ownership/listeners first; do not start a duplicate process or use an alternate port. Normal backend loading uses its ignored app-local environment. Use `pnpm dev:backend` and `pnpm dev:frontend` from the repository root. Those default launchers force fake AI/paid off; `pnpm dev:frontend:live` starts only the frontend live variant and does not enable/restart the backend. Follow the existing app README for an explicitly requested live AI stack. Do not replace normal mode loading or invent an env file. Shopify can use real OAuth independently of AI mode. Starting/restarting services follows the run/restart skills.

Use `http://127.0.0.1:4310/demo` consistently. `localhost` is a different origin/cookie context. No HTTPS certificate or tunnel. A source/shared build or watcher restart erases the Shopify connection: start a fresh demo afterward, and inspect earlier exports directly in Shopify if they were not removed before the restart. No saved SQLite state is read or migrated.

## Test the whole flow

1. Start a fresh demo in Codex's in-app browser, load clothing photos/sample and accept the product/design review. Choose Connect during onboarding or later in Owner workspace -> Connections. Skip remains usable.
2. Sign into Shopify privately, choose the eligible USD dev store (for example Retailor Test) and approve product access. Confirm the same local origin returns Connected; connecting creates nothing. Decline/cancel should leave the demo usable. No store-address field or visitor keys.
3. Open Connections. Products and collections load automatically. Choose All products or a collection, inspect images/full details and use selection/Select all shown. Gift cards should be absent. Review a supported clothing import, stock and category, then confirm. Verify names/descriptions/photos/variants/prices in Retailor and that Shopify was unchanged. Test cancel and duplicate/capacity handling.
4. Use Select all for all 15 sample garments (or your whole active collection, up to 20). View full product details, then review/confirm the full export. Verify every selected product arrives; no ten-product truncation. Check Shopify Products -> Draft and Products -> Collections -> Retailor for actual ready photos, logo when empty, description, Colour/Size variants, SKUs and exact USD prices. Nothing is published. Preserve a preexisting merchant product as a sentinel.
5. Edit a local field, review/confirm Update, then Check outcome. Changes must not sync before confirmation. Existing collection images stay intact. Remove one draft and verify its actual absence while other products remain. Its export slot must become available immediately; review/confirm exporting it again and verify a new draft, without duplicating the others.
6. Export again, then **Disconnect and remove demo products before leaving**. Observe the request's real busy state. Verify all 15 sample exports (or the full active exported collection) are absent from Shopify Products, then the owned Retailor collection is absent from Collections, then app access closed. Removing the collection alone is insufficient: check Products too. Unrelated preexisting products/collections must remain. A merchant-added unrelated product inside the Retailor collection is preserved and prevents collection deletion, yielding explicit incomplete removal. A partial result shows explicit Retry removal/manual Shopify links; there is no background cleanup.
7. Closing/reset/expiry does not remove exports. After disconnect testing, optionally export a disposable draft and restart the backend: the old connection must require a fresh demo, and the earlier draft should remain for manual deletion in Shopify. Do not expect automatic recovery/adoption from a new connection.

Record actual outcomes in [the native worksheet](SHOPIFY-RESOURCES.md#native-acceptance-record). Automated provider-shaped tests and browser previews do not establish native Shopify success. Loopback callbacks reach the browser's machine, not someone else's computer; remote users need eventual hosted URLs. Webhooks cannot reach localhost.

## Recovery

If an old saved demo says the Shopify connection cannot be verified, use Reset demo/Start a fresh demo; this does not delete earlier Shopify drafts. If removal is incomplete while the same process still holds authority, retry deliberately, respecting throttling. Lost access or forgotten server memory may require deleting drafts directly in Shopify. Reconnecting a new demo cannot promise recovery of old export IDs. Distribution/access problems are Shopify platform issues; do not replace app secrets or add visitor-key forms as a workaround.
