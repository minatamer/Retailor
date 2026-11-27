# RTL-204 — Preserve the saved demo workspace on frontend rollback

Locally implemented and validated. The previous release reader accepts the new saves, and both local Linux images match the current source fingerprint. [Validation and release preparation](../validation/RTL-204.md).

27 November 2026. The owner confirmed the local Stripe sandbox flow and asked for a rollback-compatible workspace save and local deployment preparation. Baseline `72b3424`. The previous deployed frontend reads the strict version 1 shopping shape at `ac78259`. The `promoApplied` field introduced by RTL-201 causes that reader to reject the entire saved workspace.

## Acceptance

- Keep writing the version 1 workspace shape accepted by the previous frontend. Preserve the existing catalogue, photos, bag, currency, pending checkout and orders on rollback while their normal lifetime and references remain valid.
- Keep promo apply and removal recoverable on the current frontend. Read earlier local saves with an inline promo and old pending-checkout quotes. Scope optional promo metadata to its saved workspace and discard it on reset or replacement. Missing, stale, corrupt or unwritable promo metadata cannot discard the main workspace.
- Keep the two existing workspace write paths and Stripe's saved-attempt check on the same compatible format. Preserve terminal-attempt retirement, order replay, storage recovery copy and fixed lifetime.
- Run the focused and settled gates, check compatibility against the previous source, and prepare exact local Linux images and release evidence. Record the owner's sandbox result and remaining deployment gates. No staging, commit, publication, cloud change or paid-provider exercise is authorized by this ticket.

Precision references are [RTL-201](RTL-201-persist-terminal-checkout-state.md), [RTL-203](RTL-203-diagnose-stripe-session-response.md), [workspace validation](../validation/RTL-201.md) and the [release process](../operations/RELEASE.md).
