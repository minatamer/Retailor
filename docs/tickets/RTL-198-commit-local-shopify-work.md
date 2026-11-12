# RTL-198 — Commit validated local Shopify work

12 November 2026. The owner explicitly authorizes staging and file-level commits of **all current unstaged work**, with ticket prefixes. **No push or deployment. Native Shopify sign-in/testing belongs to the owner.** This later authorization supersedes prior per-task no-commit statements without rewriting their dated validation evidence.

## Acceptance

1. Allocate every pending path explicitly before staging. Use one whole-file commit per path and the principal RTL-196/197 prefix for shared implementation files; RTL-198 owns packaging/authority records. Keep the validated final implementation intact instead of manufacturing partial versions of shared files.
2. Reuse the final RTL-197 six-gate/912-test acceptance only after confirming identical application input bytes. Review the pending diff, blank example credentials, canonical LF and staged file/artifact boundaries. Exclude ignored app-local secrets, logs, raw evidence, dependencies and build output.
3. Freeze exact whole-file blob identities, inspect/verify each staged patch against that reviewed snapshot, then commit its single explicit path with the allocated subject. Verify each commit changes exactly that path, has the expected parent/subject and contains the frozen blob or deletion. Stop on an unexpected index/worktree change rather than overwriting it.
4. Verify the complete committed tree still matches every expected path and the application fingerprint; leave a clean worktree/index. Record actual commit identities and current Git status. Do not push, deploy, alter cloud/Shopify settings, call paid APIs or sign into Shopify.

[Exhaustive allocation](../commit-plans/RTL-198.md), [packaging evidence](../validation/RTL-198.md), [RTL-197 acceptance](../validation/RTL-197.md).

Status: **The 72 validated implementation/documentation paths are committed and individually verified**, from `df21d237180535cb81baabdc7e05ddf0d941b176` through `1bdf9db50ff463158c2cd0ff7fb12baac80bec73`. Three closing packaging records complete the allocated 75-file sequence using the same staged/parent/subject/path/blob checks; resolve their final identities directly from Git history. No application bytes changed and the final tree retains RTL-197's six-gate/912-test acceptance. No push, deployment or native Shopify test. Intermediate one-file commits are packaging units; only the complete final tree carries the recorded combined-worktree acceptance.
