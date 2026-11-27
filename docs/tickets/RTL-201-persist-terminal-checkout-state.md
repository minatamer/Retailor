# RTL-201 — Persist terminal checkout state across refresh

Locally implemented and validated · Code quality · Medium user impact · 27 November 2026

The checkout-focused validation and actual fake-mode browser pass are recorded in [local evidence](../validation/RTL-201.md). The checkout provider is injected for terminal status, interruption and replay coverage. Native Stripe sandbox testing remains for the owner.

## Finding

Retailor saves a pending Stripe attempt before leaving the app. When status returns cancelled or expired, `resumeStripeCheckout` clears that attempt in memory using `update(..., false)`. The false flag skips saving the projection. A refresh before the next persistent write can restore the retired attempt while it still passes the local expiry and bag checks. The checkout dispatcher can consequently spend another action looking up the retired attempt. The completed-order path already persists its receipt and attempt-to-order mapping.

Evidence from `apps/frontend/src/features/session/controller.ts` lines 407–515, 2175–2206 and 2495–2595, and `apps/frontend/src/features/session/projection.ts` lines 301–302. Reviewed at local `015d564`. The app and lockfile match documented hosted source `ac78259`.

## Proposed change

Persist the projection change when a matching terminal result retires the pending attempt. Keep open attempts recoverable, and preserve the existing ownership, amount/currency, revision and replay checks. Keep payment result handling within the session controller and preserve private diagnostics. Cover storage-write failure with the existing recovery feedback.

## Affected features and retests

| Feature | Verify after the fix |
| --- | --- |
| Shopping bag and Stripe return | Cancel via the return flow, refresh immediately, reopen the same bag and confirm the retired attempt is absent. Confirm a fresh explicit retry creates a new attempt. |
| Expired checkout and recovery | Retire a server-expired attempt before local expiry, refresh, preserve quantities/promo/currency and confirm the old attempt stays retired. Exercise blocked storage and useful recovery copy. |
| Open and completed checkout | Open and ambiguous results stay recoverable. A completed result places exactly one order across repeat return/refresh. The storefront receipt and owner order/stock totals still reflect it once. |
| Checkout fallback | Confirm simulated checkout still works when Stripe is disabled. Cover close/reopen and keyboard/phone interactions around pending and recovery. |

Run focused controller/checkout/projection tests with an injected gateway and storage. Add a regression that records the actual stored projection through a refreshed controller. Use the existing root checks for affected files. A real Stripe transaction requires its own authorization.
