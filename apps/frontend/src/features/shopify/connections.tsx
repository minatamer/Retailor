"use client";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import {
  ShopifyShopSchema,
  SHOPIFY_LIMITS,
  ShopifyProductIdSchema,
} from "@retailor/contracts/shopify";
import { Button } from "../../components/ui/button";
import { Icon } from "../../components/ui/icon";
import { LoadingState, LoadingMark } from "../../components/ui/loading-state";
import { useSession } from "../session/context";
import { ReviewDialog } from "./review-dialog";
import { DraftReview } from "./draft-review";
import { CatalogueBrowser } from "./catalogue-browser";
import { GarmentPicker } from "./garment-picker";
import { exportSelection } from "./selection";
import styles from "./connections.module.css";

const states = {
  unavailable: "Unavailable",
  disconnected: "Not connected",
  authorizing: "Waiting for consent",
  connected: "Connected",
  writing: "Writing reviewed drafts",
  checking_outcome: "Checking outcome",
  cleanup_pending: "Disconnected",
  cleaning: "Removing owned products",
  cleaned: "Disconnected",
  disconnecting: "Closing app access",
  needs_attention: "Needs attention",
};
const outcomes = {
  preparing: "Preparing images",
  creating: "Creating draft",
  checking_outcome: "Outcome unknown · check before retrying",
  configuring: "Fields need checking",
  media_processing: "Images still processing",
  ready: "Ready · draft verified",
  updating: "Updating reviewed fields",
  removal_pending: "Removal incomplete",
  removed: "Removal verified",
  failed: "Not completed · review before retrying",
  needs_attention: "Needs attention · inspect in Shopify",
};
function adminLink(shop: string | null, id: string | null) {
  return ShopifyShopSchema.safeParse(shop).success &&
    ShopifyProductIdSchema.safeParse(id).success
    ? `https://${shop}/admin/products/${id!.split("/").at(-1)}`
    : null;
}
function UnavailableConnection() {
  const id = useId(),
    wrapper = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !wrapper.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      ref={wrapper}
      className={styles.connectForm}
      onMouseLeave={() => {
        if (!wrapper.current?.contains(document.activeElement)) setOpen(false);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <Button disabled className={styles.connectionUnavailable}>
        Connect Shopify
        <Icon name="arrow" size={17} />
      </Button>
      <button
        type="button"
        className={styles.connectionInfo}
        aria-label="Why Shopify connection is unavailable"
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onMouseEnter={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">!</span>
      </button>
      {open && (
        <span id={id} role="tooltip" className={styles.connectionTip}>
          Shopify connections are currently unavailable. You can continue
          without Shopify.
        </span>
      )}
    </div>
  );
}
export function Connections({ onboarding = false }: { onboarding?: boolean }) {
  const { controller, state, shopify } = useSession();
  const removalStatus = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState<
    { kind: "remove"; id: string } | { kind: "disconnect" } | null
  >(null);
  useEffect(() => {
    controller.shopifyVisible(true, !onboarding);
    return () => controller.shopifyVisible(false);
  }, [controller, onboarding]);
  const status = shopify.status,
    busy = !!shopify.busy,
    connected = shopify.verified && status?.state === "connected",
    simulated = !!status?.simulated;
  const hasConnectionContext =
    connected || !!status?.shop || !!status?.exports.length || !!status?.ended;
  const local = state.graph.products.filter((product) => !product.archived),
    active = status?.exports.filter((item) => item.state !== "removed") ?? [];
  const canWrite = connected && status.currency === "USD" && !busy;
  const onboardingComplete = onboarding && connected;
  const canRefresh =
    hasConnectionContext &&
    !!status &&
    !status.ended &&
    !connected &&
    (status.state !== "disconnected" || !shopify.verified);
  const canDisconnect =
    !!status?.shop &&
    !status.ended &&
    ["connected", "needs_attention"].includes(status.state);
  const canRetryRemoval = !!status?.ended && status.state !== "cleaned";
  const remaining = Math.max(
    0,
    SHOPIFY_LIMITS.products - (status?.exportSlotsUsed ?? 0),
  );
  const tracked = new Set(active.map((item) => item.sourceProductId));
  const selectedIds = exportSelection(
    local,
    tracked,
    controller.photos.availableIds(),
    remaining,
    selected,
  );
  const finish = async () => {
    if (!confirmation) return;
    if (confirmation.kind === "remove")
      await controller.removeShopify(confirmation.id);
    else await controller.disconnectShopify();
    setConfirmation(null);
  };
  const demoDetails = (
    <details className={styles.disclosure}>
      <summary>
        <Icon name="info" size={15} />
        <span>About this demo</span>
      </summary>
      <p>
        Sign in and approve access through Shopify. Connecting creates no
        products; exports happen only after your review. Installation depends on
        test-store eligibility.
      </p>
      <p>
        Shared fields: title, description, category, photos, Colour/Size
        options, SKUs and USD prices. Existing Shopify products are never
        edited.
      </p>
      <p>
        Use Disconnect and remove demo products before leaving. Closing,
        resetting or letting the demo expire does not remove Shopify products.
        Connections live only in server memory; after a restart, earlier exports
        may need to be deleted directly in Shopify.
      </p>
      {simulated && <p>Simulated connection data resets with the backend.</p>}
    </details>
  );
  return (
    <div
      className={`${styles.connections} ${onboarding ? styles.onboarding : ""}`}
    >
      {onboarding && (
        <div className={styles.welcome}>
          <span className={styles.eyebrow}>One optional step</span>
          <h1>Your storefront is ready.</h1>
          <p>You can continue to your storefront without Shopify.</p>
        </div>
      )}
      <section className={styles.card} aria-labelledby="shopify-heading">
        <div className={styles.header} data-tailor-target="shopify-connect">
          <div className={styles.identity}>
            <h2 id="shopify-heading" tabIndex={-1}>
              <a
                href="https://www.shopify.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Shopify website (opens in a new tab)"
              >
                <Image
                  src="/integrations/shopify-logo.svg"
                  alt="Shopify"
                  width={140}
                  height={40}
                  unoptimized
                />
              </a>
            </h2>
          </div>
          <span className={styles.badge} data-ready={connected}>
            {!hasConnectionContext
              ? "Not connected"
              : status
                ? status.ended
                  ? "Disconnected"
                  : !shopify.verified && status.state === "connected"
                    ? "Needs verification"
                    : states[status.state]
                : busy
                  ? "Checking availability"
                  : shopify.available === true
                    ? "Needs verification"
                    : "Unavailable"}
          </span>
        </div>
        {simulated && (
          <p className={styles.simulation}>
            <strong>Local simulation</strong> · No Shopify account is contacted.
          </p>
        )}
        <p>
          {status?.ended
            ? "Your local storefront is kept."
            : "Import products or export drafts with your Shopify test store."}
        </p>
        {status?.shop && (
          <dl className={styles.details}>
            <div>
              <dt>Store</dt>
              <dd>
                {status.name || status.shop}
                {status.name && status.name !== status.shop && (
                  <small>{status.shop}</small>
                )}
              </dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>{status.currency || "Not verified"}</dd>
            </div>
            <div>
              <dt>
                {status.ended ? "Products to remove" : "Retailor exports"}
              </dt>
              <dd>
                {status.ended ? (
                  active.length
                ) : (
                  <>
                    {status.productCount} known · {active.length} active or
                    unresolved exports
                  </>
                )}
              </dd>
            </div>
          </dl>
        )}
        {status?.currency && status.currency !== "USD" && !status.ended && (
          <p className={styles.warning}>
            This store uses {status.currency}. Reading is available; export
            requires a USD test store. EUR display settings do not convert
            export prices.
          </p>
        )}
        {!status?.ended &&
          !connected &&
          (!status ||
            [
              "unavailable",
              "disconnected",
              "authorizing",
              "needs_attention",
            ].includes(status.state)) && <UnavailableConnection />}
        {status?.ended && (
          <div
            ref={removalStatus}
            className={styles.removal}
            role="status"
            aria-live="polite"
            tabIndex={-1}
          >
            <span className={styles.removalIcon}>
              <Icon
                name={status.state === "cleaned" ? "check" : "info"}
                size={20}
              />
            </span>
            <div>
              <strong>
                {status.state === "cleaned"
                  ? status.exports.length
                    ? "Demo products removed"
                    : "Shopify disconnected"
                  : busy && status.state === "checking_outcome"
                    ? "Removing demo products…"
                    : "Shopify disconnected — removal incomplete"}
              </strong>
              <p>
                {status.state === "cleaned"
                  ? status.exports.length
                    ? "Your Retailor exports and collection were removed, and app access is closed."
                    : "No demo products were created. Shopify app access is closed."
                  : busy && status.state === "checking_outcome"
                    ? "Waiting for Shopify to confirm removal."
                    : active.length
                      ? "Some demo products remain. Retry removal below, or delete them directly in Shopify."
                      : "Product removal is settled; closing Shopify app access still needs attention. Retry below or check Shopify Settings → Apps."}
              </p>
              {!shopify.verified && !busy && (
                <p>
                  Removal status is unavailable. Nothing is being removed in the
                  background; retry explicitly when ready.
                </p>
              )}
            </div>
          </div>
        )}
        {!onboardingComplete &&
          (canRefresh || canDisconnect || canRetryRemoval || !onboarding) && (
            <div
              className={onboarding ? styles.actions : styles.footer}
              data-tailor-target={onboarding ? undefined : "shopify-cleanup"}
            >
              {canRefresh && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void controller.refreshShopify()}
                >
                  Refresh connection
                </Button>
              )}
              {canDisconnect && (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => setConfirmation({ kind: "disconnect" })}
                >
                  Disconnect and remove demo products
                  <Icon name="arrow" size={17} />
                </Button>
              )}
              {canRetryRemoval && (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={async () => {
                    await controller.disconnectShopify();
                    removalStatus.current?.focus({ preventScroll: true });
                  }}
                >
                  Retry removal <Icon name="arrow" size={17} />
                </Button>
              )}
              {!onboarding && demoDetails}
            </div>
          )}
        {hasConnectionContext && !onboardingComplete && (
          <div className={styles.notice}>
            {shopify.busy && <LoadingState compact title={shopify.busy} />}
            {shopify.notice && <p role="status">{shopify.notice}</p>}
            {shopify.reference && (
              <small>Request reference: {shopify.reference}</small>
            )}
          </div>
        )}
        {onboarding && (
          <div className={styles.footer}>
            <Button
              variant={connected ? "primary" : "secondary"}
              onClick={() => controller.continueFromConnection()}
            >
              {connected ? "Continue to storefront" : "Skip for now"}
              <Icon name="arrow" size={17} />
            </Button>
            {demoDetails}
          </div>
        )}
      </section>
      {!onboarding && (!status?.ended || status.state !== "cleaned") && (
        <>
          <section className={styles.section} aria-labelledby="shopify-exports">
            <div className={styles.header} data-tailor-target="shopify-export">
              <div>
                <span className={styles.eyebrow}>
                  {status?.ended ? "Removal recovery" : "Explicit sharing"}
                </span>
                <h3 id="shopify-exports">
                  {status?.ended
                    ? active.length
                      ? "Products still to remove"
                      : "Cleanup recovery"
                    : "Your Retailor products"}
                </h3>
              </div>
              {!status?.ended && (
                <span className={styles.fine}>
                  {status?.exportSlotsUsed ?? 0} / {SHOPIFY_LIMITS.products}{" "}
                  export slots used
                </span>
              )}
            </div>
            {!status?.ended && (
              <p>
                Choose products to export with their photos to the Retailor
                collection in Shopify. You will review everything before
                creating drafts.
              </p>
            )}
            {!!local.length && !status?.ended && (
              <>
                <GarmentPicker
                  products={local}
                  tracked={tracked}
                  remaining={remaining}
                  enabled={canWrite}
                  selected={selectedIds}
                  onSelect={setSelected}
                />
                <Button
                  disabled={!canWrite || !selectedIds.length || remaining === 0}
                  onClick={() => controller.reviewShopify(selectedIds)}
                >
                  Review draft export
                </Button>
              </>
            )}
            {!status?.exports.length && (
              <p className={styles.empty}>
                No products have been exported in this demo.
              </p>
            )}
            <div className={styles.exports}>
              {status?.exports
                .filter((item) => !status.ended || item.state !== "removed")
                .map((item) => {
                  const source = local.find(
                      (product) => product.id === item.sourceProductId,
                    ),
                    href = adminLink(status.shop, item.remoteId);
                  return (
                    <article className={styles.product} key={item.id}>
                      <strong>
                        {source?.title ??
                          "Garment removed from the local collection"}
                      </strong>
                      <p>{outcomes[item.state]}</p>
                      {item.state !== "removed" &&
                        item.revision !== state.graph.revision && (
                          <small>
                            The local collection changed after this export. This
                            draft keeps its last reviewed fields until an
                            explicit Update.
                          </small>
                        )}
                      {href && !simulated ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open owned product in Shopify ↗
                        </a>
                      ) : item.remoteId ? (
                        <small>
                          Simulated product · {item.remoteId.split("/").at(-1)}
                        </small>
                      ) : (
                        <small>
                          Uncertain exports remain tracked by their owned
                          handle.
                        </small>
                      )}
                      {item.state !== "removed" && !status.ended && (
                        <div className={styles.actions}>
                          <Button
                            variant="secondary"
                            disabled={busy || !connected}
                            onClick={() =>
                              void controller.checkShopify(item.id)
                            }
                          >
                            Check result
                          </Button>
                          {source && (
                            <Button
                              variant="secondary"
                              disabled={
                                !canWrite ||
                                [
                                  "removal_pending",
                                  "preparing",
                                  "creating",
                                ].includes(item.state)
                              }
                              onClick={() =>
                                controller.reviewShopify([source.id], true)
                              }
                            >
                              Review update
                            </Button>
                          )}
                          <Button
                            variant="quiet"
                            disabled={busy || !connected}
                            onClick={() =>
                              setConfirmation({ kind: "remove", id: item.id })
                            }
                          >
                            Remove draft
                          </Button>
                        </div>
                      )}
                      {!source && item.state !== "removed" && !status.ended && (
                        <p className={styles.fine}>
                          Remove this exported draft here, or use Disconnect and
                          remove demo products before leaving.
                        </p>
                      )}
                    </article>
                  );
                })}
            </div>
            {status?.state === "needs_attention" && (
              <div className={styles.warning}>
                <strong>Manual cleanup may be required.</strong>
                <p>
                  {status.ended && !active.length ? (
                    "No demo products remain to remove. Check the Retailor app in Shopify Settings → Apps. App removal is not yet confirmed."
                  ) : (
                    <>
                      Inspect the exact owned product links above in Shopify. If
                      access was revoked, remove those demo products manually.
                      Reconnecting this same unexpired demo may restore cleanup
                      access; an ended session cannot export new products.
                    </>
                  )}
                </p>
                {status.ended && (
                  <Button
                    variant="secondary"
                    disabled={!shopify.available || !shopify.verified || busy}
                    onClick={() => void controller.connectShopify()}
                  >
                    Restore removal access
                  </Button>
                )}
                {status.exports
                  .filter((item) => !item.remoteId && item.state !== "removed")
                  .map((item) => (
                    <p key={item.id}>
                      Inspect demo handle: <code>{item.handle}</code>
                    </p>
                  ))}
              </div>
            )}
          </section>
          {!status?.ended && <CatalogueBrowser />}
        </>
      )}
      {shopify.consent && (
        <ReviewDialog
          title="Simulated Shopify consent"
          onClose={() => void controller.simulateShopify(false)}
        >
          <p>
            This is a local test screen. No Shopify login or real account is
            contacted.
          </p>
          <p>
            Allow Retailor to read this simulated store and explicitly create,
            update and remove its own draft demo products? Connecting creates
            nothing.
          </p>
          <div className={styles.actions}>
            <Button
              disabled={busy}
              onClick={() => void controller.simulateShopify(true)}
            >
              Allow simulated connection
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void controller.simulateShopify(false)}
            >
              Decline
            </Button>
          </div>
        </ReviewDialog>
      )}
      {shopify.review && (
        <DraftReview
          review={shopify.review}
          destination={status}
          busy={busy}
          verified={shopify.verified}
          notice={shopify.notice}
          reference={shopify.reference}
          photo={(id) => {
            const value = controller.photos.view(id);
            return value ? { ...value, id } : undefined;
          }}
          onPhotoFailure={(id) => controller.photos.reportUnavailable(id)}
          onClose={() => controller.cancelShopifyReview()}
          onConfirm={() => void controller.confirmShopify()}
        />
      )}
      {confirmation && (
        <ReviewDialog
          title={
            confirmation.kind === "remove"
              ? "Remove this owned demo product?"
              : "Remove demo products and disconnect?"
          }
          onClose={() => setConfirmation(null)}
        >
          <p>
            {confirmation.kind === "remove"
              ? "Retailor will verify and remove only this session’s mapped product. Your connection and local garment stay available."
              : `Retailor will remove this session’s products and reconcile uncertain exports before uninstalling its app from ${status?.shop ?? "this store"}. Your local storefront stays available.`}
          </p>
          <p className={styles.fine}>
            Cleanup stays pending until verified. Lost access can require manual
            removal.
          </p>
          <div className={styles.actions}>
            <Button
              disabled={busy}
              aria-busy={busy}
              onClick={() => void finish()}
            >
              {busy
                ? "Removing demo products…"
                : confirmation.kind === "remove"
                  ? "Remove owned draft"
                  : "Remove drafts and disconnect"}
              {busy && <LoadingMark />}
            </Button>
            <Button variant="secondary" onClick={() => setConfirmation(null)}>
              Close
            </Button>
          </div>
        </ReviewDialog>
      )}
    </div>
  );
}
