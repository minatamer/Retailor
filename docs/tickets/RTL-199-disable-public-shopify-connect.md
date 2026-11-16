# RTL-199 — Pause public Shopify connections

Status: **Implemented and locally validated, including the quiet-card and final unavailable-copy follow-ups — 16 November 2026.** Connect stays disabled with Skip for now; visitor copy no longer offers contact-the-owner/arranged access. The paused card omits stale reconnect text/reference, fresh-demo action and verification badge when no connection/export/removal context exists. Actual restored onboarding/dashboard, desktop/390px/320px, explanation and keyboard Skip checks pass. Fresh all-six-gate validation passes 912/912 tests; final read-only review has no actionable findings. [Actual evidence and limits](../validation/RTL-199.md). Local UI implementation/validation only; no Shopify setting, allowlist, account action, new owner-access mechanism, deployment or Git publication.

## Outcome and scope

Subsequently shipped by [RTL-200](../validation/RTL-200.md) in the owner-authorized16November paid deployment, preserving the exact application fingerprint and this disabled Connect/Skip behavior. This does not establish native Shopify installation acceptance.

Public demo users see Connect Shopify as disabled in onboarding and dashboard Connections. A compact exclamation control explains: **Shopify connections are currently unavailable. You can continue without Shopify.** The owner's final decision keeps **Skip for now** and removes contact-the-owner/access-arrangement instructions throughout the paused flow. Avoid promising free distribution forever, arbitrary store allowlisting or a currently available owner-access route. Shopify distribution restrictions and backend network allowlisting are distinct external requirements.

## Acceptance

1. The shared Connect action is visibly disabled and has no click/navigation handler, including while availability is loading or unavailable. Both onboarding and dashboard use the same treatment. Do not introduce an enable flag, owner bypass or alternate new-connection button. Preserve the existing removal-only access-restoration action for an already-ended session that needs cleanup.
2. The adjacent exclamation control matches Retailor's palette, type, spacing and existing tooltip interaction pattern. Its explanation opens with hover, keyboard focus and click/tap, remains readable while hovered, dismisses with Escape, blur or an outside pointer press, and fits desktop and 320/390px viewports. Provide an accessible name and tooltip association; the disabled CTA does not consume a keyboard stop.
3. Preserve Skip/Continue, connected import/export, explicit authenticated Remove/Disconnect/retry, truthful loading/recovery and all existing backend/ownership/security controls. This is a UI availability decision, not a new backend access-control boundary or proof of native Shopify eligibility.
4. Update the onboarding/tour and maintained Shopify guidance to reflect the pause without deleting the feature or rewriting historical evidence. Record the supplied native refusal as owner-provided evidence, not agent-observed account acceptance.
5. Perform actual changed-path in-app browser checks, focused relevant existing regressions, all six settled gates and a complete-ticket read-only review. Record actual results and remaining native/image/hosted/physical limitations in the validation file. No delegation, new dependency, paid call, staging, commit or deployment.
6. Owner follow-up: the paused card without a known shop, exports or ended-removal context is quiet, including after old-page restore errors: Not connected, disabled Connect, explanation and Skip, without a reconnect notice/reference or Start a fresh demo action. Retain known connection/export/removal warnings and general restart/manual-removal guidance; do not clear controller diagnostics, private logs or account state to hide the unwanted presentation.
7. Owner final decision: keep Shopify disabled with Skip for now. Remove contact-the-owner/arrange-access copy from the tooltip, onboarding introduction, tour, disconnected catalogue and recovery strings; retain earlier-export/manual-removal warnings and every existing interaction. Record new current-source validation for these copy changes.

## Precision references

- [Allocation](../commit-plans/RTL-199.md), [validation](../validation/RTL-199.md).
- Shared [Connections](../../apps/frontend/src/features/shopify/connections.tsx), [styles](../../apps/frontend/src/features/shopify/connections.module.css), and existing checkout tooltip interaction in `features/bag/bag-dialog.tsx`.
- [Loading standard](../design/LOADING-STATES.md), [RTL-023 quality](../audits/RTL-023-CODE-QUALITY.md), [approved security controls](../audits/RTL-023-SECURITY.md), [RTL-196](RTL-196-memory-only-shopify-and-cold-start.md), [RTL-197](RTL-197-full-collection-shopify-exports.md).
- [Shopify distribution](https://shopify.dev/docs/apps/launch/distribution), [selection permanence](https://shopify.dev/docs/apps/launch/distribution/select-distribution-method), [outside-organization Custom allowlist requirement](https://shopify.dev/changelog/posts/ip-allowlists-are-now-required-for-custom-apps-installed-outside-your-organization).
