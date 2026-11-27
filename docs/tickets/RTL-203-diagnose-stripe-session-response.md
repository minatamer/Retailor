# RTL-203 — Diagnose Stripe sandbox session response rejection

27 November 2026. The owner reports that the localhost Stripe sandbox checkout fails before opening the hosted page and requests diagnosis plus logging if the rejected field is unavailable. Local work against `41622f0`.

An owner retry identifies the first path segment of the returned Stripe URL. Retailor now accepts the observed sandbox payment route on the same Stripe origin and verifies the URL's session ID against Stripe's response. The owner confirms the hosted sandbox page opens from localhost. [Validation record](../validation/RTL-203.md)

## Acceptance

- Confirm the expected loopback hosts and ports, and trace the failed user attempt to its first actionable boundary without recreating a provider session.
- If the historical trace lacks the failed field, report bounded Stripe field names, validation codes and received types in the existing private failure event. Keep provider content, credentials, checkout links and unrelated errors out of the new diagnostic details.
- Preserve the existing public error response, session schema, sandbox and destination guards, and cleanup behavior. Verify with focused injected failures and the local runtime configuration. Exact provider-field diagnosis requires a new observed sandbox failure or equivalent authorized evidence.

Owner follow-up authorizes a local fix for the proven Stripe URL component. Compare the last successful sandbox evidence with the current URL guard. If field-level evidence is insufficient, emit fixed URL shape categories privately. Keep the whole URL and its identifying components out of the record. Apply a targeted correction only when the observed shape and provider guidance establish the expected Stripe destination.

Precision references are the root instructions, [checkout storage guide](../operations/CHECKOUT-STORAGE.md), [RTL-023 diagnostic decisions](../audits/RTL-023-CODE-QUALITY.md) and [RTL-201 checkout validation](../validation/RTL-201.md).
