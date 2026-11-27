import { SHOPIFY_LIMITS } from "@retailor/contracts/shopify";
import {
  CHECKOUT_LIMITS,
  CheckoutControlSchema,
} from "@retailor/contracts/checkout";
import type {
  PendingCheckout,
  CheckoutResult,
  CheckoutStart,
} from "@retailor/contracts/checkout";
import { checkoutQuote } from "@retailor/commerce/checkout";
import { checkoutRequester, checkoutBase64 } from "../checkout/request";
import type { CheckoutRequester } from "../checkout/request";
import { checkoutCurrent } from "../checkout/state";
import {
  CurrencySchema,
  CurrencyScopeSchema,
  INITIAL_CURRENCY,
  DisplayMinorSchema,
} from "@retailor/contracts/currency";
import type { Currency, CurrencyScope } from "@retailor/contracts/currency";
import { validateSnapshot } from "@retailor/commerce/currency";
import { requestCurrencyQuote } from "../currency/request";
import { selectedScope } from "../currency/display";
import { generateScenario } from "@retailor/commerce/scenarios";
import type {
  ScenarioPreset,
  ScenarioInfo,
} from "@retailor/contracts/scenarios";
import { ScenarioPresetSchema } from "@retailor/contracts/scenarios";
import {
  INITIAL_DASHBOARD,
  DashboardPeriodSchema,
  DashboardSeriesSchema,
  DashboardTargetSchema,
  dashboardRecord,
  ExpenseFiltersSchema,
  INITIAL_EXPENSE_FILTERS,
} from "../dashboard/state";
import type {
  DashboardPeriod,
  DashboardSeries,
  DashboardTarget,
  ExpenseFilters,
} from "../dashboard/state";
import { previewCommand } from "@retailor/commerce/effects";
import { animatePrefill, prefillFields } from "../assistants/operation-prefill";
import { USD_SCOPE } from "@retailor/contracts/currency";
import {
  openOwnerForm,
  editOwnerField,
  ownerIntent,
  OwnerFormSchema,
  OwnerViewSchema,
} from "../operations/state";
import type {
  OwnerForm,
  OwnerField,
  OwnerOperationType,
  OwnerReview,
  OwnerView,
} from "../operations/state";
import { INITIAL_SHOPPING, SHOPPER_INACTIVITY_MS } from "../bag/state";
import {
  ownerInputIssues,
  ownerFieldIssue,
  remainingOwnerIssues,
} from "../operations/validation";
import type { OwnerFieldIssue } from "../operations/validation";
import { SUCCESS_LABELS } from "../operations/presentation";
import type { CheckoutReview } from "../bag/state";
import {
  bagEntries,
  bagWitness,
  bagTotals,
  bagPromoDiscount,
  BAG_PROMO_CODE,
  displayedOrder,
} from "../bag/quote";
import {
  DesignSchema,
  withPageTemplates,
  heroPhotoIds,
  heroPhotoCount,
} from "@retailor/contracts/design";
import type { Design, HeroSlot } from "@retailor/contracts/design";
import type { CommerceGraph } from "@retailor/contracts/commerce";
import type { Photo } from "@retailor/contracts/photos";
import { CommandSchema } from "@retailor/contracts/commands";
import type { CommerceCommand } from "@retailor/contracts/commands";
import type { ProductInput } from "@retailor/contracts/product";
import { ShopifyController, emptyShopifyView } from "../shopify/controller";
import type { ShopifyView } from "../shopify/controller";
import type { ShopifyRequester } from "../shopify/request";
import { importCandidate, importedProductId } from "../shopify/import-model";
import { COMMERCE_LIMITS } from "@retailor/contracts/commerce";
import { ProductInputSchema } from "@retailor/contracts/product";
import {
  canRemoveSizeOption,
  suggestSizeOption,
} from "../catalogue/size-options";
import { applyCommand } from "@retailor/commerce/commands";
import { emptyGraph, freeze } from "@retailor/commerce/graph";
import { BrowserPhotoCache, CacheConflict } from "../photos/cache";
import {
  LogoContextSchema,
  LogoResultSchema,
  type LogoContext,
} from "@retailor/contracts/brand";
import { INITIAL_LOGOS, sameLogoContext } from "../logos/state";
import { LogoAssets, type LogoVerifier } from "../logos/controller";
import { logoRequester, type LogoRequester } from "../logos/request";
import type { PhotoCache } from "../photos/cache";
import { PhotoController } from "../photos/controller";
import type { NamedPhoto } from "../photos/controller";
import { loadSample, SAMPLE } from "../photos/sample";
import {
  parseDraft,
  reviseDraft,
  includeDraft,
  mergeDraft,
  applyPhotoLinks,
  automaticLinkPolicy,
  splitDraft,
  excludeSource,
} from "../catalogue/draft";
import type { CatalogueDraft } from "../catalogue/draft";
import { ApiRequestError } from "../../http/api-error";
import { BrowseSchema, INITIAL_BROWSE } from "../storefront/browse";
import type { BrowseState } from "../storefront/browse";
import {
  INITIAL_SETUP,
  confirmSetup,
  reconcileSetup,
  logoEligible,
  logoNameReady,
  designConfirmed,
  SetupStepSchema,
  updateBrand,
  brandValues,
  CLEAN_BRAND,
} from "../assistants/setup";
import type { BrandDraft } from "../assistants/setup";
import type { SetupStep } from "../assistants/setup";
import {
  INITIAL_DESIGN,
  SESSION_KEY,
  SESSION_BYTES,
  clearSavedProjection,
  readSavedPromotion,
  restoreProjection,
  recoverDesignPresets,
  recoverCurrency,
  writeProjection,
} from "./projection";
import type { Projection, Stage } from "./projection";
import {
  ASSISTANT_LIMITS,
  AssistantPayloadSchema,
  AssistantResultSchema,
  assistantFence,
} from "@retailor/contracts/assistant";
import type {
  AssistantResult,
  AssistantNavigation,
  AssistantRole,
} from "@retailor/contracts/assistant";
import { appendMessage, replyCurrent } from "../assistants/conversation";
import type { ChatMessage } from "../assistants/conversation";
import { currentAssistantContext, roleOf } from "../assistants/context";
import { TOUR_STEPS } from "../assistants/tour-targets";
import { localReply } from "../assistants/local";
import type { LocalShortcut } from "../assistants/local";
import { assistantRequester } from "../assistants/request";
import type { AssistantRequester } from "../assistants/request";
import { buildExport } from "./export";
import { ReportDownload, type DownloadPort } from "./download";
export type ProcessStep =
  | "Checking photos"
  | "Approving this request"
  | "Drafting products"
  | "Validating catalogue"
  | "Preparing your preview";
export interface CatalogueProcessor {
  mode: "development-fixture" | "live";
  interpret(input: {
    photos: Photo[];
    operationId: string;
    inputRevision: number;
    workspaceId: string;
    createdAt: string;
    expiresAt: string;
    derivatives: ReadonlyMap<string, Blob>;
    signal: AbortSignal;
    step(value: ProcessStep): void;
  }): Promise<CatalogueDraft>;
}
interface SessionOptions {
  shopifyRequest?: ShopifyRequester;
  shopifyNavigate?: (url: string) => void;
  checkoutRequest?: CheckoutRequester;
  checkoutNavigate?: (url: string) => void;
  download?: DownloadPort;
  logoRequest?: LogoRequester;
  logoVerify?: LogoVerifier;
  assistantRequest?: AssistantRequester;
  signal?: AbortSignal;
  fixtureAllowed: boolean;
  processor?: CatalogueProcessor;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  clock?: () => number;
  id?: () => string;
  cache?: (workspace: string, owner: string, expires: number) => PhotoCache;
  photos?: (cache: PhotoCache, expires: number) => PhotoController;
  scenarioFactory?: (
    catalogue: CommerceGraph,
    preset: ScenarioPreset,
    options: Parameters<typeof generateScenario>[2],
  ) => { graph: CommerceGraph; info: ScenarioInfo | null };
  currencyQuote?: (signal: AbortSignal) => Promise<unknown>;
}
export type ScenarioReview = ReturnType<typeof generateScenario> & {
  expectedRevision: number;
  sourceScenarioId: string;
  expiresAt: number;
  photoWitness: string;
};
export interface SessionSnapshot {
  shopify: ShopifyView;
  checkoutBusy: boolean;
  checkoutAvailable: boolean | null;
  checkoutNotice: string;
  checkoutOutcome: CheckoutResult["status"] | null;
  logoBusy: boolean;
  logoNotice: string;
  assistantDraft: string;
  assistantBusy: boolean;
  assistantNotice: string;
  tour: { role: AssistantRole; index: number; from?: number } | null;
  dialog: "reset" | "rebuild" | "leave-design" | null;
  state: Projection;
  notice: string;
  recoveryNotice: string;
  ready: boolean;
  sampleBusy: boolean;
  processStep: ProcessStep;
  missingPhotoIds: readonly string[];
  heroBusy: boolean;
  currencyBusy: boolean;
  currencyNotice: string;
  ownerForm: OwnerForm | null;
  ownerSurface: "dashboard" | "tailor";
  ownerFilling: OwnerField | null;
  ownerResult: {
    receiptId: string;
    type: OwnerOperationType;
    effect: OwnerReview["effect"];
  } | null;
  ownerReview: OwnerReview | null;
  ownerNotice: string;
  ownerNoticeTone: "info" | "error" | "success";
  ownerIssues: readonly OwnerFieldIssue[];
  ownerPhotoBusy: boolean;
  ownerExpenseFilters: ExpenseFilters;
  scenarioReview: ScenarioReview | null;
  bagOpen: boolean;
  bagReceiptId: string | null;
  bagNotice: string;
  checkoutReview: CheckoutReview | null;
  preparedLogo: {
    designRevision: number;
    name: string;
    theme: Design["theme"];
    typography: Design["typography"];
    candidates: 3;
  } | null;
}
/** The single owner of workflow/domain/presentation; photo resources remain its owned child. */
export class SessionController {
  private shopify: ShopifyController | undefined;
  private readonly clock: () => number;
  private readonly id: () => string;
  private readonly owner: string;
  private readonly download: ReportDownload;
  private readonly aborted = () => this.dispose();
  private listeners = new Set<() => void>();
  private generation = 0;
  private pendingStage: Stage | null = null;
  private currencyOperation: AbortController | undefined;
  private currencyGeneration = 0;
  private operation: AbortController | undefined;
  private assistantOperation: AbortController | undefined;
  private logoOperation: AbortController | undefined;
  private logoAssets: LogoAssets | undefined;
  private cancelPrefill: (() => void) | undefined;
  private active = true;
  private aiAttention = false;
  private recovering = false;
  private resetting = false;
  private unlistenPhotos: (() => void) | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private lastPhotoRevision = 0;
  private snapshot: SessionSnapshot;
  private checkoutOperation: AbortController | undefined;
  private checkoutCapability: AbortController | undefined;
  photos!: PhotoController;
  private constructor(private readonly options: SessionOptions) {
    this.clock = options.clock ?? Date.now;
    this.id = options.id ?? (() => crypto.randomUUID());
    this.owner = this.id();
    this.download = new ReportDownload(options.download);
    options.signal?.addEventListener("abort", this.aborted, { once: true });
    this.snapshot = {
      shopify: emptyShopifyView(),
      checkoutBusy: false,
      checkoutAvailable: null,
      checkoutNotice: "",
      checkoutOutcome: null,
      logoBusy: false,
      logoNotice: "",
      assistantDraft: "",
      assistantBusy: false,
      assistantNotice: "",
      tour: null,
      dialog: null,
      state: this.fresh(),
      notice: "",
      recoveryNotice: "",
      ready: false,
      sampleBusy: false,
      processStep: "Checking photos",
      missingPhotoIds: [],
      heroBusy: false,
      currencyBusy: false,
      currencyNotice: "",
      ownerForm: null,
      ownerSurface: "dashboard",
      ownerFilling: null,
      ownerResult: null,
      ownerReview: null,
      ownerNotice: "",
      ownerNoticeTone: "info",
      ownerIssues: [],
      ownerPhotoBusy: false,
      ownerExpenseFilters: { ...INITIAL_EXPENSE_FILTERS },
      scenarioReview: null,
      bagOpen: false,
      bagReceiptId: null,
      bagNotice: "",
      checkoutReview: null,
      preparedLogo: null,
    };
  }
  private fresh(): Projection {
    const at = new Date(this.clock()).toISOString();
    return {
      schemaVersion: 1,
      savedAt: at,
      graph: emptyGraph({
        workspaceId: this.id(),
        scenarioId: this.id(),
        createdAt: at,
      }),
      stage: "choose",
      inputRevision: 0,
      selectedIds: [],
      photoLinks: [],
      photoLinksInitialized: false,
      autoLinkPhotos: true,
      photos: [],
      draft: null,
      acceptedDesign: { ...INITIAL_DESIGN },
      previewDesign: { ...INITIAL_DESIGN },
      presentationRevision: 0,
      fixture: this.options.fixtureAllowed,
      pendingProvider: null,
      browse: structuredClone(INITIAL_BROWSE),
      setup: structuredClone(INITIAL_SETUP),
      hasAcceptedLook: false,
      shopifyChoice: "pending",
      tourSeen: { preview: false, storefront: false },
      designEditing: false,
      currency: structuredClone(INITIAL_CURRENCY),
      orderDisplays: [],
      shopping: structuredClone(INITIAL_SHOPPING),
      stripeCheckout: null,
      checkoutOrders: [],
      scenario: null,
      ownerView: "overview",
      ownerSearch: "",
      ownerPage: 0,
      dashboard: structuredClone(INITIAL_DASHBOARD),
      conversation: [],
      logos: structuredClone(INITIAL_LOGOS),
    };
  }
  static async open(options: SessionOptions) {
    const controller = new SessionController(options);
    await controller.initialize();
    return controller;
  }
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(patch: Partial<SessionSnapshot>, persist = true) {
    const state = patch.state ?? this.snapshot.state;
    if (
      this.logoOperation &&
      (state.previewDesign.revision !==
        this.snapshot.state.previewDesign.revision ||
        state.previewDesign.name !== this.snapshot.state.previewDesign.name ||
        state.previewDesign.theme !== this.snapshot.state.previewDesign.theme ||
        state.previewDesign.typography !==
          this.snapshot.state.previewDesign.typography ||
        state.graph.workspaceId !== this.snapshot.state.graph.workspaceId ||
        state.stage !== this.snapshot.state.stage)
    ) {
      this.logoOperation.abort();
      this.logoOperation = undefined;
      patch = {
        ...patch,
        logoBusy: false,
        preparedLogo: null,
        logoNotice:
          "The look changed. Earlier logo results cannot attach to it. Your wordmark is ready.",
      };
    }
    if (
      state.graph.revision !== this.snapshot.state.graph.revision ||
      state.stage !== this.snapshot.state.stage ||
      state.ownerView !== this.snapshot.state.ownerView ||
      state.graph.scenarioId !== this.snapshot.state.graph.scenarioId
    ) {
      this.cancelPrefill?.();
      this.cancelPrefill = undefined;
      patch = { ...patch, ownerFilling: null };
    }
    if (
      this.assistantOperation &&
      (state.graph.revision !== this.snapshot.state.graph.revision ||
        state.graph.scenarioId !== this.snapshot.state.graph.scenarioId ||
        state.graph.workspaceId !== this.snapshot.state.graph.workspaceId ||
        roleOf(state) !== roleOf(this.snapshot.state))
    ) {
      this.assistantOperation.abort();
      this.assistantOperation = undefined;
      patch = {
        ...patch,
        assistantBusy: false,
        assistantNotice:
          "The workspace changed. Send again with the current view.",
      };
    }
    if (state.stage !== this.snapshot.state.stage)
      patch = { ...patch, tour: null, assistantDraft: "" };
    const checkout = this.snapshot.state.stripeCheckout;
    if (
      this.checkoutOperation &&
      checkout &&
      (!state.stripeCheckout ||
        !checkoutCurrent(
          checkout,
          state,
          this.photos.availableIds(),
          this.clock(),
        ))
    )
      this.checkoutOperation.abort();
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      missingPhotoIds: state.photos
        .filter((photo) => !this.photos?.availableIds().has(photo.id))
        .map((photo) => photo.id),
    };
    this.shopify?.invalidate();
    if (persist && this.snapshot.ready) this.persist();
    for (const listener of this.listeners) listener();
  }
  private state(patch: Partial<Projection>, notice = this.snapshot.notice) {
    this.update({
      state: freeze({ ...this.snapshot.state, ...patch }),
      notice,
    });
  }
  private persist() {
    try {
      const { storage } = this.options;
      if (!storage) throw new Error("Storage unavailable");
      const { promotionSaved } = writeProjection(
        storage,
        {
          ...this.snapshot.state,
          pendingProvider:
            this.snapshot.state.stage === "process"
              ? "catalogue"
              : this.logoOperation
                ? "logos"
                : this.assistantOperation
                  ? "assistant"
                  : null,
        },
        this.clock(),
      );
      if (!promotionSaved)
        this.snapshot = {
          ...this.snapshot,
          recoveryNotice:
            "Your workspace is saved. The bag promotion may reset on refresh.",
        };
    } catch {
      this.snapshot = {
        ...this.snapshot,
        recoveryNotice:
          "Your work is usable in memory. Browser storage is unavailable; refresh may lose changes.",
      };
    }
  }
  private async initialize() {
    if (this.options.signal?.aborted) {
      this.dispose();
      return;
    }
    let interrupted = false;
    try {
      const encoded = this.options.storage?.getItem(SESSION_KEY);
      if (encoded) {
        if (encoded.length > SESSION_BYTES)
          throw new Error("Oversized projection");
        const raw: unknown = JSON.parse(encoded);
        const restored = restoreProjection(
          raw,
          this.clock(),
          this.options.fixtureAllowed,
          readSavedPromotion(this.options.storage),
        );
        interrupted =
          restored.pendingProvider !== null ||
          (typeof raw === "object" &&
            raw !== null &&
            "stage" in raw &&
            raw.stage === "process");
        this.snapshot.state = {
          ...restored,
          ownerView:
            restored.ownerView === "traffic" ? "overview" : restored.ownerView,
          pendingProvider: null,
          ...(restored.designEditing ? { ownerView: "design" as const } : {}),
        };
        if (
          recoverCurrency(raw, this.clock(), this.options.fixtureAllowed)
            .repaired
        )
          this.snapshot.currencyNotice =
            "Euro pricing is unavailable right now; prices are shown in USD. Price bounds were cleared.";
        if (recoverDesignPresets(raw).repaired)
          this.snapshot.recoveryNotice =
            "An unavailable saved style was replaced with Studio, Ink / Paper or Editorial. Your catalogue and records are preserved; review the look with Tailor.";
      }
    } catch {
      this.snapshot.recoveryNotice =
        "The saved workspace is unavailable or expired. Begin a fresh collection; no processing was repeated.";
      try {
        clearSavedProjection(this.options.storage);
      } catch {
        /* Memory remains usable. */
      }
    }
    await this.attachPhotos();
    if (!this.active) return;
    this.update({
      ready: true,
      notice: interrupted
        ? "A request was interrupted. Its provider outcome may be unknown; completed work is kept. Nothing was repeated. Retry only when you choose."
        : "",
    });
    this.timer = setInterval(() => this.checkExpiry(), 5000);
    this.startShopify();
  }
  private startShopify() {
    if (!this.options.shopifyRequest || !this.active) return;
    const graph = this.snapshot.state.graph,
      photos = this.photos;
    this.shopify = new ShopifyController(
      {
        workspaceId: graph.workspaceId,
        createdAt: Date.parse(graph.createdAt),
        expiresAt: Date.parse(graph.expiresAt),
        revision: () => this.snapshot.state.graph.revision,
      },
      this.options.shopifyRequest,
      (shopify) => this.update({ shopify }, false),
      this.options.storage,
      this.options.shopifyNavigate,
      this.clock,
      (products) => this.discardShopifyImportPhotos(products, photos),
    );
    void this.shopify.initialize();
  }
  private canManageShopify() {
    return (
      this.valid() &&
      (this.snapshot.state.stage === "connect" ||
        (this.snapshot.state.stage === "dashboard" &&
          this.snapshot.state.ownerView === "connections"))
    );
  }
  shopifyVisible(visible: boolean, catalogue = false) {
    this.shopify?.visible(visible && this.canManageShopify(), catalogue);
  }
  refreshShopify() {
    if (this.canManageShopify()) return this.shopify?.refresh();
  }
  readShopify(next = false) {
    if (this.canManageShopify()) return this.shopify?.browse(next, !next);
  }
  chooseShopifyCollection(id: string | null) {
    if (this.canManageShopify()) return this.shopify?.chooseCollection(id);
  }
  moreShopifyCollections() {
    if (this.canManageShopify()) return this.shopify?.moreCollections();
  }
  private async discardShopifyImportPhotos(
    products: readonly ProductInput[],
    photos: PhotoController,
  ) {
    const used = new Set([
      ...this.snapshot.state.graph.photos.map((photo) => photo.id),
      ...this.snapshot.state.selectedIds,
    ]);
    for (const id of new Set(products.flatMap((product) => product.imageIds)))
      if (!used.has(id)) await photos.remove(id);
  }
  prepareShopifyImport(ids: string[]) {
    if (
      !this.canManageShopify() ||
      !this.shopify ||
      this.photos.getSnapshot().busy
    )
      return;
    const graph = this.snapshot.state.graph,
      photos = this.photos,
      generation = this.generation;
    const capacity = Math.min(
      COMMERCE_LIMITS.activeProducts -
        graph.products.filter((product) => !product.archived).length,
      COMMERCE_LIMITS.products - graph.products.length,
    );
    return this.shopify.prepareImport(
      ids,
      async (source, signal) => {
        const current = () =>
          !signal.aborted &&
          this.canManageShopify() &&
          this.photos === photos &&
          generation === this.generation &&
          this.snapshot.state.graph.revision === graph.revision;
        const id = await importedProductId(
          this.snapshot.shopify.status?.shop ?? "",
          source.product.id,
        );
        if (!current()) throw new ApiRequestError("STALE");
        if (graph.products.some((product) => product.id === id))
          throw new Error("Duplicate import");
        // Validate metadata before decoding/downloading into the local cache.
        importCandidate(source.product, id, ["pending_photo"]);
        const existing = new Set(photos.availableIds());
        const cancel = () => photos.cancel();
        signal.addEventListener("abort", cancel, { once: true });
        try {
          signal.throwIfAborted();
          const files = source.photos.map((photo) => ({
            name: `${source.product.title.slice(0, 90)}.webp`,
            blob: new Blob(
              [
                Uint8Array.from(atob(photo.base64), (char) =>
                  char.charCodeAt(0),
                ),
              ],
              { type: photo.image.mime },
            ),
          }));
          const added = await photos.add(files, undefined, false, "reuse");
          if (!current() || added.length !== files.length)
            throw new ApiRequestError("STALE");
          const candidate = importCandidate(source.product, id, [
            ...new Set(added),
          ]);
          photos.require(candidate.imageIds);
          return candidate;
        } catch (error) {
          for (const photoId of photos.availableIds())
            if (!existing.has(photoId)) await photos.remove(photoId);
          throw error;
        } finally {
          signal.removeEventListener("abort", cancel);
        }
      },
      capacity,
    );
  }
  cancelShopifyImport() {
    this.shopify?.cancelImport();
  }
  confirmShopifyImport(
    stock: number,
    confirmedClothing: boolean,
    categories: Record<string, ProductInput["category"]>,
  ) {
    if (
      !this.canManageShopify() ||
      !confirmedClothing ||
      !Number.isSafeInteger(stock) ||
      stock < 0 ||
      stock > 10000
    )
      return;
    return this.shopify?.confirmImport(async (products, revision, signal) => {
      const current = () =>
        !signal.aborted &&
        this.canManageShopify() &&
        this.snapshot.state.graph.revision === revision;
      const photoIds = [
        ...new Set(products.flatMap((product) => product.imageIds)),
      ];
      if (
        !current() ||
        !(await this.photos.checkpoint(photoIds, signal)) ||
        !current()
      )
        throw new ApiRequestError("STALE");
      const context = {
        now: new Date(this.clock()).toISOString(),
        availablePhotoIds: this.photos.availableIds(),
      };
      let graph = this.snapshot.state.graph;
      const descriptors = this.photos
        .descriptors()
        .filter((photo) => photoIds.includes(photo.id));
      const register = applyCommand(
        graph,
        this.makeCommand(graph, "registerPhotos", { photos: descriptors }),
        context,
      );
      if (!register.ok) throw new ApiRequestError("INVALID_INPUT");
      graph = register.graph;
      for (const product of products) {
        const candidate = ProductInputSchema.parse({
          ...product,
          category: categories[product.id] ?? product.category,
          variants: product.variants.map((variant) => ({
            ...variant,
            openingStock: stock,
          })),
        });
        const result = applyCommand(
          graph,
          this.makeCommand(graph, "createProduct", candidate),
          context,
        );
        if (!result.ok) throw new ApiRequestError("INVALID_INPUT");
        graph = result.graph;
      }
      if (!current()) throw new ApiRequestError("STALE");
      const retained = new Map(
        this.snapshot.state.photos.map((photo) => [photo.id, photo]),
      );
      for (const photo of descriptors) retained.set(photo.id, photo);
      this.state({ graph, photos: [...retained.values()] });
      this.protectDesignPhotos();
    });
  }
  simulateShopify(approved: boolean) {
    if (this.canManageShopify()) return this.shopify?.consent(approved);
  }
  connectShopify() {
    if (!this.canManageShopify()) return;
    const returnTo =
      this.snapshot.state.stage === "connect" ? "onboarding" : "connections";
    return this.shopify?.connect(returnTo, async (signal) => {
      const state = this.snapshot.state;
      if (
        !this.options.storage ||
        !(await this.photos.checkpoint(
          state.photos.map((photo) => photo.id),
          signal,
        )) ||
        !this.canManageShopify() ||
        state !== this.snapshot.state
      )
        return false;
      try {
        const { encoded } = writeProjection(
          this.options.storage,
          state,
          this.clock(),
        );
        return this.options.storage.getItem(SESSION_KEY) === encoded;
      } catch {
        return false;
      }
    });
  }
  reviewShopify(ids: string[], update = false) {
    if (
      !this.canManageShopify() ||
      !ids.length ||
      ids.length > SHOPIFY_LIMITS.products ||
      new Set(ids).size !== ids.length
    )
      return;
    const products = ids.map((id) =>
      this.snapshot.state.graph.products.find(
        (product) => product.id === id && !product.archived,
      ),
    );
    if (
      products.some(
        (product) =>
          !product ||
          product.imageIds.some((id) => !this.photos.availableIds().has(id)),
      )
    ) {
      this.shopify?.missingPhotos();
      return;
    }
    this.shopify?.prepare(
      products.filter((product) => !!product),
      update,
    );
  }
  cancelShopifyReview() {
    this.shopify?.cancelReview();
  }
  confirmShopify() {
    if (!this.canManageShopify()) return;
    return this.shopify?.confirm(async (product, revision, signal) => {
      if (
        !this.canManageShopify() ||
        this.snapshot.state.graph.revision !== revision
      )
        throw new ApiRequestError("STALE");
      const photos = [];
      for (const id of product.imageIds) {
        const photo = this.photos.get(id);
        if (!photo || !this.photos.availableIds().has(id))
          throw new ApiRequestError("STALE");
        photos.push({
          image: photo.photo.derivative,
          base64: await checkoutBase64(photo.derivative, signal),
        });
      }
      return {
        schemaVersion: 1,
        workspaceId: this.snapshot.state.graph.workspaceId,
        revision,
        product,
        photos,
      };
    });
  }
  checkShopify(exportId: string) {
    if (this.canManageShopify()) return this.shopify?.check(exportId);
  }
  removeShopify(exportId: string) {
    if (this.canManageShopify()) return this.shopify?.remove(exportId);
  }
  disconnectShopify() {
    if (this.canManageShopify()) return this.shopify?.disconnect();
  }
  async resumeShopify(
    outcome: "connected" | "cancelled" | "needs_attention",
    returnTo: "onboarding" | "connections",
  ) {
    if (!this.valid()) return;
    if (
      returnTo === "connections" &&
      this.snapshot.state.hasAcceptedLook &&
      this.snapshot.state.stage !== "connect"
    )
      this.state({ stage: "dashboard", ownerView: "connections" });
    await this.shopify?.resume(outcome);
  }
  private async attachPhotos(): Promise<void> {
    if (!this.active) return;
    const graph = this.snapshot.state.graph,
      expires = Date.parse(graph.expiresAt),
      cache =
        this.options.cache?.(graph.workspaceId, this.owner, expires) ??
        new BrowserPhotoCache(graph.workspaceId, this.owner, expires);
    try {
      try {
        await cache.heartbeat();
      } catch (error) {
        if (!(error instanceof CacheConflict)) throw error;
        await new Promise<void>((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            this.options.signal?.removeEventListener("abort", finish);
            resolve();
          };
          const timer = setTimeout(finish, 150);
          this.options.signal?.addEventListener("abort", finish, {
            once: true,
          });
        });
        if (!this.active) {
          await cache.close().catch(() => undefined);
          return;
        }
        await cache.heartbeat();
      }
    } catch (error) {
      if (error instanceof CacheConflict) {
        await cache.close().catch(() => undefined);
        this.snapshot = {
          ...this.snapshot,
          state: this.fresh(),
          recoveryNotice:
            "Another tab owns that collection. This tab starts its own independent demo; the other tab is preserved.",
        };
        return this.attachPhotos();
      }
      this.snapshot.recoveryNotice =
        "Temporary photo storage is unavailable. In-memory work is usable; refresh recovery may need reselection.";
    }
    if (!this.active) {
      await cache.close().catch(() => undefined);
      return;
    }
    this.photos =
      this.options.photos?.(cache, expires) ??
      new PhotoController({ cache, expires });
    this.photos.activate();
    this.logoAssets = new LogoAssets(cache, this.options.logoVerify);
    const recoveredLogos = await this.logoAssets.recover(
      this.snapshot.state.logos.candidates,
      this.options.signal ?? new AbortController().signal,
    );
    if (!this.active) {
      this.logoAssets.dispose();
      return;
    }
    const availableLogoIds = new Set(recoveredLogos.map((c) => c.id));
    const lostLogo = Boolean(
      this.snapshot.state.acceptedDesign.logoId &&
      !availableLogoIds.has(this.snapshot.state.acceptedDesign.logoId),
    );
    this.snapshot.state = {
      ...this.snapshot.state,
      logos: {
        ...this.snapshot.state.logos,
        candidates: recoveredLogos,
        reviewed: [],
      },
      acceptedDesign: {
        ...this.snapshot.state.acceptedDesign,
        logoId: availableLogoIds.has(
          this.snapshot.state.acceptedDesign.logoId ?? "",
        )
          ? this.snapshot.state.acceptedDesign.logoId
          : null,
      },
      previewDesign: {
        ...this.snapshot.state.previewDesign,
        logoId: availableLogoIds.has(
          this.snapshot.state.previewDesign.logoId ?? "",
        )
          ? this.snapshot.state.previewDesign.logoId
          : null,
      },
    };
    if (lostLogo)
      this.snapshot.logoNotice =
        "Temporary logo bytes are unavailable. Your storefront uses its wordmark; no generation was repeated.";
    this.recovering = true;
    if (this.snapshot.state.photos.length)
      await this.photos.recover(
        this.snapshot.state.selectedIds,
        this.snapshot.state.photos,
      );
    this.photos.restoreLinks(
      this.snapshot.state.photoLinks,
      this.snapshot.state.photoLinksInitialized,
      this.snapshot.state.autoLinkPhotos,
    );
    this.recovering = false;
    if (!this.active) return;
    this.lastPhotoRevision = this.photos.getSnapshot().revision;
    this.protectDesignPhotos();
    this.unlistenPhotos = this.photos.subscribe(() => this.photoChanged());
  }
  private photoChanged() {
    if (!this.active || this.recovering) return;
    const photoState = this.photos.getSnapshot();
    if (photoState.revision !== this.lastPhotoRevision) {
      this.lastPhotoRevision = photoState.revision;
      const selectedIds = photoState.items.map((item) => item.photo.id);
      const changed =
        selectedIds.join("|") !== this.snapshot.state.selectedIds.join("|") ||
        JSON.stringify(photoState.links) !==
          JSON.stringify(this.snapshot.state.photoLinks) ||
        photoState.linksInitialized !==
          this.snapshot.state.photoLinksInitialized ||
        photoState.autoLink !== this.snapshot.state.autoLinkPhotos ||
        photoState.items.some(
          (item) =>
            JSON.stringify(item.photo) !==
            JSON.stringify(
              this.snapshot.state.photos.find(
                (photo) => photo.id === item.photo.id,
              ),
            ),
        );
      if (changed) {
        if (this.snapshot.state.stage === "process") this.cancelOperation();
        const retained = new Map(
          this.snapshot.state.graph.photos.map((photo) => [photo.id, photo]),
        );
        for (const photo of this.photos.descriptors())
          retained.set(photo.id, photo);
        this.state(
          {
            selectedIds,
            photoLinks: photoState.links.map((group) => [...group]),
            photoLinksInitialized: photoState.linksInitialized,
            autoLinkPhotos: photoState.autoLink,
            photos: [...retained.values()],
            draft: null,
            inputRevision: this.snapshot.state.inputRevision + 1,
            stage: "choose",
          },
          "Photo selection changed. Any previous draft needs a deliberate rebuild.",
        );
        return;
      }
    }
    this.update({}, false);
  }
  private cancelCurrencyRequest() {
    this.currencyGeneration++;
    this.currencyOperation?.abort();
    this.currencyOperation = undefined;
    this.update({ currencyBusy: false }, false);
  }
  private applyCurrency(
    selected: Currency,
    acceptedSnapshot = this.snapshot.state.currency.acceptedSnapshot,
  ) {
    const state = this.snapshot.state,
      changed = selected !== state.currency.selected,
      clearedBounds =
        state.browse.filters.minPrice !== null ||
        state.browse.filters.maxPrice !== null;
    this.state({
      currency: { selected, acceptedSnapshot },
      ...(changed
        ? {
            browse: {
              ...state.browse,
              filters: {
                ...state.browse.filters,
                minPrice: null,
                maxPrice: null,
              },
            },
            presentationRevision: state.presentationRevision + 1,
          }
        : {}),
    });
    if (changed)
      this.update(
        {
          checkoutReview: null,
          bagNotice: "Currency changed. Review the displayed order again.",
        },
        false,
      );
    this.update(
      {
        currencyNotice:
          changed && clearedBounds
            ? "Price bounds were cleared for this currency."
            : "",
      },
      false,
    );
  }
  async selectCurrency(value: Currency) {
    if (
      !this.valid() ||
      !["style", "storefront", "dashboard"].includes(
        this.snapshot.state.stage,
      ) ||
      !CurrencySchema.safeParse(value).success
    )
      return;
    this.cancelCurrencyRequest();
    if (value === "USD") {
      this.applyCurrency("USD");
      return;
    }
    const accepted = this.snapshot.state.currency.acceptedSnapshot;
    if (accepted) {
      try {
        validateSnapshot(accepted, this.clock(), this.options.fixtureAllowed);
        this.applyCurrency("EUR", accepted);
        return;
      } catch {
        this.applyCurrency("USD", null);
      }
    }
    const operation = new AbortController(),
      generation = this.currencyGeneration,
      workspace = this.snapshot.state.graph.workspaceId;
    this.currencyOperation = operation;
    this.update(
      {
        currencyBusy: true,
        currencyNotice:
          "Getting Euro reference prices. USD browsing remains available.",
      },
      false,
    );
    const stopped = new Promise<never>((_resolve, reject) => {
      operation.signal.addEventListener(
        "abort",
        () => reject(new Error("Currency request stopped")),
        { once: true },
      );
    });
    const timer = setTimeout(() => operation.abort(), 7000);
    try {
      const quote = await Promise.race([
        (this.options.currencyQuote ?? requestCurrencyQuote)(operation.signal),
        stopped,
      ]);
      if (
        !this.active ||
        operation.signal.aborted ||
        generation !== this.currencyGeneration ||
        workspace !== this.snapshot.state.graph.workspaceId ||
        !this.valid()
      )
        return;
      const snapshot = validateSnapshot(
        quote,
        this.clock(),
        this.options.fixtureAllowed,
      );
      this.applyCurrency("EUR", snapshot);
    } catch {
      if (
        this.active &&
        generation === this.currencyGeneration &&
        workspace === this.snapshot.state.graph.workspaceId
      )
        this.update(
          {
            currencyNotice:
              "Euro pricing is unavailable right now; prices are shown in USD.",
          },
          false,
        );
    } finally {
      clearTimeout(timer);
      operation.abort();
      if (this.active && generation === this.currencyGeneration) {
        this.currencyOperation = undefined;
        this.update({ currencyBusy: false }, false);
      }
    }
  }
  filterDisplayBudget(maximum: number, expectedScope: CurrencyScope) {
    if (
      !this.valid() ||
      this.snapshot.state.stage !== "storefront" ||
      !DisplayMinorSchema.safeParse(maximum).success
    )
      return;
    const state = this.snapshot.state;
    if (
      JSON.stringify(expectedScope) !==
      JSON.stringify(selectedScope(state.currency))
    ) {
      this.update(
        { currencyNotice: "Currency changed. Review your price budget." },
        false,
      );
      return;
    }
    this.browse({
      page: "collection",
      filters: { ...state.browse.filters, minPrice: null, maxPrice: maximum },
    });
  }
  ownerNavigate(view: OwnerView) {
    if (!this.ownerAllowed() || !OwnerViewSchema.safeParse(view).success)
      return;
    this.stopOwnerPrefill();
    this.update(
      { ownerReview: null, ownerNotice: "", ownerNoticeTone: "info" },
      false,
    );
    this.state({
      ownerView: view === "traffic" ? "overview" : view,
      ownerSearch: "",
      ownerPage: 0,
      presentationRevision: this.snapshot.state.presentationRevision + 1,
    });
  }
  setDashboardPeriod(period: DashboardPeriod) {
    if (
      !this.ownerAllowed() ||
      !DashboardPeriodSchema.safeParse(period).success
    )
      return;
    this.state({
      dashboard: {
        ...this.snapshot.state.dashboard,
        period,
        source: null,
        page: 0,
      },
      presentationRevision: this.snapshot.state.presentationRevision + 1,
    });
  }
  setDashboardSeries(series: DashboardSeries) {
    if (
      !this.ownerAllowed() ||
      !DashboardSeriesSchema.safeParse(series).success
    )
      return;
    this.state({
      dashboard: {
        ...this.snapshot.state.dashboard,
        series,
        source: null,
        page: 0,
      },
      presentationRevision: this.snapshot.state.presentationRevision + 1,
    });
  }
  pinDashboard(target: DashboardTarget) {
    if (!this.ownerAllowed()) return;
    const parsed = DashboardTargetSchema.safeParse(target);
    if (parsed.success)
      this.state({
        dashboard: { ...this.snapshot.state.dashboard, pinned: parsed.data },
      });
  }
  openDashboardEvidence(target: DashboardTarget) {
    if (!this.ownerAllowed()) return;
    const parsed = DashboardTargetSchema.safeParse(target);
    if (parsed.success)
      this.state({
        dashboard: {
          ...this.snapshot.state.dashboard,
          target: parsed.data,
          pinned: parsed.data,
          source: null,
          page: 0,
        },
      });
  }
  openDashboardSource(reference: string | null) {
    if (!this.ownerAllowed() || !this.snapshot.state.dashboard.target) return;
    if (reference && !dashboardRecord(this.snapshot.state.graph, reference))
      return;
    this.state({
      dashboard: { ...this.snapshot.state.dashboard, source: reference },
    });
  }
  closeDashboardEvidence() {
    if (this.valid())
      this.state({
        dashboard: {
          ...this.snapshot.state.dashboard,
          target: null,
          source: null,
        },
      });
  }
  setDashboardEvidencePage(page: number) {
    if (
      !this.ownerAllowed() ||
      !Number.isInteger(page) ||
      page < 0 ||
      page > 40
    )
      return;
    this.state({ dashboard: { ...this.snapshot.state.dashboard, page } });
  }
  setOwnerExpenseFilters(patch: Partial<ExpenseFilters>) {
    if (!this.ownerAllowed()) return;
    const parsed = ExpenseFiltersSchema.safeParse({
      ...this.snapshot.ownerExpenseFilters,
      ...patch,
    });
    if (parsed.success)
      this.update({ ownerExpenseFilters: parsed.data }, false);
  }
  dismissOwnerNotice() {
    if (this.ownerAllowed()) this.update({ ownerNotice: "" }, false);
  }
  ownerSearch(value: string) {
    if (!this.ownerAllowed() || value.length > 100) return;
    this.state({ ownerSearch: value, ownerPage: 0 });
  }
  ownerPage(value: number) {
    if (
      !this.ownerAllowed() ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 16
    )
      return;
    this.state({ ownerPage: value });
  }
  editOwnerReview() {
    this.update({ ownerReview: null }, false);
  }
  private ownerAllowed() {
    return (
      this.valid() &&
      this.snapshot.state.stage === "dashboard" &&
      !this.snapshot.state.designEditing
    );
  }
  openOwnerOperation(type: OwnerOperationType, targetId?: string) {
    if (!this.ownerAllowed()) return;
    this.stopOwnerPrefill();
    this.photos.cancel();
    try {
      this.update(
        {
          ownerForm: openOwnerForm(
            this.snapshot.state.graph,
            type,
            targetId,
            this.id,
          ),
          ownerReview: null,
          ownerSurface: "dashboard",
          ownerResult: null,
          ownerPhotoBusy: false,
          ownerNotice: "",
          ownerNoticeTone: "info",
          ownerIssues: [],
          scenarioReview: null,
        },
        false,
      );
      this.protectDesignPhotos();
    } catch {
      this.update(
        {
          ownerNotice: "That form is unavailable. Choose a current record.",
          ownerNoticeTone: "error",
          ownerIssues: [],
        },
        false,
      );
    }
  }
  closeOwnerOperation() {
    this.stopOwnerPrefill();
    this.photos.cancel();
    this.update(
      {
        ownerForm: null,
        ownerReview: null,
        ownerPhotoBusy: false,
        ownerIssues: [],
        ownerNotice: "",
        ownerNoticeTone: "info",
      },
      false,
    );
    this.protectDesignPhotos();
  }
  stopOwnerPrefill() {
    this.cancelPrefill?.();
    this.cancelPrefill = undefined;
    if (this.snapshot.ownerFilling) this.update({ ownerFilling: null }, false);
  }
  moveOwnerForm(surface: "dashboard" | "tailor") {
    if (!this.ownerAllowed() || !this.snapshot.ownerForm) return;
    this.stopOwnerPrefill();
    this.update({ ownerSurface: surface }, false);
    this.toggleTailor(surface === "tailor");
  }
  editOwnerField(
    field: OwnerField,
    value: string,
    origin: "human" | "suggestion" = "human",
    expectedFormId = this.snapshot.ownerForm?.id,
  ) {
    if (
      !this.ownerAllowed() ||
      !this.snapshot.ownerForm ||
      this.snapshot.ownerForm.id !== expectedFormId
    )
      return;
    try {
      const form = editOwnerField(
        this.snapshot.ownerForm,
        field,
        value,
        origin,
      );
      if (form !== this.snapshot.ownerForm)
        this.update(
          {
            ownerForm: form,
            ownerReview: null,
            ownerNotice: "",
            ownerNoticeTone: "info",
            ownerIssues: this.snapshot.ownerIssues.filter(
              (issue) => issue.field !== field,
            ),
          },
          false,
        );
    } catch {
      this.update(
        {
          ownerNotice: "Keep this field within the demo’s supported values.",
          ownerNoticeTone: "error",
          ownerIssues: this.snapshot.ownerForm
            ? [
                ownerFieldIssue(this.snapshot.ownerForm, field, "range")!,
              ].filter(Boolean)
            : [],
        },
        false,
      );
    }
  }
  addOwnerVariant() {
    if (
      !this.ownerAllowed() ||
      !this.snapshot.ownerForm ||
      this.snapshot.ownerForm.variants.length >= 24
    )
      return;
    const form = this.snapshot.ownerForm;
    const sizing = ProductInputSchema.shape.sizingSystemId.safeParse(
      form.fields.sizingSystemId,
    );
    const next = suggestSizeOption(
      form.variants,
      undefined,
      sizing.success ? sizing.data : "pending-demo",
      this.id(),
    );
    if (!next) return;
    this.editOwnerRows("variants", [...form.variants, next]);
    return this.snapshot.ownerForm?.variants.some((row) => row.id === next.id)
      ? next.id
      : undefined;
  }
  removeOwnerVariant(id: string, expectedFormId = this.snapshot.ownerForm?.id) {
    const form = this.snapshot.ownerForm;
    if (
      !this.ownerAllowed() ||
      !form ||
      form.id !== expectedFormId ||
      !canRemoveSizeOption(form.variants, id)
    )
      return false;
    this.editOwnerRows(
      "variants",
      form.variants.filter((row) => row.id !== id),
      "human",
      form.id,
    );
    return (
      this.snapshot.ownerForm?.id === form.id &&
      !this.snapshot.ownerForm.variants.some((row) => row.id === id)
    );
  }
  editOwnerRows<
    K extends "variants" | "photoIds" | "lines" | "unitsSelection" | "refunds",
  >(
    key: K,
    value: OwnerForm[K],
    origin: "human" | "suggestion" = "human",
    expectedFormId = this.snapshot.ownerForm?.id,
  ) {
    if (!this.ownerAllowed() || !this.snapshot.ownerForm) return;
    if (this.snapshot.ownerForm.id !== expectedFormId) return;
    const before = this.snapshot.ownerForm,
      dirtyKey: OwnerForm["dirty"][number] =
        key === "photoIds"
          ? "photos"
          : key === "variants"
            ? "variants"
            : key === "lines"
              ? "lines"
              : key === "unitsSelection"
                ? "unitsSelection"
                : "refunds";
    if (origin === "suggestion" && before.dirty.includes(dirtyKey)) return;
    const parsed = OwnerFormSchema.safeParse({
      ...before,
      [key]: value,
      dirty:
        origin === "human"
          ? [...new Set([...before.dirty, dirtyKey])]
          : before.dirty,
    });
    if (!parsed.success) {
      this.update(
        {
          ownerNotice: "That selection exceeds the supported form limits.",
          ownerNoticeTone: "error",
        },
        false,
      );
      return;
    }
    if (
      key === "photoIds" &&
      parsed.data.photoIds.some((id) => !this.photos.availableIds().has(id))
    ) {
      this.update(
        {
          ownerNotice: "Choose a validated available photo.",
          ownerNoticeTone: "error",
        },
        false,
      );
      return;
    }
    this.update(
      {
        ownerForm: parsed.data,
        ownerReview: null,
        ownerNotice: "",
        ownerNoticeTone: "info",
        ownerIssues: remainingOwnerIssues(
          before,
          parsed.data,
          key,
          this.snapshot.ownerIssues,
        ),
      },
      false,
    );
    this.protectDesignPhotos();
  }
  async uploadOwnerPhoto(file: NamedPhoto) {
    this.stopOwnerPrefill();
    if (
      !this.ownerAllowed() ||
      !this.snapshot.ownerForm ||
      this.snapshot.ownerPhotoBusy
    )
      return;
    const form = this.snapshot.ownerForm,
      generation = this.generation,
      photos = this.photos,
      witness = JSON.stringify(form.photoIds);
    this.update({ ownerPhotoBusy: true }, false);
    try {
      const ids = await photos.add([file], undefined, false),
        id = ids[0];
      if (
        !this.active ||
        generation !== this.generation ||
        photos !== this.photos ||
        this.snapshot.ownerForm?.id !== form.id ||
        JSON.stringify(this.snapshot.ownerForm.photoIds) !== witness ||
        !this.ownerAllowed()
      )
        return;
      if (!id) {
        this.update(
          {
            ownerNotice:
              photos.getSnapshot().issues[0]?.message ??
              photos.getSnapshot().notice ??
              "Choose a valid clothing photo.",
            ownerNoticeTone: "error",
          },
          false,
        );
        return;
      }
      const state = this.snapshot.state,
        descriptors = photos.descriptors(),
        available = new Set(photos.availableIds());
      const next = applyCommand(
        state.graph,
        this.makeCommand(state.graph, "registerPhotos", {
          photos: descriptors.filter((p) => available.has(p.id)),
        }),
        {
          now: new Date(this.clock()).toISOString(),
          availablePhotoIds: available,
        },
      );
      if (!next.ok) {
        this.update(
          { ownerNotice: next.message, ownerNoticeTone: "error" },
          false,
        );
        return;
      }
      const retained = new Map(state.photos.map((p) => [p.id, p]));
      for (const p of descriptors) retained.set(p.id, p);
      this.update({
        state: freeze({
          ...state,
          graph: next.graph,
          photos: [...retained.values()],
        }),
        ownerReview: null,
        ownerNotice:
          "Photo checked and available. Review the garment before creating it.",
        ownerNoticeTone: "success",
      });
      this.editOwnerRows("photoIds", [
        ...new Set([...this.snapshot.ownerForm.photoIds, id]),
      ]);
    } catch {
      if (this.active && generation === this.generation)
        this.update(
          {
            ownerNotice:
              "That photo could not be added. Keep or choose another available photo.",
            ownerNoticeTone: "error",
          },
          false,
        );
    } finally {
      if (
        this.active &&
        generation === this.generation &&
        this.snapshot.ownerForm?.id === form.id
      )
        this.update({ ownerPhotoBusy: false }, false);
    }
  }
  reviewOwnerOperation() {
    if (
      !this.ownerAllowed() ||
      !this.snapshot.ownerForm ||
      this.snapshot.ownerPhotoBusy
    )
      return;
    this.stopOwnerPrefill();
    try {
      const state = this.snapshot.state,
        form = this.snapshot.ownerForm,
        intent = ownerIntent(form, state.graph);
      const command = this.makeCommand(
        state.graph,
        intent.type,
        intent.payload,
      );
      const result = previewCommand(state.graph, command, {
        now: new Date(this.clock()).toISOString(),
        availablePhotoIds: this.photos.availableIds(),
      });
      if (!result.ok) {
        this.update(
          {
            ownerReview: null,
            ownerNotice: result.message,
            ownerNoticeTone: "error",
            ownerIssues: [],
          },
          false,
        );
        return;
      }
      if (intent.type === "saveOrderDraft") {
        const rows = intent.payload.lines.map((line) => ({
          quantity: line.quantity,
          unitPrice: state.graph.products
            .flatMap((p) => p.variants)
            .find((v) => v.id === line.variantId)!.price,
        }));
        bagTotals(
          rows,
          intent.payload.discount,
          intent.payload.delivery,
          intent.payload.tax,
        );
      }
      this.update(
        {
          ownerReview: freeze({
            command,
            effect: result.effect,
            formId: form.id,
          }),
          ownerNotice:
            "Review the exact effects. Nothing has been applied yet.",
          ownerNoticeTone: "info",
          ownerIssues: [],
        },
        false,
      );
    } catch (error) {
      const issues = this.snapshot.ownerForm
        ? ownerInputIssues(this.snapshot.ownerForm, error)
        : [];
      this.update(
        {
          ownerReview: null,
          ownerIssues: issues,
          ownerNoticeTone: "error",
          ownerNotice: issues.length
            ? ""
            : "We couldn’t review this change. Your form is kept; try again.",
        },
        false,
      );
    }
  }
  confirmOwnerOperation(review: OwnerReview) {
    if (
      !this.ownerAllowed() ||
      this.snapshot.ownerReview !== review ||
      this.snapshot.ownerForm?.id !== review.formId
    )
      return;
    const type = this.snapshot.ownerForm.type;
    const result = this.applyCommerce(review.command);
    if (!result.ok) {
      this.update(
        {
          ownerReview: null,
          ownerNotice: result.message,
          ownerNoticeTone: "error",
          ownerIssues: [],
        },
        false,
      );
      return;
    }
    this.closeOwnerOperation();
    this.update(
      {
        ownerResult: {
          receiptId: result.receipt.id,
          type,
          effect: review.effect,
        },
        ownerNotice: SUCCESS_LABELS[type],
        ownerNoticeTone: "success",
      },
      false,
    );
    this.protectDesignPhotos();
    return result.receipt;
  }
  prepareScenario(preset: ScenarioPreset) {
    if (!this.ownerAllowed() || !ScenarioPresetSchema.safeParse(preset).success)
      return;
    try {
      const state = this.snapshot.state,
        now = new Date(this.clock()).toISOString();
      const generated = generateScenario(state.graph, preset, {
        scenarioId: this.id(),
        now,
        availablePhotoIds: this.photos.availableIds(),
      });
      this.update(
        {
          scenarioReview: freeze({
            ...generated,
            expectedRevision: state.graph.revision,
            sourceScenarioId: state.graph.scenarioId,
            expiresAt: Math.min(
              this.clock() + 120_000,
              Date.parse(state.graph.expiresAt),
            ),
            photoWitness: JSON.stringify(
              [...this.photos.availableIds()].sort(),
            ),
          }),
          ownerNotice: "",
          ownerNoticeTone: "info",
          ownerIssues: [],
        },
        false,
      );
    } catch {
      this.update(
        {
          scenarioReview: null,
          ownerNotice:
            "This story cannot be rebuilt from the current catalogue. Keep your existing records and review availability.",
          ownerNoticeTone: "error",
        },
        false,
      );
    }
  }
  cancelScenario() {
    this.update({ scenarioReview: null }, false);
  }
  confirmScenario(review: ScenarioReview) {
    if (!this.ownerAllowed() || this.snapshot.scenarioReview !== review) return;
    const state = this.snapshot.state;
    if (
      state.graph.revision !== review.expectedRevision ||
      state.graph.scenarioId !== review.sourceScenarioId ||
      this.clock() >= review.expiresAt ||
      review.photoWitness !==
        JSON.stringify([...this.photos.availableIds()].sort())
    ) {
      this.update(
        {
          scenarioReview: null,
          ownerNotice:
            "The catalogue, availability or records changed. Review this scenario again.",
          ownerNoticeTone: "error",
        },
        false,
      );
      return;
    }
    this.cancelOperation();
    this.photos.cancel();
    this.update({
      state: freeze({
        ...state,
        graph: review.graph,
        ownerPage: 0,
        scenario: review.info,
        dashboard: {
          ...state.dashboard,
          target: null,
          pinned: null,
          source: null,
        },
        shopping: structuredClone(INITIAL_SHOPPING),
        stripeCheckout: null,
        checkoutOrders: [],
        orderDisplays: [],
      }),
      scenarioReview: null,
      ownerForm: null,
      ownerReview: null,
      ownerPhotoBusy: false,
      checkoutReview: null,
      bagOpen: false,
      bagReceiptId: null,
      heroBusy: false,
      preparedLogo: null,
      ownerNotice: review.bagChanged
        ? "Business activity replaced. Bag selections were revalidated against the rebuilt stock/prices."
        : "Business activity replaced. Your catalogue, photos and accepted look are preserved.",
      ownerNoticeTone: "success",
      ownerIssues: [],
      ownerExpenseFilters: { ...INITIAL_EXPENSE_FILTERS },
    });
    this.protectDesignPhotos();
  }
  private shoppingAllowed() {
    return (
      this.valid() &&
      this.snapshot.state.stage === "storefront" &&
      this.snapshot.state.hasAcceptedLook &&
      !this.snapshot.state.designEditing
    );
  }
  private makeCommand<T extends CommerceCommand["type"]>(
    graph: CommerceGraph,
    type: T,
    payload: Extract<CommerceCommand, { type: T }>["payload"],
  ): Extract<CommerceCommand, { type: T }> {
    const at = new Date(this.clock()).toISOString();
    return CommandSchema.parse({
      id: this.id(),
      workspaceId: graph.workspaceId,
      scenarioId: graph.scenarioId,
      expectedRevision: graph.revision,
      at,
      expiresAt: new Date(
        Math.min(this.clock() + 120_000, Date.parse(graph.expiresAt)),
      ).toISOString(),
      origin: "guest_action",
      type,
      payload,
    }) as Extract<CommerceCommand, { type: T }>;
  }
  /** One owned command path. No caller can replace the graph or bypass command validation. */
  applyCommerce(command: CommerceCommand) {
    if (
      !this.valid() ||
      !["storefront", "dashboard"].includes(this.snapshot.state.stage) ||
      this.snapshot.state.designEditing
    )
      return {
        ok: false as const,
        message: "Return to your accepted store or owner workspace.",
      };
    if (
      command.type === "placeOrder" &&
      !(
        this.snapshot.state.stage === "dashboard" &&
        this.snapshot.ownerReview?.command === command
      )
    )
      return {
        ok: false as const,
        message: "Review the order before placing it.",
      };
    const result = applyCommand(this.snapshot.state.graph, command, {
      now: new Date(this.clock()).toISOString(),
      availablePhotoIds: this.photos.availableIds(),
    });
    if (result.ok) {
      this.update({
        checkoutReview: null,
        ownerReview: null,
        bagNotice: this.snapshot.state.graph.bag.some(
          (line) =>
            !result.graph.bag.some((next) => next.variantId === line.variantId),
        )
          ? "An unavailable garment was removed from the bag. Review the remaining selections; no substitute was chosen."
          : this.snapshot.bagNotice,
        state: freeze({
          ...this.snapshot.state,
          graph: result.graph,
          ownerPage: 0,
          orderDisplays:
            command.type === "placeOrder" &&
            !this.snapshot.state.orderDisplays.some(
              (item) => item.orderId === command.payload.orderId,
            )
              ? [
                  ...this.snapshot.state.orderDisplays,
                  { orderId: command.payload.orderId, scope: USD_SCOPE },
                ]
              : this.snapshot.state.orderDisplays,
          shopping: {
            ...this.snapshot.state.shopping,
            draftId: result.graph.orderDrafts.some(
              (draft) => draft.id === this.snapshot.state.shopping.draftId,
            )
              ? this.snapshot.state.shopping.draftId
              : null,
          },
        }),
      });
    } else this.update({ bagNotice: result.message }, false);
    return result;
  }
  private shopper(
    stage: "visit" | "engaged" | "bag" | "checkout",
    productId?: string,
  ) {
    if (!this.shoppingAllowed()) return false;
    let graph = this.snapshot.state.graph;
    const shopping = { ...this.snapshot.state.shopping };
    const apply = (command: CommerceCommand) => {
      const result = applyCommand(graph, command, {
        now: new Date(this.clock()).toISOString(),
        availablePhotoIds: this.photos.availableIds(),
      });
      if (!result.ok) {
        this.update({ bagNotice: result.message }, false);
        return false;
      }
      graph = result.graph;
      return true;
    };
    const previous = graph.traffic.find((item) => item.id === shopping.visitId);
    if (
      !previous ||
      this.clock() - Date.parse(shopping.lastActivityAt ?? previous.lastAt) >=
        SHOPPER_INACTIVITY_MS
    ) {
      const visitId = this.id();
      if (
        !apply(
          this.makeCommand(graph, "addTraffic", {
            sessions: [
              {
                id: visitId,
                actor: "shopper",
                origin: "guest_action",
                startedAt: new Date(this.clock()).toISOString(),
                lastAt: new Date(this.clock()).toISOString(),
                productIds: [],
              },
            ],
          }),
        )
      )
        return false;
      shopping.visitId = visitId;
    }
    const visit = graph.traffic.find((item) => item.id === shopping.visitId)!;
    const reached =
      stage === "visit" ||
      (stage === "engaged"
        ? !!visit.engagedAt
        : stage === "bag"
          ? !!visit.bagAt
          : !!visit.checkoutAt);
    // Refresh graph activity at most once per minute; exact inactivity uses the owned lastActivityAt.
    if (
      !reached ||
      (productId && !visit.productIds.includes(productId)) ||
      this.clock() - Date.parse(visit.lastAt) >= 60_000
    ) {
      if (
        !apply(
          this.makeCommand(graph, "touchTraffic", {
            sessionId: visit.id,
            stage,
            ...(productId ? { productId } : {}),
          }),
        )
      )
        return false;
    }
    shopping.lastActivityAt = new Date(this.clock()).toISOString();
    this.state({ graph, shopping });
    return true;
  }
  openBag() {
    if (!this.shoppingAllowed()) return;
    void this.checkCheckoutAvailability();
    const pending = this.snapshot.state.stripeCheckout;
    const tracked =
      (pending && this.currentCheckout(pending)) ||
      this.shopper(this.snapshot.state.graph.bag.length ? "bag" : "visit");
    this.update(
      {
        bagOpen: true,
        bagReceiptId: this.snapshot.state.graph.bag.length
          ? null
          : this.snapshot.state.shopping.lastOrderId,
        checkoutReview: null,
        checkoutNotice: "",
        bagNotice: tracked ? "" : this.snapshot.bagNotice,
      },
      false,
    );
  }
  setBagPromotion(promoApplied: boolean) {
    if (
      !this.shoppingAllowed() ||
      this.snapshot.state.shopping.promoApplied === promoApplied
    )
      return;
    this.state({ shopping: { ...this.snapshot.state.shopping, promoApplied } });
  }
  closeBag() {
    this.checkoutOperation?.abort();
    this.checkoutCapability?.abort();
    this.update({ bagOpen: false, checkoutReview: null }, false);
  }
  editBag() {
    this.checkoutOperation?.abort();
    this.update({ checkoutReview: null }, false);
  }
  addToBag(productId: string, variantId: string, quantity: number) {
    if (!this.shoppingAllowed()) return;
    const graph = this.snapshot.state.graph;
    if (
      !graph.products
        .find((item) => item.id === productId)
        ?.variants.some((item) => item.id === variantId)
    )
      return;
    const combined =
      (graph.bag.find((line) => line.variantId === variantId)?.quantity ?? 0) +
      quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || combined > 5) {
      this.update(
        {
          bagOpen: true,
          bagReceiptId: null,
          bagNotice: "Keep each option to five units or fewer.",
        },
        false,
      );
      return;
    }
    if (!this.shopper("bag", productId)) {
      this.update({ bagOpen: true, bagReceiptId: null }, false);
      return;
    }
    const result = this.applyCommerce(
      this.makeCommand(this.snapshot.state.graph, "setBagLine", {
        variantId,
        quantity: combined,
      }),
    );
    if (!result.ok) this.update({ bagOpen: true, bagReceiptId: null }, false);
    if (result.ok)
      this.update(
        {
          bagOpen: true,
          bagReceiptId: null,
          bagNotice: "",
        },
        false,
      );
  }
  setBagQuantity(variantId: string, quantity: number) {
    if (
      !this.shoppingAllowed() ||
      !this.snapshot.state.graph.bag.some(
        (line) => line.variantId === variantId,
      )
    )
      return;
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 5) return;
    const result = this.applyCommerce(
      this.makeCommand(this.snapshot.state.graph, "setBagLine", {
        variantId,
        quantity,
      }),
    );
    if (result.ok)
      this.update(
        {
          bagNotice: quantity
            ? "Bag updated."
            : "Garment removed from your bag.",
        },
        false,
      );
  }
  private checkoutPort() {
    return this.options.checkoutRequest ?? checkoutRequester();
  }
  private async checkCheckoutAvailability() {
    this.checkoutCapability?.abort();
    const owner = new AbortController();
    const generation = this.generation;
    let timedOut = false;
    this.checkoutCapability = owner;
    const timer = setTimeout(() => {
      timedOut = true;
      owner.abort();
    }, 5000);
    try {
      const available = await this.checkoutPort().available(owner.signal);
      if (
        this.active &&
        generation === this.generation &&
        this.checkoutCapability === owner &&
        !owner.signal.aborted
      )
        this.update({ checkoutAvailable: available }, false);
    } catch {
      if (
        this.active &&
        generation === this.generation &&
        this.checkoutCapability === owner &&
        (!owner.signal.aborted || timedOut)
      )
        this.update(
          {
            checkoutAvailable: null,
            checkoutNotice: "Checkout couldn’t load. Please try again.",
          },
          false,
        );
    } finally {
      clearTimeout(timer);
      if (this.checkoutCapability === owner)
        this.checkoutCapability = undefined;
    }
  }
  private currentCheckout(pending: PendingCheckout) {
    return (
      this.active &&
      this.snapshot.state.stripeCheckout?.attemptId === pending.attemptId &&
      checkoutCurrent(
        pending,
        this.snapshot.state,
        this.photos.availableIds(),
        this.clock(),
      )
    );
  }
  async checkout(discount = 0) {
    if (
      !this.shoppingAllowed() ||
      this.snapshot.checkoutBusy ||
      !this.snapshot.checkoutReview ||
      !this.snapshot.bagOpen
    )
      return;
    const generation = this.generation;
    if (this.snapshot.checkoutAvailable === null) {
      this.update({ checkoutBusy: true, checkoutNotice: "" }, false);
      await this.checkCheckoutAvailability();
      if (!this.active || generation !== this.generation) return;
      this.update({ checkoutBusy: false }, false);
      if (
        !this.snapshot.bagOpen ||
        !this.shoppingAllowed() ||
        this.snapshot.checkoutAvailable === null
      )
        return;
    }
    const pending = this.snapshot.state.stripeCheckout;
    if (
      pending &&
      this.currentCheckout(pending) &&
      this.snapshot.checkoutOutcome !== "open"
    )
      await this.resumeStripeCheckout(pending.attemptId, false);
    else if (this.snapshot.checkoutAvailable)
      await this.startStripeCheckout(discount);
    else if (!pending && this.snapshot.checkoutReview)
      this.placeReviewed(this.snapshot.checkoutReview);
  }
  private settleStripeOrder(pending: PendingCheckout) {
    if (!this.currentCheckout(pending)) throw new ApiRequestError("STALE");
    const state = this.snapshot.state;
    const availablePhotoIds = this.photos.availableIds();
    const entries = bagEntries(state.graph, availablePhotoIds);
    const paidQuote = checkoutQuote(
      state.graph,
      availablePhotoIds,
      pending.scope,
      pending.promoApplied,
    );
    if (
      paidQuote.total !== pending.total ||
      paidQuote.currency !== pending.scope.currency
    )
      throw new ApiRequestError("STALE");
    const discount = bagPromoDiscount(
      entries,
      pending.promoApplied ? BAG_PROMO_CODE : "",
    );
    const totals = bagTotals(entries, discount);
    let graph = state.graph;
    const shopping = { ...state.shopping };
    const apply = (command: CommerceCommand) => {
      const result = applyCommand(graph, command, {
        now: new Date(this.clock()).toISOString(),
        availablePhotoIds,
      });
      if (!result.ok) throw new ApiRequestError("STALE");
      graph = result.graph;
    };
    const previousVisit = graph.traffic.find(
      (visit) => visit.id === shopping.visitId,
    );
    if (
      !previousVisit ||
      this.clock() -
        Date.parse(shopping.lastActivityAt ?? previousVisit.lastAt) >=
        SHOPPER_INACTIVITY_MS
    ) {
      shopping.visitId = this.id();
      const at = new Date(this.clock()).toISOString();
      apply(
        this.makeCommand(graph, "addTraffic", {
          sessions: [
            {
              id: shopping.visitId,
              actor: "shopper",
              origin: "guest_action",
              startedAt: at,
              lastAt: at,
              productIds: [],
            },
          ],
        }),
      );
    }
    apply(
      this.makeCommand(graph, "touchTraffic", {
        sessionId: shopping.visitId!,
        stage: "checkout",
        productId: entries[0]!.productId!,
      }),
    );
    shopping.lastActivityAt = new Date(this.clock()).toISOString();
    if (!shopping.buyerId) {
      shopping.buyerId = this.id();
      apply(
        this.makeCommand(graph, "addBuyers", {
          buyers: [
            {
              id: shopping.buyerId,
              label: "Demo shopper",
              origin: "guest_action",
              fictional: true,
            },
          ],
        }),
      );
    }
    const draftId = shopping.draftId ?? this.id();
    const orderId = pending.orderId ?? this.id();
    apply(
      this.makeCommand(graph, "saveOrderDraft", {
        id: draftId,
        actor: "shopper",
        buyerId: shopping.buyerId,
        ...(shopping.visitId ? { trafficId: shopping.visitId } : {}),
        lines: entries.map((row) => ({
          variantId: row.variantId,
          quantity: row.quantity,
        })),
        discount,
        delivery: totals.delivery,
        tax: totals.tax,
      }),
    );
    apply(this.makeCommand(graph, "placeOrder", { draftId, orderId }));
    const order = graph.orders.find((item) => item.id === orderId)!;
    if (displayedOrder(order, pending.scope).total !== pending.total)
      throw new ApiRequestError("STALE");
    this.update({
      state: freeze({
        ...state,
        graph,
        shopping: {
          ...shopping,
          draftId: null,
          lastOrderId: orderId,
          promoApplied: false,
        },
        stripeCheckout: null,
        checkoutOrders: [
          ...state.checkoutOrders,
          { attemptId: pending.attemptId, orderId },
        ],
        orderDisplays: [
          ...state.orderDisplays,
          { orderId, scope: pending.scope },
        ],
      }),
      checkoutReview: null,
      bagOpen: true,
      bagReceiptId: orderId,
      bagNotice: "",
      checkoutNotice: "",
      checkoutOutcome: "complete",
    });
    return orderId;
  }
  async startStripeCheckout(discount = 0) {
    if (!this.shoppingAllowed() || this.snapshot.checkoutBusy) return;
    const owner = new AbortController();
    let handedOff = false;
    const timer = setTimeout(
      () => owner.abort(),
      CHECKOUT_LIMITS.deadlineMs + 10_000,
    );
    this.checkoutOperation = owner;
    const abortNavigation = () => {
      clearTimeout(timer);
      if (handedOff && this.checkoutOperation === owner) {
        this.checkoutOperation = undefined;
        if (this.active) this.update({ checkoutBusy: false }, false);
      }
    };
    owner.signal.addEventListener("abort", abortNavigation, { once: true });
    let result: CheckoutResult | undefined;
    let pending: PendingCheckout | undefined;
    let phase: "save" | "photos" | "gateway" | "navigate" = "save";
    try {
      const state = this.snapshot.state;
      const photos = this.photos.availableIds();
      const scope = selectedScope(state.currency);
      if (
        Date.parse(state.graph.expiresAt) - this.clock() <
        CHECKOUT_LIMITS.sessionMs + 5000
      )
        throw new ApiRequestError("STALE");
      const entries = bagEntries(state.graph, photos);
      const promoApplied = discount > 0;
      const quote = checkoutQuote(state.graph, photos, scope, promoApplied);
      if (
        discount !==
        (promoApplied ? bagPromoDiscount(entries, BAG_PROMO_CODE) : 0)
      )
        throw new ApiRequestError("STALE");
      const brand = {
        name: state.acceptedDesign.name,
        theme: state.acceptedDesign.theme,
      };
      const previous = state.stripeCheckout;
      pending =
        previous &&
        previous.promoApplied === promoApplied &&
        this.currentCheckout(previous)
          ? previous
          : {
              attemptId: this.id(),
              orderId: this.id(),
              workspaceId: state.graph.workspaceId,
              scenarioId: state.graph.scenarioId,
              revision: state.graph.revision,
              witness: bagWitness(state.graph, photos),
              scope,
              total: quote.total,
              expiresAt: new Date(
                this.clock() + CHECKOUT_LIMITS.sessionMs,
              ).toISOString(),
              promoApplied,
              brand,
            };
      this.update({
        state: freeze({ ...state, stripeCheckout: pending }),
        checkoutBusy: true,
        checkoutNotice: "",
        checkoutOutcome: null,
      });
      // Full-page checkout is safe only after a recoverable local attempt has been saved.
      const stored = this.options.storage?.getItem(SESSION_KEY);
      if (
        !stored ||
        JSON.parse(stored).stripeCheckout?.attemptId !== pending.attemptId
      )
        throw new ApiRequestError("UNAVAILABLE");
      phase = "photos";
      const selected = [...new Set(quote.lines.map((line) => line.photoId))];
      const submitted: CheckoutStart["photos"] = [];
      for (const id of selected) {
        const photo = this.photos.get(id);
        if (!photo || !photos.has(id)) throw new ApiRequestError("STALE");
        submitted.push({
          image: photo.photo.derivative,
          base64: await checkoutBase64(photo.derivative, owner.signal),
        });
      }
      if (!this.currentCheckout(pending)) throw new ApiRequestError("STALE");
      phase = "gateway";
      result = await this.checkoutPort().start(
        {
          schemaVersion: 1,
          attemptId: pending.attemptId,
          graph: state.graph,
          availablePhotoIds: [...photos],
          scope,
          promoApplied,
          expectedTotal: quote.total,
          brand,
          photos: submitted,
        },
        owner.signal,
      );
      if (
        owner.signal.aborted ||
        !this.currentCheckout(pending) ||
        result.attemptId !== pending.attemptId ||
        result.total !== pending.total ||
        result.currency !== pending.scope.currency ||
        result.status !== "open" ||
        !result.url
      )
        throw new ApiRequestError("STALE");
      this.update({
        state: freeze({
          ...this.snapshot.state,
          stripeCheckout: { ...pending, expiresAt: result.expiresAt },
        }),
        checkoutNotice: "",
      });
      phase = "navigate";
      handedOff = true;
      (this.options.checkoutNavigate ?? ((url) => window.location.assign(url)))(
        result.url,
      );
    } catch (error) {
      handedOff = false;
      if (result?.status === "open")
        await this.checkoutPort()
          .status(result.attemptId, true, AbortSignal.timeout(25_000))
          .catch(() => undefined);
      if (this.active && this.checkoutOperation === owner)
        this.update({
          state: freeze({ ...this.snapshot.state, stripeCheckout: null }),
          checkoutNotice:
            error instanceof ApiRequestError && error.code === "STALE"
              ? Date.parse(this.snapshot.state.graph.expiresAt) - this.clock() <
                CHECKOUT_LIMITS.sessionMs + 5000
                ? "This demo is too close to ending to start Stripe checkout. Start a fresh demo and try again."
                : "Your checkout changed. Review your bag before trying Stripe again."
              : phase === "save"
                ? "Allow browser storage to keep your order when you return."
                : phase === "photos"
                  ? "A selected photo could not be prepared. Reopen its upload before trying checkout again."
                  : error instanceof ApiRequestError &&
                      error.code === "FORBIDDEN"
                    ? "This demo has reached its checkout limit. Your bag is saved."
                    : error instanceof ApiRequestError &&
                        error.code === "INVALID_INPUT"
                      ? "These checkout details could not be accepted. Review your selected garments and photos."
                      : "Checkout couldn’t open. Please try again.",
        });
    } finally {
      if (!handedOff) {
        clearTimeout(timer);
        owner.signal.removeEventListener("abort", abortNavigation);
      }
      if (!handedOff && this.checkoutOperation === owner) {
        this.checkoutOperation = undefined;
        if (this.active) this.update({ checkoutBusy: false }, false);
      }
    }
  }
  async resumeStripeCheckout(attemptId: string, cancel: boolean) {
    if (!this.shoppingAllowed() || this.snapshot.checkoutBusy) return;
    const completed = this.snapshot.state.checkoutOrders.find(
      (item) => item.attemptId === attemptId,
    );
    if (completed) {
      this.update(
        {
          bagOpen: true,
          bagReceiptId: completed.orderId,
          checkoutReview: null,
          checkoutOutcome: "complete",
          checkoutNotice: "",
          bagNotice: "",
        },
        false,
      );
      return completed.orderId;
    }
    void this.checkCheckoutAvailability();
    const pending = this.snapshot.state.stripeCheckout;
    if (
      !CheckoutControlSchema.safeParse({ schemaVersion: 1, attemptId })
        .success ||
      !pending ||
      pending.attemptId !== attemptId ||
      !this.currentCheckout(pending)
    ) {
      this.update(
        {
          checkoutNotice: "",
          bagOpen: true,
          checkoutOutcome: null,
        },
        false,
      );
      return;
    }
    const owner = new AbortController();
    const timer = setTimeout(() => owner.abort(), 30_000);
    this.checkoutOperation = owner;
    this.update(
      {
        bagOpen: true,
        bagReceiptId: null,
        checkoutReview: null,
        checkoutBusy: true,
        checkoutNotice: "",
        checkoutOutcome: null,
      },
      false,
    );
    try {
      const result = await this.checkoutPort().status(
        attemptId,
        cancel,
        owner.signal,
      );
      if (
        owner.signal.aborted ||
        !this.currentCheckout(pending) ||
        result.attemptId !== pending.attemptId ||
        result.currency !== pending.scope.currency ||
        result.total !== pending.total
      )
        throw new ApiRequestError("STALE");
      if (result.status === "complete") return this.settleStripeOrder(pending);
      const terminal = result.status !== "open";
      this.update(
        {
          ...(terminal
            ? {
                state: freeze({ ...this.snapshot.state, stripeCheckout: null }),
              }
            : {}),
          checkoutOutcome: result.status,
          checkoutNotice:
            result.status === "cancelled"
              ? ""
              : result.status === "expired"
                ? "That checkout expired. Your bag is saved."
                : "",
        },
        terminal,
      );
    } catch {
      if (this.active && this.checkoutOperation === owner)
        this.update(
          {
            checkoutNotice: "Checkout couldn’t finish. Please try again.",
            checkoutOutcome: null,
          },
          false,
        );
    } finally {
      clearTimeout(timer);
      if (this.checkoutOperation === owner) {
        this.checkoutOperation = undefined;
        if (this.active) this.update({ checkoutBusy: false }, false);
      }
    }
  }
  reviewBag(discount = 0) {
    if (!this.shoppingAllowed()) return;
    if (this.snapshot.checkoutAvailable === null && !this.checkoutCapability)
      void this.checkCheckoutAvailability();
    const entries = bagEntries(
      this.snapshot.state.graph,
      this.photos.availableIds(),
    );
    if (!entries.length || entries.some((row) => row.unavailable)) {
      this.update(
        {
          checkoutReview: null,
          bagNotice:
            "Review unavailable garments before ordering. No stock has been deducted.",
        },
        false,
      );
      return;
    }
    let totals;
    try {
      totals = bagTotals(entries, discount);
    } catch {
      this.update(
        {
          checkoutReview: null,
          bagNotice: "This demo discount or amount needs review.",
        },
        false,
      );
      return;
    }
    const pending = this.snapshot.state.stripeCheckout;
    if (
      pending &&
      this.currentCheckout(pending) &&
      pending.promoApplied === discount > 0
    ) {
      // A retry must preserve the graph revision bound to the hosted payment.
      this.update(
        {
          checkoutReview: freeze({
            command: this.makeCommand(this.snapshot.state.graph, "placeOrder", {
              draftId: this.snapshot.state.shopping.draftId ?? this.id(),
              orderId: pending.orderId ?? this.id(),
            }),
            scope: pending.scope,
            witness: pending.witness,
            discount,
          }),
          bagNotice: "",
        },
        false,
      );
      return;
    }
    if (pending) this.state({ stripeCheckout: null });
    if (!this.shopper("checkout", entries[0]!.productId ?? undefined)) return;
    let graph = this.snapshot.state.graph;
    const shopping = { ...this.snapshot.state.shopping };
    const apply = (command: CommerceCommand) => {
      const result = applyCommand(graph, command, {
        now: new Date(this.clock()).toISOString(),
        availablePhotoIds: this.photos.availableIds(),
      });
      if (!result.ok) {
        this.update({ checkoutReview: null, bagNotice: result.message }, false);
        return false;
      }
      graph = result.graph;
      return true;
    };
    if (!shopping.buyerId) {
      const buyerId = this.id();
      if (
        !apply(
          this.makeCommand(graph, "addBuyers", {
            buyers: [
              {
                id: buyerId,
                label: "Demo shopper",
                origin: "guest_action",
                fictional: true,
              },
            ],
          }),
        )
      )
        return;
      shopping.buyerId = buyerId;
    }
    const draftId = shopping.draftId ?? this.id();
    if (
      !apply(
        this.makeCommand(graph, "saveOrderDraft", {
          id: draftId,
          actor: "shopper",
          buyerId: shopping.buyerId!,
          trafficId: shopping.visitId!,
          lines: entries.map((row) => ({
            variantId: row.variantId,
            quantity: row.quantity,
          })),
          discount: totals.discount,
          delivery: totals.delivery,
          tax: totals.tax,
        }),
      )
    )
      return;
    shopping.draftId = draftId;
    const review: CheckoutReview = {
      command: this.makeCommand(graph, "placeOrder", {
        draftId,
        orderId: this.id(),
      }),
      scope: selectedScope(this.snapshot.state.currency),
      witness: bagWitness(graph, this.photos.availableIds()),
      discount,
    };
    this.update({
      state: freeze({ ...this.snapshot.state, graph, shopping }),
      checkoutReview: freeze(review),
      bagNotice: "Check your items and total.",
    });
  }
  placeReviewed(review: CheckoutReview) {
    if (this.snapshot.checkoutBusy) return;
    if (!this.shoppingAllowed()) return;
    const state = this.snapshot.state;
    // A previously successful click returns the same local confirmation without replaying any effect.
    const recorded = state.orderDisplays.find(
      (item) => item.orderId === review.command.payload.orderId,
    );
    if (
      recorded &&
      state.graph.receipts.some((item) => item.id === review.command.id) &&
      state.graph.orders.some((item) => item.id === recorded.orderId)
    )
      return recorded.orderId;
    if (
      this.snapshot.checkoutReview !== review ||
      review.command.expectedRevision !== state.graph.revision ||
      review.witness !== bagWitness(state.graph, this.photos.availableIds()) ||
      JSON.stringify(review.scope) !==
        JSON.stringify(selectedScope(state.currency)) ||
      this.clock() >= Date.parse(review.command.expiresAt)
    ) {
      this.update(
        {
          checkoutReview: null,
          bagNotice:
            "Your bag, stock, prices or currency changed. Review the current order again; no purchase was placed.",
        },
        false,
      );
      return;
    }
    const result = applyCommand(state.graph, review.command, {
      now: new Date(this.clock()).toISOString(),
      availablePhotoIds: this.photos.availableIds(),
    });
    if (!result.ok) {
      this.update({ checkoutReview: null, bagNotice: result.message }, false);
      return;
    }
    this.update({
      state: freeze({
        ...state,
        graph: result.graph,
        shopping: {
          ...state.shopping,
          draftId: null,
          lastOrderId: review.command.payload.orderId,
          promoApplied: false,
        },
        orderDisplays: [
          ...state.orderDisplays,
          { orderId: review.command.payload.orderId, scope: review.scope },
        ],
      }),
      checkoutReview: null,
      bagReceiptId: review.command.payload.orderId,
      bagNotice: "Demo order placed. Your dashboard is up to date.",
    });
    return review.command.payload.orderId;
  }
  rememberOrderDisplay(orderId: string, scope: CurrencyScope) {
    if (!this.valid()) return;
    const state = this.snapshot.state;
    if (
      !state.graph.orders.some((order) => order.id === orderId) ||
      state.orderDisplays.some((item) => item.orderId === orderId)
    )
      return;
    const parsed = CurrencyScopeSchema.safeParse(scope);
    if (
      !parsed.success ||
      JSON.stringify(parsed.data) !==
        JSON.stringify(selectedScope(state.currency))
    )
      return;
    this.state({
      orderDisplays: [...state.orderDisplays, { orderId, scope: parsed.data }],
    });
  }
  private refreshCurrencyValidity() {
    const state = this.snapshot.state;
    if (this.active && state.currency.acceptedSnapshot) {
      try {
        validateSnapshot(
          state.currency.acceptedSnapshot,
          this.clock(),
          this.options.fixtureAllowed,
        );
      } catch {
        this.cancelCurrencyRequest();
        this.applyCurrency("USD", null);
        this.update(
          {
            currencyNotice:
              state.currency.selected === "EUR"
                ? "Euro pricing is unavailable right now; prices are shown in USD. Price bounds were cleared."
                : "Euro pricing is unavailable right now; prices are shown in USD.",
          },
          false,
        );
      }
    }
  }
  checkExpiry() {
    this.refreshCurrencyValidity();
    if (
      this.active &&
      this.clock() >= Date.parse(this.snapshot.state.graph.expiresAt)
    )
      void this.reset("This temporary demo expired. Start a fresh collection.");
  }
  canAttemptAi() {
    return !this.aiAttention;
  }
  private recordAiFailure(error: unknown) {
    if (!(error instanceof ApiRequestError)) return undefined;
    if (error.code !== "OPERATOR_REQUIRED") return error.message;
    this.aiAttention = true;
    const notice = `${error.message} Reload after AI is restored. Local controls remain ready.`;
    this.update({ assistantNotice: notice }, false);
    return notice;
  }
  private valid() {
    this.refreshCurrencyValidity();
    if (
      !this.active ||
      this.resetting ||
      this.clock() >= Date.parse(this.snapshot.state.graph.expiresAt)
    ) {
      this.checkExpiry();
      return false;
    }
    return true;
  }
  private cancelOperation() {
    this.checkoutOperation?.abort();
    this.checkoutCapability?.abort();
    this.checkoutOperation = undefined;
    this.checkoutCapability = undefined;
    this.snapshot = { ...this.snapshot, checkoutBusy: false };
    this.cancelLogos(false);
    this.stopOwnerPrefill();
    this.assistantOperation?.abort();
    this.assistantOperation = undefined;
    this.snapshot = { ...this.snapshot, assistantBusy: false };
    this.cancelCurrencyRequest();
    this.generation++;
    this.operation?.abort();
    this.operation = undefined;
  }
  async sample() {
    if (
      !this.valid() ||
      this.snapshot.sampleBusy ||
      this.photos.getSnapshot().busy ||
      this.snapshot.state.stage === "process"
    )
      return;
    this.cancelOperation();
    const operation = new AbortController(),
      generation = this.generation;
    this.operation = operation;
    this.update({ sampleBusy: true });
    try {
      const files = await loadSample(operation.signal);
      if (this.active && generation === this.generation) {
        const available = this.photos.availableIds(),
          selectedSources = new Set(
            this.photos
              .getSnapshot()
              .items.filter((item) => available.has(item.photo.id))
              .map((item) => item.photo.source.hash),
          );
        await this.photos.add(
          files.filter(
            (_file, index) =>
              !selectedSources.has(SAMPLE.assets[index]!.image.hash),
          ),
          undefined,
          true,
          "reuse",
        );
      }
    } catch {
      if (this.active && generation === this.generation)
        this.update({
          notice:
            "The sample could not load. Your accepted photos are kept; choose your own or try again.",
        });
    } finally {
      if (this.operation === operation) {
        this.operation = undefined;
        this.update({ sampleBusy: false });
      }
    }
  }
  cancel() {
    this.cancelOperation();
    this.photos.cancel();
    this.update({ sampleBusy: false });
    if (this.snapshot.state.stage === "process")
      this.state(
        { stage: "choose" },
        "Processing cancelled. Accepted photos are kept; an interrupted provider outcome may be unknown.",
      );
  }
  async draftCatalogue() {
    if (
      !this.valid() ||
      !this.canAttemptAi() ||
      this.snapshot.state.stage !== "choose" ||
      this.photos.getSnapshot().busy ||
      this.snapshot.sampleBusy
    )
      return;
    const processor = this.options.processor;
    if (
      !processor ||
      (processor.mode === "development-fixture" && !this.options.fixtureAllowed)
    ) {
      this.update({
        notice:
          "Live catalogue drafting is unavailable right now. Your photos are kept. Try again when it is available or change the selection.",
      });
      return;
    }
    if (!this.snapshot.state.selectedIds.length) {
      this.update({
        notice: "Choose at least one validated clothing photo first.",
      });
      return;
    }
    this.cancelOperation();
    const operation = new AbortController(),
      generation = this.generation,
      workspaceId = this.snapshot.state.graph.workspaceId,
      inputRevision = this.snapshot.state.inputRevision;
    this.operation = operation;
    const current = () =>
      this.active &&
      generation === this.generation &&
      this.snapshot.state.graph.workspaceId === workspaceId &&
      inputRevision === this.snapshot.state.inputRevision &&
      this.clock() < Date.parse(this.snapshot.state.graph.expiresAt);
    this.state({ stage: "process" }, "");
    this.update({ processStep: "Checking photos" });
    try {
      this.photos.requireSelection(this.snapshot.state.selectedIds);
      const photos = this.snapshot.state.selectedIds.map(
        (id) => this.photos.get(id)!.photo,
      );
      const operationId = this.id();
      if (processor.mode === "development-fixture")
        this.update({ processStep: "Drafting products" });
      const response = await processor.interpret({
        photos,
        workspaceId,
        createdAt: this.snapshot.state.graph.createdAt,
        expiresAt: this.snapshot.state.graph.expiresAt,
        derivatives: new Map(
          photos.map((photo) => [
            photo.id,
            this.photos.get(photo.id)!.derivative,
          ]),
        ),
        inputRevision,
        operationId,
        signal: operation.signal,
        step: (step) => {
          if (current()) this.update({ processStep: step }, false);
        },
      });
      if (!current()) return;
      this.update({ processStep: "Validating catalogue" });
      const draft = parseDraft(response);
      if (
        draft.operationId !== operationId ||
        draft.inputRevision !== inputRevision ||
        draft.mode !== processor.mode ||
        draft.photos.length !== photos.length ||
        draft.photos.some(
          (photo, index) =>
            JSON.stringify(photo) !== JSON.stringify(photos[index]),
        )
      )
        throw new Error("Stale input response");
      for (const item of draft.items.filter((item) => item.included))
        this.photos.require(item.product.imageIds);
      this.update({ processStep: "Preparing your preview" });
      const linked = applyPhotoLinks(
        automaticLinkPolicy(draft, this.snapshot.state.autoLinkPhotos, this.id),
        this.snapshot.state.photoLinks,
      );
      this.state(
        {
          draft: linked,
          photoLinks: this.syncDraftLinks(linked),
          photoLinksInitialized: true,
          stage: "catalogue",
        },
        "",
      );
    } catch (error) {
      if (current()) {
        const message = this.recordAiFailure(error);
        this.state(
          { stage: "choose" },
          message
            ? error instanceof ApiRequestError &&
              error.code === "OPERATOR_REQUIRED"
              ? message
              : `${message} A new attempt requires your instruction.`
            : "The catalogue could not be completed. Your photos are kept; a new attempt requires your instruction.",
        );
      }
    } finally {
      if (this.operation === operation) this.operation = undefined;
    }
  }
  edit(productId: string, product: ProductInput) {
    return this.review((draft) => reviseDraft(draft, productId, product));
  }
  include(productId: string, included: boolean) {
    this.review((draft) => includeDraft(draft, productId, included));
  }
  merge(ids: readonly string[]) {
    this.review((draft) => mergeDraft(draft, ids), true);
  }
  linkProducts(ids: readonly string[]) {
    const draft = this.snapshot.state.draft;
    if (
      !draft ||
      ids.some(
        (id) =>
          !draft.items.some(
            (item) =>
              item.product.id === id && item.included && item.confirmedClothing,
          ),
      )
    )
      return false;
    return this.review((current) => mergeDraft(current, ids), true);
  }
  private syncDraftLinks(
    draft: CatalogueDraft,
    autoLink = this.snapshot.state.autoLinkPhotos,
  ) {
    const counts = new Map<string, number>();
    for (const item of draft.items)
      for (const id of item.product.imageIds)
        counts.set(id, (counts.get(id) ?? 0) + 1);
    const links = draft.items.flatMap((item) => {
      const ids = item.product.imageIds;
      if (ids.length < 2 || ids.some((id) => counts.get(id)! > 1)) return [];
      return [[...ids]];
    });
    this.photos.restoreLinks(links, true, autoLink);
    return this.photos.getSnapshot().links.map((row) => [...row]);
  }
  split(productId: string, photoId: string) {
    return this.review(
      (draft) => splitDraft(draft, productId, photoId, this.id()),
      true,
    );
  }
  excludeSource(photoId: string) {
    this.review((draft) => excludeSource(draft, photoId));
  }
  private review(
    change: (draft: CatalogueDraft) => CatalogueDraft,
    manualGrouping = false,
  ) {
    if (
      !this.valid() ||
      this.snapshot.state.stage !== "catalogue" ||
      !this.snapshot.state.draft
    )
      return false;
    try {
      const draft = change(this.snapshot.state.draft);
      const autoLinkPhotos = manualGrouping
        ? false
        : this.snapshot.state.autoLinkPhotos;
      this.state(
        {
          draft,
          photoLinks: this.syncDraftLinks(draft, autoLinkPhotos),
          photoLinksInitialized: true,
          autoLinkPhotos,
        },
        manualGrouping
          ? "Photo groups updated. Your choices are kept if you create the draft again."
          : "Catalogue updated locally. Your source photos and review history are preserved.",
      );
      return true;
    } catch {
      this.update({
        notice:
          "That edit needs review. Keep valid photo links, clothing/options and the twenty-product limit.",
      });
      return false;
    }
  }
  publish(rebuildApproved = false) {
    if (
      !this.valid() ||
      this.snapshot.state.stage !== "catalogue" ||
      !this.snapshot.state.draft
    )
      return;
    const state = this.snapshot.state;
    try {
      if (state.graph.orders.length && !rebuildApproved) {
        this.update({ dialog: "rebuild" });
        return;
      }
      const draft = parseDraft(state.draft),
        items = draft.items.filter((item) => item.included);
      if (!items.length) throw new Error("No included garments");
      if (draft.dispositions.some((item) => item.kind === "review"))
        throw new Error("Unresolved source review");
      const now = new Date(this.clock()).toISOString();
      const context = { now, availablePhotoIds: this.photos.availableIds() };
      let graph = emptyGraph({
        workspaceId: state.graph.workspaceId,
        scenarioId: this.id(),
        createdAt: state.graph.createdAt,
        revision: state.graph.revision,
      });
      const dispatch = (command: Pick<CommerceCommand, "type" | "payload">) => {
        const result = applyCommand(
          graph,
          {
            ...command,
            id: this.id(),
            workspaceId: graph.workspaceId,
            scenarioId: graph.scenarioId,
            expectedRevision: graph.revision,
            expiresAt: new Date(
              Math.min(Date.parse(now) + 120000, Date.parse(graph.expiresAt)),
            ).toISOString(),
            at: now,
            origin: "guest_action",
          },
          context,
        );
        if (!result.ok) throw new Error("Invalid catalogue publication");
        graph = result.graph;
      };
      dispatch({ type: "registerPhotos", payload: { photos: draft.photos } });
      for (const item of items)
        dispatch({ type: "createProduct", payload: item.product });
      const composed = (this.options.scenarioFactory ?? generateScenario)(
        graph,
        "healthy",
        {
          scenarioId: graph.scenarioId,
          now,
          availablePhotoIds: context.availablePhotoIds,
        },
      );
      graph = composed.graph;
      this.state(
        {
          graph,
          scenario: composed.info,
          dashboard: {
            ...state.dashboard,
            target: null,
            pinned: null,
            source: null,
            page: 0,
          },
          stage: "style",
          orderDisplays: [],
          shopping: structuredClone(INITIAL_SHOPPING),
          stripeCheckout: null,
          checkoutOrders: [],
        },
        "",
      );
      this.protectDesignPhotos();
      this.update({ dialog: null }, false);
      if (!state.tourSeen.preview) {
        this.state({ tourSeen: { ...state.tourSeen, preview: true } });
        this.startTour();
      }
    } catch {
      this.update({
        notice:
          state.graph.orders.length && !rebuildApproved
            ? "Rebuilding replaces existing demo activity. Confirm that reset before regrouping."
            : "Review remaining sources and included garments. Every product needs available validated photos and a valid option structure.",
      });
    }
  }
  showBagOrderInOwner() {
    if (!this.valid()) return;
    const id = this.snapshot.bagReceiptId;
    if (
      !id ||
      !this.snapshot.state.graph.orders.some((order) => order.id === id)
    )
      return;
    this.go("dashboard");
    if (this.snapshot.state.stage !== "dashboard") return;
    this.ownerNavigate("orders");
    this.ownerSearch(id);
  }
  go(stage: Stage) {
    if (!this.valid() || stage === "process") return;
    const state = this.snapshot.state;
    const legal: Record<Stage, Stage[]> = {
      choose: ["catalogue"],
      process: [],
      catalogue: ["choose"],
      style: ["catalogue", "storefront"],
      connect: [],
      storefront: ["style", "dashboard", "catalogue"],
      dashboard: ["storefront", "style", "catalogue"],
    };
    if (
      !legal[state.stage].includes(stage) ||
      (stage === "catalogue" && !state.draft)
    )
      return;
    if (
      stage === "storefront" &&
      state.stage === "style" &&
      !state.hasAcceptedLook
    )
      return;
    if (
      (state.stage === "style" || state.designEditing) &&
      this.designDirty()
    ) {
      this.pendingStage = stage;
      this.update({ dialog: "leave-design" }, false);
      return;
    }
    this.cancelOperation();
    this.photos.cancel();
    this.update(
      {
        heroBusy: false,
        preparedLogo: null,
        ownerForm: ["storefront", "dashboard"].includes(stage)
          ? this.snapshot.ownerForm
          : null,
        ownerReview: null,
        ownerPhotoBusy: false,
        scenarioReview: null,
        bagOpen: false,
        bagReceiptId: null,
        checkoutReview: null,
      },
      false,
    );
    this.state({
      stage,
      designEditing: false,
      ...(stage === "style" && ["storefront", "dashboard"].includes(state.stage)
        ? {
            previewDesign: state.acceptedDesign,
            setup: state.hasAcceptedLook
              ? {
                  ...state.setup,
                  step: "summary" as const,
                  expanded: true,
                  template: state.acceptedDesign.template,
                  theme: state.acceptedDesign.theme,
                  typography: state.acceptedDesign.typography,
                  brandConfirmed: true,
                  wordmarkKept: true,
                  brandDraft: brandValues(state.acceptedDesign),
                  brandDirty: { ...CLEAN_BRAND },
                }
              : structuredClone(INITIAL_SETUP),
          }
        : {}),
    });
  }
  private designDirty() {
    const state = this.snapshot.state;
    const accepted = { ...state.acceptedDesign, revision: 0 },
      preview = { ...state.previewDesign, revision: 0 };
    return (
      JSON.stringify(accepted) !== JSON.stringify(preview) ||
      Object.values(state.setup.brandDirty).some(Boolean)
    );
  }
  discardDesignAndLeave() {
    const stage = this.pendingStage;
    this.pendingStage = null;
    this.cancelDesign();
    this.closeDialog();
    if (stage) this.go(stage);
  }
  askReset() {
    this.update({ dialog: "reset" }, false);
  }
  browse(patch: Partial<BrowseState>, expectedCurrency?: CurrencyScope) {
    if (
      !this.valid() ||
      !["style", "storefront", "dashboard"].includes(this.snapshot.state.stage)
    )
      return;
    if (
      patch.filters &&
      expectedCurrency &&
      JSON.stringify(expectedCurrency) !==
        JSON.stringify(selectedScope(this.snapshot.state.currency))
    ) {
      this.update(
        { currencyNotice: "Currency changed. Review your price filters." },
        false,
      );
      return;
    }
    const parsed = BrowseSchema.safeParse({
      ...this.snapshot.state.browse,
      ...patch,
    });
    if (!parsed.success) {
      this.update({ notice: "Choose valid collection filters." });
      return;
    }
    const next = parsed.data;
    if (
      next.variantId &&
      !this.snapshot.state.graph.products
        .find((item) => item.id === next.productId)
        ?.variants.some((variant) => variant.id === next.variantId)
    )
      return;
    if (
      this.shoppingAllowed() &&
      !this.shopper(
        next.page === "product" ? "engaged" : "visit",
        next.page === "product" ? (next.productId ?? undefined) : undefined,
      )
    )
      return;
    this.state({
      browse: next,
      presentationRevision: this.snapshot.state.presentationRevision + 1,
    });
  }
  closeDialog() {
    this.pendingStage = null;
    this.update({ dialog: null }, false);
  }
  design(design: Design) {
    if (
      !this.valid() ||
      !["style", "dashboard"].includes(this.snapshot.state.stage) ||
      (this.snapshot.state.stage === "dashboard" &&
        !this.snapshot.state.designEditing)
    )
      return;
    try {
      const previewDesign = DesignSchema.parse({
        ...design,
        logoId:
          design.name !== this.snapshot.state.previewDesign.name
            ? null
            : design.logoId,
        revision: this.snapshot.state.previewDesign.revision + 1,
      });
      if (
        heroPhotoIds(previewDesign).some(
          (id) => id !== null && !this.photos.availableIds().has(id),
        )
      )
        throw new Error("Unavailable hero image");
      this.state({
        previewDesign,
        setup: reconcileSetup(this.snapshot.state.setup, previewDesign),
        presentationRevision: this.snapshot.state.presentationRevision + 1,
      });
      this.protectDesignPhotos();
      this.update({ preparedLogo: null }, false);
    } catch {
      this.update({ notice: "Choose one of the accepted design presets." });
    }
  }
  acceptDesign() {
    if (
      !this.valid() ||
      this.snapshot.state.stage !== "style" ||
      !designConfirmed(
        this.snapshot.state.setup,
        this.snapshot.state.previewDesign,
      ) ||
      !this.snapshot.state.setup.brandConfirmed ||
      !this.snapshot.state.setup.wordmarkKept ||
      !logoNameReady(
        this.snapshot.state.setup,
        this.snapshot.state.previewDesign,
      )
    )
      return;
    this.cancelOperation();
    this.photos.cancel();
    const firstLook = !this.snapshot.state.hasAcceptedLook;
    this.state({
      acceptedDesign: this.snapshot.state.previewDesign,
      presentationRevision: this.snapshot.state.presentationRevision + 1,
      stage: firstLook ? "connect" : "storefront",
      hasAcceptedLook: true,
      setup: { ...this.snapshot.state.setup, expanded: false },
      designEditing: false,
    });
    this.protectDesignPhotos();
    this.update({ preparedLogo: null, heroBusy: false }, false);
    if (!firstLook && !this.snapshot.state.tourSeen.storefront) {
      this.state({
        tourSeen: { ...this.snapshot.state.tourSeen, storefront: true },
      });
      this.startTour(4);
    }
  }
  continueFromConnection() {
    if (!this.valid() || this.snapshot.state.stage !== "connect") return;
    this.shopify?.visible(false);
    this.state({
      stage: "storefront",
      shopifyChoice:
        this.snapshot.shopify.verified &&
        this.snapshot.shopify.status?.state === "connected"
          ? "connected"
          : "skipped",
    });
    if (!this.snapshot.state.tourSeen.storefront) {
      this.state({
        tourSeen: { ...this.snapshot.state.tourSeen, storefront: true },
      });
      this.startTour(4);
    }
  }
  cancelDesign() {
    if (this.valid()) {
      const state = this.snapshot.state;
      this.cancelOperation();
      this.photos.cancel();
      this.state({
        previewDesign: state.acceptedDesign,
        designEditing: false,
        setup: state.hasAcceptedLook
          ? {
              ...state.setup,
              template: state.acceptedDesign.template,
              pageTemplates: state.acceptedDesign.pageTemplates ?? null,
              theme: state.acceptedDesign.theme,
              typography: state.acceptedDesign.typography,
              brandConfirmed: true,
              wordmarkKept: true,
              brandDraft: brandValues(state.acceptedDesign),
              brandDirty: { ...CLEAN_BRAND },
              step: "summary",
            }
          : structuredClone(INITIAL_SETUP),
        presentationRevision: this.snapshot.state.presentationRevision + 1,
      });
      this.protectDesignPhotos();
      this.update(
        {
          heroBusy: false,
          preparedLogo: null,
          bagOpen: false,
          bagReceiptId: null,
          checkoutReview: null,
        },
        false,
      );
    }
  }
  private protectDesignPhotos() {
    const state = this.snapshot.state;
    this.photos.protect([
      ...new Set([
        ...state.graph.products.flatMap((item) => item.imageIds),
        ...state.graph.orders.flatMap((order) =>
          order.lines.map((line) => line.photoId),
        ),
        ...(this.snapshot.ownerForm?.photoIds ?? []),
        ...[
          ...heroPhotoIds(state.acceptedDesign),
          ...heroPhotoIds(state.previewDesign),
        ].filter((id): id is string => id !== null),
      ]),
    ]);
  }
  toggleTailor(expanded: boolean) {
    if (!expanded) this.stopOwnerPrefill();
    if (this.valid())
      this.state({ setup: { ...this.snapshot.state.setup, expanded } });
  }
  assistantContext() {
    return currentAssistantContext(
      this.snapshot.state,
      this.photos.availableIds(),
    );
  }
  assistantInput(value: string) {
    if (this.valid() && value.length <= ASSISTANT_LIMITS.promptChars)
      this.update({ assistantDraft: value }, false);
  }
  private saveAssistant(result: AssistantResult) {
    const message: ChatMessage = {
      id: this.id(),
      role: result.role,
      author: "assistant",
      text: result.reply.text,
      at: new Date(this.clock()).toISOString(),
      scenarioId: result.fence.scenarioId,
      result,
      restored: false,
    };
    this.state({
      conversation: appendMessage(this.snapshot.state.conversation, message),
    });
  }
  private assistantNavigation(navigation: AssistantNavigation | null) {
    if (!navigation) return;
    const state = this.snapshot.state;
    if (navigation.kind === "filter" && roleOf(state) === "shopper")
      this.browse(
        {
          page: "collection",
          filters: {
            search: navigation.query,
            category: navigation.category,
            minPrice: navigation.minimum,
            maxPrice: navigation.maximum,
            colour: null,
            size: null,
            available: true,
          },
        },
        selectedScope(state.currency),
      );
    else if (navigation.kind === "open-product")
      this.browse({
        page: "product",
        productId: navigation.productId,
        variantId: null,
      });
    else if (navigation.kind === "owner-view" && roleOf(state) === "owner")
      this.ownerNavigate(navigation.view);
    else if (navigation.kind === "tour" && roleOf(state) === navigation.role)
      this.startTour();
  }
  tailorShortcut(shortcut: LocalShortcut) {
    if (
      !this.valid() ||
      !["style", "storefront", "dashboard"].includes(this.snapshot.state.stage)
    )
      return;
    const context = this.assistantContext(),
      reply = localReply(context, shortcut);
    this.assistantNavigation(reply.navigation);
    this.saveAssistant(
      AssistantResultSchema.parse({
        schemaVersion: 1,
        mode: this.options.fixtureAllowed ? "fake" : "live",
        operationId: this.id(),
        role: context.role,
        fence: assistantFence(this.assistantContext()),
        reply,
        sensitivity: {
          currency: context.role === "shopper",
          scope: reply.references.some((r) => r.kind === "fact"),
          design: context.role === "creator",
          filters: false,
        },
      }),
    );
  }
  async sendAssistant() {
    if (
      !this.valid() ||
      !this.canAttemptAi() ||
      this.snapshot.assistantBusy ||
      this.snapshot.logoBusy ||
      !["style", "storefront", "dashboard"].includes(this.snapshot.state.stage)
    )
      return;
    const prompt = this.snapshot.assistantDraft.trim();
    if (!prompt || prompt.length > ASSISTANT_LIMITS.promptChars) return;
    const context = this.assistantContext(),
      role = context.role,
      operationId = this.id(),
      owner = new AbortController();
    const history = this.snapshot.state.conversation
      .filter(
        (m) =>
          m.role === role &&
          m.scenarioId === context.graph.scenarioId &&
          !m.restored,
      )
      .slice(-ASSISTANT_LIMITS.recentMessages)
      .map((m) => ({ role: m.author, text: m.text }));
    const payload = AssistantPayloadSchema.parse({
      schemaVersion: 1,
      mode: this.options.fixtureAllowed ? "fake" : "live",
      operationId,
      context,
      prompt,
      history,
    });
    this.assistantOperation = owner;
    this.update({
      assistantBusy: true,
      assistantDraft: "",
      assistantNotice: "",
      state: freeze({
        ...this.snapshot.state,
        conversation: appendMessage(this.snapshot.state.conversation, {
          id: this.id(),
          role,
          author: "user",
          text: prompt,
          at: new Date(this.clock()).toISOString(),
          scenarioId: context.graph.scenarioId,
          result: null,
          restored: false,
        }),
      }),
    });
    try {
      const result = AssistantResultSchema.parse(
        await (this.options.assistantRequest ?? assistantRequester())(
          payload,
          owner.signal,
        ),
      );
      if (
        owner.signal.aborted ||
        this.assistantOperation !== owner ||
        !this.valid()
      )
        return;
      if (
        result.operationId !== operationId ||
        result.mode !== payload.mode ||
        !replyCurrent(result, this.assistantContext())
      ) {
        this.update(
          {
            assistantNotice:
              "That answer belongs to an earlier view. Send again with your current choices.",
          },
          false,
        );
        return;
      }
      this.assistantOperation = undefined;
      this.assistantNavigation(result.reply.navigation);
      this.saveAssistant({
        ...result,
        fence: assistantFence(this.assistantContext()),
      });
    } catch (error) {
      if (!owner.signal.aborted && this.assistantOperation === owner) {
        const message = this.recordAiFailure(error);
        this.update(
          {
            assistantNotice:
              message ??
              "Tailor couldn’t complete that answer. Your messages and local controls are still here.",
          },
          false,
        );
      }
    } finally {
      if (this.assistantOperation === owner) {
        this.assistantOperation = undefined;
        this.update({ assistantBusy: false });
      } else if (!owner.signal.aborted)
        this.update({ assistantBusy: false }, false);
      owner.abort();
    }
  }
  cancelAssistant() {
    this.assistantOperation?.abort();
    this.assistantOperation = undefined;
    this.update(
      {
        assistantBusy: false,
        assistantNotice: "Request cancelled. Your local controls are ready.",
      },
      true,
    );
  }
  currentAssistantMessage(id: string) {
    const m = this.snapshot.state.conversation.find((m) => m.id === id);
    return m?.result &&
      !m.restored &&
      replyCurrent(m.result, this.assistantContext())
      ? m
      : null;
  }
  openAssistantReference(id: string, index: number) {
    if (!this.valid()) return;
    const ref =
      this.currentAssistantMessage(id)?.result?.reply.references[index];
    if (!ref) return;
    if (ref.kind === "product") {
      if (roleOf(this.snapshot.state) === "owner") {
        this.ownerNavigate("products");
        this.ownerSearch(
          this.snapshot.state.graph.products.find((p) => p.id === ref.productId)
            ?.title ?? "",
        );
      } else
        this.browse({
          page: "product",
          productId: ref.productId,
          variantId: null,
        });
    } else if (ref.kind === "variant") {
      const p = this.snapshot.state.graph.products.find((p) =>
        p.variants.some((v) => v.id === ref.variantId),
      );
      if (!p) return;
      if (roleOf(this.snapshot.state) === "owner") {
        this.openDashboardEvidence({
          kind: "inventory",
          variantId: ref.variantId,
        });
      } else
        this.browse({
          page: "product",
          productId: p.id,
          variantId: ref.variantId,
        });
    } else if (ref.kind === "fact")
      this.openDashboardEvidence(
        ref.day
          ? { kind: "day", day: ref.day, factId: ref.factId }
          : ref.productId &&
              (ref.factId === "product_net_contribution" ||
                ref.factId === "net_units")
            ? { kind: "product", productId: ref.productId, factId: ref.factId }
            : { kind: "metric", factId: ref.factId },
      );
    else {
      this.openDashboardEvidence({
        kind: "metric",
        factId: "operating_result",
      });
      this.openDashboardSource(`${ref.recordKind}:${ref.recordId}`);
    }
  }
  prepareAssistantProposal(id: string, targetId?: string) {
    if (!this.valid()) return;
    const message = this.currentAssistantMessage(id);
    const proposal = message?.result?.reply.proposal;
    if (!proposal) return;
    if (
      proposal.kind === "operation" ||
      proposal.kind === "operation-choices"
    ) {
      if (!message || this.clock() - Date.parse(message.at) >= 120_000) {
        this.update(
          { assistantNotice: "This proposal expired. Ask for a fresh draft." },
          false,
        );
        return;
      }
      if (
        proposal.kind === "operation-choices" &&
        (!targetId || !proposal.targetIds.includes(targetId))
      )
        return;
      if (this.snapshot.ownerForm?.dirty.length) {
        this.update(
          {
            assistantNotice:
              "Your current draft has edits. Finish or close it before opening this proposal.",
          },
          false,
        );
        return;
      }
      this.openOwnerOperation(
        proposal.operation,
        proposal.kind === "operation"
          ? (proposal.targetId ?? undefined)
          : targetId,
      );
      const form = this.snapshot.ownerForm;
      if (form) {
        const fields = prefillFields(form, proposal.prefill);
        this.update({ ownerSurface: "tailor", assistantNotice: "" }, false);
        this.toggleTailor(true);
        const graph = this.snapshot.state.graph;
        this.cancelPrefill = animatePrefill(
          fields,
          (field, value) => {
            if (
              !this.ownerAllowed() ||
              this.snapshot.ownerForm?.id !== form.id ||
              this.snapshot.state.graph !== graph
            )
              return false;
            this.editOwnerField(field, value, "suggestion", form.id);
            return true;
          },
          (field) => this.update({ ownerFilling: field }, false),
        );
      }
    } else if (proposal.kind === "bag") {
      const p = this.snapshot.state.graph.products.find((p) =>
        p.variants.some((v) => v.id === proposal.variantId),
      );
      if (p)
        this.browse({
          page: "product",
          productId: p.id,
          variantId: proposal.variantId,
        });
      this.update(
        {
          assistantNotice:
            "Review this exact option, price and quantity on the product page before adding it to your bag.",
        },
        false,
      );
    } else if (proposal.kind === "design") {
      if (roleOf(this.snapshot.state) === "owner") this.beginOwnerDesign();
      const design = this.snapshot.state.previewDesign;
      const layout = proposal.pageTemplates
        ? withPageTemplates(design, proposal.pageTemplates)
        : proposal.template
          ? { ...design, template: proposal.template, pageTemplates: undefined }
          : design;
      this.design({
        ...layout,
        theme: proposal.theme ?? design.theme,
        typography: proposal.typography ?? design.typography,
      });
      if (
        this.snapshot.state.stage === "style" &&
        (proposal.template || proposal.pageTemplates)
      )
        this.stylingStep("template");
    } else if (proposal.kind === "logo-offer") {
      if (roleOf(this.snapshot.state) === "owner") this.beginOwnerDesign();
      this.prepareLogo();
    } else this.prepareScenario(proposal.preset);
  }
  startTour(index = 0) {
    if (
      !this.valid() ||
      !["style", "storefront", "dashboard"].includes(this.snapshot.state.stage)
    )
      return;
    const role = roleOf(this.snapshot.state);
    if (!Number.isInteger(index) || !TOUR_STEPS[role][index]) return;
    this.toggleTailor(false);
    this.update(
      { tour: { role, index, ...(index > 0 ? { from: index } : {}) } },
      false,
    );
  }
  tourStep(index: number) {
    if (
      this.snapshot.tour &&
      Number.isInteger(index) &&
      index >= (this.snapshot.tour.from ?? 0) &&
      TOUR_STEPS[this.snapshot.tour.role][index] &&
      this.valid()
    ) {
      const tour = this.snapshot.tour;
      const step = TOUR_STEPS[tour.role][index]!;
      const destination = step.ownerView
        ? "dashboard"
        : tour.role === "owner"
          ? "dashboard"
          : tour.role === "shopper"
            ? "storefront"
            : "style";
      if (this.snapshot.state.stage !== destination) this.go(destination);
      if (this.snapshot.state.stage !== destination) return;
      if (
        destination === "dashboard" &&
        this.snapshot.state.ownerView !== (step.ownerView ?? "overview")
      )
        this.ownerNavigate(step.ownerView ?? "overview");
      if (step.page) {
        const products = this.snapshot.state.graph.products.filter(
          (product) => !product.archived,
        );
        const productId =
          products.find(
            (product) => product.id === this.snapshot.state.browse.productId,
          )?.id ??
          products[0]?.id ??
          null;
        this.browse({
          page: step.page,
          ...(step.page === "product" ? { productId } : {}),
        });
      }
      // Only authored tour navigation restores its identity after go() exits it.
      this.update({ tour: { ...tour, index } }, false);
    }
  }
  finishTour() {
    const creator = this.snapshot.tour?.role === "creator";
    this.update({ tour: null }, false);
    if (creator && this.snapshot.state.stage === "style")
      this.toggleTailor(true);
  }
  stylingStep(step: SetupStep) {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      state.stage !== "style" ||
      !SetupStepSchema.safeParse(step).success ||
      (step === "logo" && !logoEligible(state.setup, state.previewDesign))
    )
      return;
    this.state({ setup: { ...state.setup, step, expanded: true } });
  }
  confirmStyle(step: "template" | "theme" | "typography" | "brand") {
    const state = this.snapshot.state;
    if (!this.valid() || state.stage !== "style" || state.setup.step !== step)
      return;
    if (step === "brand" && !logoNameReady(state.setup, state.previewDesign)) {
      this.update({
        notice: "Choose a store name, or keep the suggested details.",
      });
      return;
    }
    this.state({ setup: confirmSetup(state.setup, state.previewDesign, step) });
  }
  brandInput(
    patch: Partial<BrandDraft>,
    origin: "human" | "suggestion" = "human",
  ) {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      !["style", "dashboard"].includes(state.stage) ||
      (state.stage === "dashboard" && !state.designEditing)
    )
      return;
    try {
      const setup = updateBrand(
          state.setup,
          state.previewDesign,
          patch,
          origin,
        ),
        draft = setup.brandDraft ?? brandValues(state.previewDesign);
      if (setup === state.setup) return;
      if (
        heroPhotoIds(draft).some(
          (id) => id !== null && !this.photos.availableIds().has(id),
        )
      )
        return;
      this.state({ setup: reconcileSetup(setup, state.previewDesign) });
      const preview = {
        ...state.previewDesign,
        name: draft.name.trim() || state.previewDesign.name,
        headline: draft.headline,
        heroPhotoId: draft.heroPhotoId,
        additionalHeroPhotoIds: draft.additionalHeroPhotoIds,
      };
      if (
        JSON.stringify(brandValues(preview)) !==
        JSON.stringify(brandValues(state.previewDesign))
      )
        this.design(preview);
      else this.update({ preparedLogo: null }, false);
    } catch {
      this.update({
        notice:
          "Use a short store name and headline from the available brand fields.",
      });
    }
  }
  keepBrandDetails() {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      state.stage !== "style" ||
      state.setup.step !== "brand"
    )
      return;
    this.state({
      setup: {
        ...state.setup,
        brandDraft: brandValues(state.previewDesign),
        brandDirty: { ...CLEAN_BRAND },
      },
    });
    this.confirmStyle("brand");
  }
  logoNameInput(name: string) {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      !logoEligible(state.setup, state.previewDesign) ||
      !(
        state.stage === "style" ||
        (state.stage === "dashboard" && state.designEditing)
      )
    )
      return;
    this.cancelLogos(false);
    this.brandInput({ name });
    const latest = this.snapshot.state;
    if (latest.setup.brandDraft?.name !== name) return;
    this.state({
      setup: {
        ...latest.setup,
        step: latest.stage === "style" ? "logo" : latest.setup.step,
        brandConfirmed: false,
        wordmarkKept: false,
      },
    });
  }
  private confirmLogoName() {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      !logoEligible(state.setup, state.previewDesign) ||
      !logoNameReady(state.setup, state.previewDesign) ||
      !(
        state.stage === "style" ||
        (state.stage === "dashboard" && state.designEditing)
      )
    )
      return false;
    this.state({
      setup: {
        ...state.setup,
        brandDraft: {
          ...(state.setup.brandDraft ?? brandValues(state.previewDesign)),
          name: state.previewDesign.name,
        },
        brandConfirmed: true,
      },
    });
    return true;
  }
  keepNamedWordmark() {
    if (this.confirmLogoName()) this.keepWordmark();
  }
  prepareNamedLogo() {
    if (!this.confirmLogoName()) return false;
    this.prepareLogo();
    return this.snapshot.preparedLogo !== null;
  }
  useCurrentLook() {
    const state = this.snapshot.state;
    if (!this.valid() || state.stage !== "style") return;
    this.state({
      setup: {
        ...state.setup,
        template: state.previewDesign.template,
        pageTemplates: state.previewDesign.pageTemplates ?? null,
        theme: state.previewDesign.theme,
        typography: state.previewDesign.typography,
        brandConfirmed: true,
        brandDraft: brandValues(state.previewDesign),
        brandDirty: { ...CLEAN_BRAND },
        wordmarkKept: false,
        step: "logo",
        expanded: true,
      },
    });
  }
  keepWordmark() {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      !(
        state.stage === "style" ||
        (state.stage === "dashboard" && state.designEditing)
      ) ||
      !designConfirmed(state.setup, state.previewDesign) ||
      !logoNameReady(state.setup, state.previewDesign) ||
      (state.stage === "style" && !state.setup.brandConfirmed)
    )
      return;
    this.cancelLogos(false);
    this.state({
      previewDesign: { ...state.previewDesign, logoId: null },
      setup: { ...state.setup, wordmarkKept: true, step: "summary" },
      presentationRevision: state.presentationRevision + 1,
    });
    this.update({ preparedLogo: null }, false);
  }
  prepareLogo() {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      !["style", "dashboard"].includes(state.stage) ||
      (state.stage === "dashboard" && !state.designEditing) ||
      !logoEligible(state.setup, state.previewDesign)
    )
      return;
    const context = this.logoContext();
    if (!context) {
      this.update(
        {
          logoNotice:
            "Choose a readable store name of up to 40 characters before generating directions.",
        },
        false,
      );
      return;
    }
    this.update(
      {
        preparedLogo: {
          designRevision: context.designRevision,
          name: context.name,
          theme: context.theme,
          typography: context.typography,
          candidates: 3,
        },
        ...(state.stage === "style"
          ? {
              state: freeze({
                ...state,
                setup: {
                  ...state.setup,
                  step: "logo" as const,
                  expanded: true,
                },
              }),
            }
          : {}),
      },
      false,
    );
  }
  confirmOwnerLogoLook() {
    const state = this.snapshot.state;
    if (!this.valid() || state.stage !== "dashboard" || !state.designEditing)
      return;
    this.state({
      setup: {
        ...state.setup,
        template: state.previewDesign.template,
        pageTemplates: state.previewDesign.pageTemplates ?? null,
        theme: state.previewDesign.theme,
        typography: state.previewDesign.typography,
        brandConfirmed: true,
      },
    });
  }
  private logoContext(): LogoContext | null {
    const state = this.snapshot.state,
      design = state.previewDesign;
    if (
      !logoEligible(state.setup, design) ||
      !logoNameReady(state.setup, design) ||
      !(
        state.stage === "style" ||
        (state.stage === "dashboard" && state.designEditing)
      )
    )
      return null;
    const parsed = LogoContextSchema.safeParse({
      name: design.name,
      theme: design.theme,
      typography: design.typography,
      designRevision: design.revision,
      themeConfirmed: true,
      typographyConfirmed: true,
    });
    return parsed.success ? parsed.data : null;
  }
  logoUrl(id: string | null | undefined) {
    return this.logoAssets?.url(id);
  }
  cancelLogos(notice = true) {
    const wasBusy = Boolean(this.logoOperation);
    this.logoOperation?.abort();
    this.logoOperation = undefined;
    if (wasBusy)
      this.update(
        {
          logoBusy: false,
          ...(notice
            ? {
                logoNotice:
                  "Request cancelled. Its provider outcome may be unknown; your wordmark and previous choices remain.",
              }
            : {}),
        },
        notice,
      );
  }
  async generateLogos() {
    const prepared = this.snapshot.preparedLogo,
      context = this.logoContext(),
      state = this.snapshot.state,
      assets = this.logoAssets;
    if (
      !this.valid() ||
      !prepared ||
      !context ||
      !assets ||
      this.operation ||
      this.snapshot.assistantBusy ||
      this.snapshot.logoBusy ||
      state.logos.batches >= 2 ||
      JSON.stringify({
        name: prepared.name,
        theme: prepared.theme,
        typography: prepared.typography,
        designRevision: prepared.designRevision,
        themeConfirmed: true,
        typographyConfirmed: true,
      }) !== JSON.stringify(context)
    )
      return;
    const owner = new AbortController(),
      workspaceId = state.graph.workspaceId,
      operationId = this.id();
    this.logoOperation = owner;
    this.update(
      {
        logoBusy: true,
        logoNotice:
          "Preparing three separate directions. Your storefront stays usable.",
      },
      true,
    );
    const current = () =>
      this.active &&
      this.logoOperation === owner &&
      !owner.signal.aborted &&
      this.clock() < Date.parse(this.snapshot.state.graph.expiresAt) &&
      this.snapshot.state.graph.workspaceId === workspaceId &&
      Boolean(
        this.logoContext() && sameLogoContext(this.logoContext()!, context),
      );
    let sent = false;
    try {
      const result = LogoResultSchema.parse(
        await (this.options.logoRequest ?? logoRequester())(
          {
            mode: state.fixture ? "fake" : "live",
            workspaceId,
            operationId,
            createdAt: state.graph.createdAt,
            expiresAt: state.graph.expiresAt,
            context,
          },
          owner.signal,
          () => {
            if (sent || !current()) throw new Error("Stale logo dispatch");
            sent = true;
            this.state({
              logos: {
                ...this.snapshot.state.logos,
                batches: this.snapshot.state.logos.batches + 1,
              },
            });
          },
        ),
      );
      if (!current()) return;
      if (
        !sent ||
        result.workspaceId !== workspaceId ||
        result.operationId !== operationId ||
        result.mode !== (state.fixture ? "fake" : "live") ||
        !sameLogoContext(result.context, context)
      )
        throw new Error("Invalid logo context");
      const rows = await assets.prepare(result, owner.signal);
      if (!current()) return;
      const persisted = await assets.commit(rows, owner.signal);
      if (!current()) return;
      const latest = this.snapshot.state;
      this.state({
        logos: {
          ...latest.logos,
          candidates: rows.map((row) => row.metadata),
          reviewed: [],
        },
        previewDesign: { ...latest.previewDesign, logoId: null },
        acceptedDesign: { ...latest.acceptedDesign, logoId: null },
        setup: { ...latest.setup, wordmarkKept: false },
        presentationRevision: latest.presentationRevision + 1,
      });
      this.update(
        {
          preparedLogo: null,
          logoNotice: persisted
            ? "Three directions are ready. Review the name and small-header preview before choosing."
            : "Three directions are ready in this tab. Browser storage is unavailable; refresh will use the wordmark.",
        },
        false,
      );
    } catch (error) {
      if (current()) {
        const message =
          error instanceof ApiRequestError ? error.message : undefined;
        this.update(
          {
            logoNotice: message
              ? `${message} Your wordmark remains ready.`
              : "The logo batch could not be completed. Your wordmark and previous choices remain. Retry only if you choose.",
          },
          false,
        );
      }
    } finally {
      if (this.logoOperation === owner) {
        this.logoOperation = undefined;
        this.update({ logoBusy: false });
      }
      owner.abort();
    }
  }
  reviewLogo(id: string, reviewed: boolean) {
    const context = this.logoContext(),
      logos = this.snapshot.state.logos,
      candidate = logos.candidates.find((c) => c.id === id);
    if (
      !this.valid() ||
      !context ||
      !candidate ||
      !sameLogoContext(candidate.context, context) ||
      !this.logoUrl(id)
    )
      return;
    this.state({
      logos: {
        ...logos,
        reviewed: reviewed
          ? [...new Set([...logos.reviewed, id])]
          : logos.reviewed.filter((value) => value !== id),
      },
    });
  }
  previewLogo(id: string) {
    const context = this.logoContext(),
      state = this.snapshot.state,
      candidate = state.logos.candidates.find((c) => c.id === id);
    if (
      !this.valid() ||
      !context ||
      !candidate ||
      !sameLogoContext(candidate.context, context) ||
      !this.logoUrl(id)
    )
      return;
    this.state({
      previewDesign: { ...state.previewDesign, logoId: id },
      setup: { ...state.setup, wordmarkKept: false },
      presentationRevision: state.presentationRevision + 1,
    });
  }
  useLogo(id: string) {
    const state = this.snapshot.state,
      context = this.logoContext(),
      candidate = state.logos.candidates.find((c) => c.id === id);
    if (
      !this.valid() ||
      !context ||
      state.previewDesign.logoId !== id ||
      !state.logos.reviewed.includes(id) ||
      !candidate ||
      !sameLogoContext(candidate.context, context) ||
      !this.logoUrl(id)
    )
      return;
    this.state({
      setup: { ...state.setup, wordmarkKept: true, step: "summary" },
    });
    this.update({ preparedLogo: null }, false);
  }
  logoUnavailable(id: string) {
    if (
      !this.valid() ||
      !this.snapshot.state.logos.candidates.some((logo) => logo.id === id) ||
      !this.logoUrl(id)
    )
      return;
    this.logoAssets?.unavailable(id);
    const state = this.snapshot.state;
    this.state({
      acceptedDesign: {
        ...state.acceptedDesign,
        logoId:
          state.acceptedDesign.logoId === id
            ? null
            : state.acceptedDesign.logoId,
      },
      previewDesign: {
        ...state.previewDesign,
        logoId:
          state.previewDesign.logoId === id ? null : state.previewDesign.logoId,
      },
      logos: {
        ...state.logos,
        reviewed: state.logos.reviewed.filter((value) => value !== id),
      },
    });
    this.update(
      {
        logoNotice:
          "That temporary mark is unavailable. Your wordmark remains ready.",
      },
      false,
    );
  }
  beginOwnerDesign() {
    if (
      !this.valid() ||
      this.snapshot.state.stage !== "dashboard" ||
      this.snapshot.state.designEditing
    )
      return;
    this.cancelDesign();
    this.state({ designEditing: true, ownerView: "design" });
  }
  applyOwnerDesign() {
    const state = this.snapshot.state;
    if (!this.valid() || state.stage !== "dashboard" || !state.designEditing)
      return;
    if (!logoNameReady(state.setup, state.previewDesign)) {
      this.update({ notice: "Choose a store name before applying this look." });
      return;
    }
    this.cancelOperation();
    this.photos.cancel();
    this.state({
      acceptedDesign: state.previewDesign,
      hasAcceptedLook: true,
      designEditing: false,
      setup: {
        ...state.setup,
        template: state.previewDesign.template,
        pageTemplates: state.previewDesign.pageTemplates ?? null,
        theme: state.previewDesign.theme,
        typography: state.previewDesign.typography,
        brandConfirmed: true,
        wordmarkKept: true,
        brandDraft: brandValues(state.previewDesign),
        brandDirty: { ...CLEAN_BRAND },
        step: "summary",
      },
      presentationRevision: state.presentationRevision + 1,
    });
    this.protectDesignPhotos();
    this.update({ preparedLogo: null, heroBusy: false }, false);
  }
  heroInput(slot: HeroSlot, photoId: string | null) {
    const state = this.snapshot.state;
    if (
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot >= heroPhotoCount(state.previewDesign) ||
      (photoId !== null && !this.photos.availableIds().has(photoId))
    )
      return;
    const ids = heroPhotoIds(
      state.setup.brandDraft ?? brandValues(state.previewDesign),
    );
    for (const index of [0, 1, 2] as const)
      if (index === slot) ids[index] = photoId;
      else if (photoId !== null && ids[index] === photoId) ids[index] = null;
    this.brandInput({
      heroPhotoId: ids[0],
      additionalHeroPhotoIds: [ids[1], ids[2]],
    });
  }
  async uploadHero(file: NamedPhoto, slot: HeroSlot = 0) {
    const state = this.snapshot.state;
    if (
      !this.valid() ||
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot >= heroPhotoCount(state.previewDesign) ||
      !["style", "dashboard"].includes(state.stage) ||
      this.snapshot.heroBusy ||
      (state.stage === "dashboard" && !state.designEditing)
    )
      return;
    const generation = this.generation,
      photos = this.photos,
      stage = state.stage,
      designRevision = state.previewDesign.revision;
    this.update({ heroBusy: true }, false);
    try {
      const ids = await photos.add([file], undefined, false);
      if (
        !this.active ||
        generation !== this.generation ||
        photos !== this.photos ||
        this.snapshot.state.stage !== stage ||
        this.snapshot.state.previewDesign.revision !== designRevision
      )
        return;
      const id = ids[0];
      if (!id) {
        this.update({
          notice:
            photos.getSnapshot().notice ||
            "That hero photo could not be added. Your current look is preserved.",
        });
        return;
      }
      const retained = new Map(
        this.snapshot.state.photos.map((photo) => [photo.id, photo]),
      );
      for (const photo of photos.descriptors()) retained.set(photo.id, photo);
      this.state({ photos: [...retained.values()] });
      this.heroInput(slot, id);
    } catch {
      if (this.active && generation === this.generation)
        this.update({
          notice:
            "That hero photo could not be added. Your current look is preserved.",
        });
    } finally {
      if (
        this.active &&
        generation === this.generation &&
        photos === this.photos
      )
        this.update({ heroBusy: false }, false);
    }
  }
  async repair(expectedId: string, file: NamedPhoto) {
    const expected = this.snapshot.state.photos.find(
      (photo) => photo.id === expectedId,
    );
    if (!expected || !this.valid()) return;
    const photos = this.photos,
      generation = this.generation;
    this.recovering = true;
    try {
      await photos.repair(expected, file);
      if (
        this.active &&
        generation === this.generation &&
        this.photos === photos
      )
        photos.selectAvailable(this.snapshot.state.selectedIds);
    } finally {
      if (
        this.active &&
        generation === this.generation &&
        this.photos === photos
      ) {
        this.recovering = false;
        this.lastPhotoRevision = photos.getSnapshot().revision;
      }
    }
    if (this.active && generation === this.generation && this.photos === photos)
      this.update({}, false);
  }
  exportReport() {
    if (!this.valid() || !this.snapshot.ready) return;
    try {
      const report = buildExport(
        this.snapshot.state,
        this.clock(),
        this.options.fixtureAllowed,
      );
      this.download.save(report.json, report.filename);
      this.update(
        {
          notice:
            "JSON download requested. It contains completed demo records and scoped USD facts; images, chat and pending actions are excluded. Saved files cannot be recalled by Reset.",
        },
        false,
      );
    } catch {
      this.update(
        {
          notice:
            "The report could not be downloaded. Your collection is kept; check browser downloads and try again.",
        },
        false,
      );
    }
  }
  async reset(notice = "") {
    if (!this.active || this.resetting) return;
    this.resetting = true;
    const endingShopify = this.shopify?.endAndDetach();
    this.shopify = undefined;
    this.cancelOperation();
    const generation = this.generation;
    this.download.clear();
    this.logoAssets?.dispose();
    this.unlistenPhotos?.();
    this.unlistenPhotos = undefined;
    this.update({
      shopify: emptyShopifyView(),
      logoBusy: false,
      checkoutBusy: false,
      checkoutAvailable: null,
      checkoutNotice: "",
      checkoutOutcome: null,
      logoNotice: "",
      recoveryNotice: "",
      assistantDraft: "",
      assistantBusy: false,
      assistantNotice: "",
      tour: null,
      ready: false,
      sampleBusy: false,
      dialog: null,
      heroBusy: false,
      currencyBusy: false,
      currencyNotice: "",
      ownerForm: null,
      ownerSurface: "dashboard",
      ownerFilling: null,
      ownerResult: null,
      ownerReview: null,
      ownerNotice: "",
      ownerNoticeTone: "info",
      ownerIssues: [],
      ownerPhotoBusy: false,
      ownerExpenseFilters: { ...INITIAL_EXPENSE_FILTERS },
      scenarioReview: null,
      bagOpen: false,
      bagReceiptId: null,
      bagNotice: "",
      checkoutReview: null,
      preparedLogo: null,
    });
    const cleanupNotices: string[] = [];
    try {
      clearSavedProjection(this.options.storage);
    } catch {
      cleanupNotices.push(
        "Saved metadata could not be cleared; its original fixed expiry still applies.",
      );
    }
    const previous = this.photos;
    const cleared = await previous.reset();
    if (!cleared)
      cleanupNotices.push(
        "This demo was cleared from memory. Earlier cached bytes could not be removed and retain their original fixed expiry.",
      );
    previous.dispose();
    await endingShopify;
    this.snapshot.state = this.fresh();
    await this.attachPhotos();
    this.startShopify();
    this.resetting = false;
    if (this.active) {
      const recoveryNotice = [...cleanupNotices, this.snapshot.recoveryNotice]
        .filter(Boolean)
        .join(" ");
      this.update({
        ready: true,
        recoveryNotice,
        notice: this.aiAttention
          ? `${notice} AI still needs attention from the demo owner; reload after it is restored.`.trim()
          : notice,
      });
      if (
        this.active &&
        this.generation === generation &&
        recoveryNotice &&
        this.snapshot.recoveryNotice !== recoveryNotice
      )
        this.update(
          {
            recoveryNotice: `${recoveryNotice} ${this.snapshot.recoveryNotice}`,
          },
          false,
        );
    }
  }
  dispose() {
    this.shopify?.dispose();
    this.checkoutOperation?.abort();
    this.checkoutCapability?.abort();
    this.active = false;
    this.options.signal?.removeEventListener("abort", this.aborted);
    this.cancelOperation();
    this.download.clear();
    this.unlistenPhotos?.();
    if (this.timer) clearInterval(this.timer);
    this.photos?.dispose();
    this.logoAssets?.dispose();
    this.listeners.clear();
  }
}
