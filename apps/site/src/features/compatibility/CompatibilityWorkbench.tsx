"use client";

import * as React from "react";
import { AlertTriangleIcon, CheckIcon, CopyIcon, FileCode2Icon, XIcon } from "lucide-react";
import type { AttachmentCategory, Locale, MountType, Region } from "@powerrack/catalog";
import type { RackDiffResult } from "@powerrack/rack-core/compatibility";
import {
  decodeCompatibilityQuery,
  encodeCompatibilityQuery,
  type CompatibilityShareState,
  type CompatibilityToolMode,
} from "@powerrack/rack-core/share";

import { Button, SegmentedControl } from "@/components/ui";
import {
  getAllAttachments,
  getAllBrands,
  getAllCompatibilityOverrides,
  getAllSeries,
  getAttachmentBySlug,
  getBrandBySlug,
  getModelBySlug,
  getModelsBySeries,
  getSeriesById,
} from "@/lib/catalog-data";
import { useTranslator } from "@/lib/i18n-context";
import { useUnits } from "@/lib/unit-context";

import { getCompatibilityCopy } from "./copy";
import { DiffPanel, type CustomSideSpec } from "./DiffPanel";
import { DiscoverPanel } from "./DiscoverPanel";
import { buildDiffRedditMarkdown, buildDiscoverRedditMarkdown, resolveDefaultSeriesModel } from "./workbench-logic";

export interface CompatibilityWorkbenchProps {
  readonly locale: Locale;
}

const DEFAULT_PRIMARY_SERIES_ID = "rogue-monster";
const DEFAULT_COMPARE_SERIES_ID = "rep-pr-5000";

function normalizeFriendlyCompatibilityQuery(search: string): {
  readonly params: URLSearchParams;
  readonly extraWarnings: readonly string[];
} {
  const raw = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const out = new URLSearchParams(raw.toString());
  const extraWarnings: string[] = [];

  // Map friendly aliases from detail pages (?mode=discover&series=<id> or ?rack=<slug>)
  const aliasMode = raw.get("mode");
  if (aliasMode !== null && !out.has("m")) {
    out.set("m", aliasMode);
    out.delete("mode");
  }
  const aliasSeries = raw.get("series") ?? raw.get("left");
  if (aliasSeries !== null && !out.has("r")) {
    out.set("r", aliasSeries);
    out.delete("series");
    out.delete("left");
  }
  const aliasRight = raw.get("right");
  if (aliasRight !== null && !out.has("r2")) {
    out.set("r2", aliasRight);
    out.delete("right");
  }
  const aliasAttachment = raw.get("attachment");
  if (aliasAttachment !== null && !out.has("a")) {
    out.set("a", aliasAttachment);
    out.delete("attachment");
  }
  const aliasRack = raw.get("rack");
  if (aliasRack !== null) {
    const asModel = getModelBySlug(aliasRack);
    if (asModel !== undefined) {
      if (!out.has("r")) out.set("r", asModel.series_id);
      if (!out.has("rm")) out.set("rm", asModel.slug);
    } else if (getSeriesById(aliasRack) !== undefined) {
      if (!out.has("r")) out.set("r", aliasRack);
    } else {
      extraWarnings.push(`Unknown rack "${aliasRack.slice(0, 32)}"; defaulted to catalog preset.`);
    }
    out.delete("rack");
  }

  return { params: out, extraWarnings };
}

function getRepresentativeSlugForSeries(seriesId: string): string | undefined {
  const series = getSeriesById(seriesId);
  if (series === undefined) {
    return undefined;
  }
  return resolveDefaultSeriesModel(series, getModelsBySeries(series.id))?.slug;
}

export function CompatibilityWorkbench({ locale }: CompatibilityWorkbenchProps) {
  const translator = useTranslator();
  const copy = getCompatibilityCopy(locale);
  const units = useUnits();

  const allSeries = getAllSeries();
  const fallbackPrimary = getSeriesById(DEFAULT_PRIMARY_SERIES_ID) ?? allSeries[0];
  const fallbackCompare = getSeriesById(DEFAULT_COMPARE_SERIES_ID) ?? allSeries[1] ?? allSeries[0];
  const initialSeriesId = fallbackPrimary?.id ?? DEFAULT_PRIMARY_SERIES_ID;

  const [mode, setMode] = React.useState<CompatibilityToolMode>("discover");
  const [rackSeriesId, setRackSeriesId] = React.useState<string>(initialSeriesId);
  const [rackModelSlug, setRackModelSlug] = React.useState<string | undefined>(() =>
    getRepresentativeSlugForSeries(initialSeriesId),
  );
  const [compareSeriesId, setCompareSeriesId] = React.useState<string>(
    fallbackCompare?.id ?? DEFAULT_COMPARE_SERIES_ID,
  );
  const [inspectedAttachmentSlug, setInspectedAttachmentSlug] = React.useState<string | undefined>(undefined);
  const [categories, setCategories] = React.useState<readonly AttachmentCategory[]>([]);
  const [mountTypes, setMountTypes] = React.useState<readonly MountType[]>([]);
  const [region, setRegion] = React.useState<Region | undefined>(undefined);
  const [acceptShim, setAcceptShim] = React.useState<boolean>(true);
  const [acceptAdapter, setAcceptAdapter] = React.useState<boolean>(true);
  const [compatibleOnly, setCompatibleOnly] = React.useState<boolean>(false);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [rightCustom, setRightCustom] = React.useState<CustomSideSpec>({
    enabled: false,
    tubeFrontMm: 75,
    tubeSideMm: 75,
    holeDiameterMm: 25.4,
    holeSpacingMm: 50,
    holeFaces: 4,
  });

  const [urlWarningOpen, setUrlWarningOpen] = React.useState<boolean>(false);
  const [copiedState, setCopiedState] = React.useState<"link" | "markdown" | null>(null);
  const [hydratedFromUrl, setHydratedFromUrl] = React.useState<boolean>(false);
  const latestDiffRef = React.useRef<RackDiffResult | null>(null);

  const applyFromSearch = React.useCallback(
    (search: string) => {
      if (search.trim() === "" || search === "?") {
        setHydratedFromUrl(true);
        return;
      }
      const { params, extraWarnings } = normalizeFriendlyCompatibilityQuery(search);
      const decoded = decodeCompatibilityQuery(params);
      let hadInvalid = decoded.recoveredFromInvalidParams || extraWarnings.length > 0;

      setMode(decoded.state.mode);

      let nextSeriesId = initialSeriesId;
      if (decoded.state.rackSeriesId !== undefined) {
        if (getSeriesById(decoded.state.rackSeriesId) !== undefined) {
          nextSeriesId = decoded.state.rackSeriesId;
        } else {
          hadInvalid = true;
        }
      }

      if (decoded.state.rackModelSlug !== undefined) {
        const foundModel = getModelBySlug(decoded.state.rackModelSlug);
        if (foundModel !== undefined) {
          setRackSeriesId(foundModel.series_id);
          setRackModelSlug(foundModel.slug);
        } else {
          hadInvalid = true;
          setRackSeriesId(nextSeriesId);
          setRackModelSlug(getRepresentativeSlugForSeries(nextSeriesId));
        }
      } else {
        setRackSeriesId(nextSeriesId);
        setRackModelSlug(getRepresentativeSlugForSeries(nextSeriesId));
      }

      if (decoded.state.compareSeriesId !== undefined) {
        if (getSeriesById(decoded.state.compareSeriesId) !== undefined) {
          setCompareSeriesId(decoded.state.compareSeriesId);
        } else {
          hadInvalid = true;
        }
      }

      if (decoded.state.attachmentSlug !== undefined) {
        if (getAttachmentBySlug(decoded.state.attachmentSlug) !== undefined) {
          setInspectedAttachmentSlug(decoded.state.attachmentSlug);
        } else {
          hadInvalid = true;
        }
      }

      setCategories(decoded.state.categories ?? []);
      setMountTypes(decoded.state.mountTypes ?? []);
      setRegion(decoded.state.region);
      setAcceptShim(decoded.state.acceptShim);
      setAcceptAdapter(decoded.state.acceptAdapter);
      setCompatibleOnly(decoded.state.compatibleOnly);

      if (decoded.state.customTubeFrontMm !== undefined && decoded.state.customTubeSideMm !== undefined) {
        setRightCustom({
          enabled: true,
          tubeFrontMm: decoded.state.customTubeFrontMm,
          tubeSideMm: decoded.state.customTubeSideMm,
          holeDiameterMm: decoded.state.customHoleDiameterMm ?? 25.4,
          holeSpacingMm: decoded.state.customHoleSpacingMm ?? 50,
          holeFaces: 4,
        });
      }

      if (params.has("u")) {
        units.setUnitSystem(decoded.state.unitSystem);
      }

      setUrlWarningOpen(hadInvalid);
      setHydratedFromUrl(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- URL hydration runs once on mount and popstate; units.setUnitSystem is stable
    [initialSeriesId],
  );

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        applyFromSearch(window.location.search);
      }
    });
    const onPopState = () => applyFromSearch(window.location.search);
    window.addEventListener("popstate", onPopState);
    return () => {
      active = false;
      window.removeEventListener("popstate", onPopState);
    };
  }, [applyFromSearch]);

  const buildShareState = React.useCallback((): CompatibilityShareState => {
    return {
      mode,
      rackSeriesId,
      ...(rackModelSlug !== undefined ? { rackModelSlug } : {}),
      ...(mode === "diff" && !rightCustom.enabled ? { compareSeriesId } : {}),
      ...(mode === "discover" && inspectedAttachmentSlug !== undefined
        ? { attachmentSlug: inspectedAttachmentSlug }
        : {}),
      ...(categories.length > 0 ? { categories } : {}),
      ...(mountTypes.length > 0 ? { mountTypes } : {}),
      ...(region !== undefined ? { region } : {}),
      acceptShim,
      acceptAdapter,
      compatibleOnly,
      unitSystem: units.unitSystem,
      ...(mode === "diff" && rightCustom.enabled
        ? {
            customTubeFrontMm: rightCustom.tubeFrontMm,
            customTubeSideMm: rightCustom.tubeSideMm,
            customHoleDiameterMm: rightCustom.holeDiameterMm,
            customHoleSpacingMm: rightCustom.holeSpacingMm,
          }
        : {}),
    };
  }, [
    mode,
    rackSeriesId,
    rackModelSlug,
    compareSeriesId,
    inspectedAttachmentSlug,
    categories,
    mountTypes,
    region,
    acceptShim,
    acceptAdapter,
    compatibleOnly,
    units.unitSystem,
    rightCustom,
  ]);

  // Bidirectional URL Query String sync
  React.useEffect(() => {
    if (!hydratedFromUrl || typeof window === "undefined") {
      return;
    }
    const qs = encodeCompatibilityQuery(buildShareState());
    const nextUrl = `${window.location.pathname}${qs.length > 0 ? `?${qs}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [hydratedFromUrl, buildShareState]);

  const selectedSeries = getSeriesById(rackSeriesId) ?? fallbackPrimary;
  const compareSeries = getSeriesById(compareSeriesId) ?? fallbackCompare;
  const selectedModel = React.useMemo(() => {
    if (selectedSeries === undefined) {
      return undefined;
    }
    if (rackModelSlug !== undefined) {
      const explicit = getModelBySlug(rackModelSlug);
      if (explicit !== undefined && explicit.series_id === selectedSeries.id) {
        return explicit;
      }
    }
    return resolveDefaultSeriesModel(selectedSeries, getModelsBySeries(selectedSeries.id));
  }, [selectedSeries, rackModelSlug]);

  if (selectedSeries === undefined || compareSeries === undefined) {
    return null;
  }

  const getCurrentShareUrl = (): string => {
    const qs = encodeCompatibilityQuery(buildShareState());
    if (typeof window !== "undefined") {
      return `${window.location.origin}${window.location.pathname}${qs.length > 0 ? `?${qs}` : ""}`;
    }
    return `https://powerrackwiki.com${translator.path("/compatibility/")}${qs.length > 0 ? `?${qs}` : ""}`;
  };

  const copyText = async (text: string, kind: "link" | "markdown") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedState(kind);
    window.setTimeout(() => {
      setCopiedState((prev) => (prev === kind ? null : prev));
    }, 2000);
  };

  const handleCopyMarkdown = () => {
    const shareUrl = getCurrentShareUrl();
    if (mode === "diff" && latestDiffRef.current !== null) {
      const md = buildDiffRedditMarkdown(latestDiffRef.current, units.unitSystem, shareUrl);
      void copyText(md, "markdown");
      return;
    }

    const brandsBySlug = new Map(getAllBrands().map((brand) => [brand.slug, brand]));
    const md = buildDiscoverRedditMarkdown({
      rackSeries: selectedSeries,
      rackModel: selectedModel,
      rackBrand: getBrandBySlug(selectedSeries.brand_slug),
      attachments: getAllAttachments(),
      brandsBySlug,
      overrides: getAllCompatibilityOverrides(),
      filter: {
        ...(categories.length > 0 ? { categories } : {}),
        ...(mountTypes.length > 0 ? { mountTypes } : {}),
        ...(region !== undefined ? { region } : {}),
        acceptShim,
        acceptAdapter,
        compatibleOnly,
        ...(searchQuery.trim().length > 0 ? { searchQuery: searchQuery.trim() } : {}),
      },
      inspectedAttachmentSlug,
      unitSystem: units.unitSystem,
      shareUrl,
    });
    void copyText(md, "markdown");
  };

  const handleSelectSeries = (nextSeriesId: string) => {
    setRackSeriesId(nextSeriesId);
    setRackModelSlug(getRepresentativeSlugForSeries(nextSeriesId));
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Corrupted / out-of-range URL recovery warning banner */}
      {urlWarningOpen ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-status-l2-stroke/60 bg-status-l2-bg px-4 py-2.5 text-sm text-status-l2-fg"
        >
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
            <span>{copy.invalidUrlBanner}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={copy.dismissLabel}
            onClick={() => setUrlWarningOpen(false)}
          >
            <XIcon className="size-4" />
          </Button>
        </div>
      ) : null}

      {/* Clean airy header + Centered Mode Switch + Share Controls (Zero Ads / Zero Affiliate Links) */}
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h1 className="font-heading text-2xl leading-8 font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
              {translator.t("compat.title")}
            </h1>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyText(getCurrentShareUrl(), "link")}
            >
              {copiedState === "link" ? (
                <CheckIcon className="size-3.5 text-status-l1-fg" aria-hidden="true" />
              ) : (
                <CopyIcon className="size-3.5" aria-hidden="true" />
              )}
              <span>{copiedState === "link" ? copy.copiedFeedback : copy.copyShareLink}</span>
            </Button>

            <Button type="button" variant="outline" size="sm" onClick={handleCopyMarkdown}>
              {copiedState === "markdown" ? (
                <CheckIcon className="size-3.5 text-status-l1-fg" aria-hidden="true" />
              ) : (
                <FileCode2Icon className="size-3.5" aria-hidden="true" />
              )}
              <span>{copiedState === "markdown" ? copy.copiedFeedback : copy.copyRedditMd}</span>
            </Button>
          </div>
        </div>

        <div className="flex justify-center">
          <SegmentedControl<CompatibilityToolMode>
            value={mode}
            onValueChange={setMode}
            ariaLabel={copy.modeSwitchAria}
            stackOnMobile
            options={[
              { value: "discover", label: translator.t("compat.mode.discover") },
              { value: "diff", label: translator.t("compat.mode.diff") },
            ]}
          />
        </div>
      </div>

      {mode === "discover" ? (
        <DiscoverPanel
          locale={locale}
          copy={copy}
          selectedSeries={selectedSeries}
          selectedModel={selectedModel}
          inspectedAttachmentSlug={inspectedAttachmentSlug}
          searchQuery={searchQuery}
          selectedCategories={categories}
          selectedMountTypes={mountTypes}
          selectedRegion={region}
          acceptShim={acceptShim}
          acceptAdapter={acceptAdapter}
          compatibleOnly={compatibleOnly}
          onSelectSeries={handleSelectSeries}
          onSelectModel={setRackModelSlug}
          onSelectInspectAttachment={setInspectedAttachmentSlug}
          onSearchQueryChange={setSearchQuery}
          onToggleCategory={(category) =>
            setCategories((prev) =>
              prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category],
            )
          }
          onClearCategories={() => setCategories([])}
          onToggleMountType={(mt) =>
            setMountTypes((prev) => (prev.includes(mt) ? prev.filter((item) => item !== mt) : [...prev, mt]))
          }
          onSelectRegion={setRegion}
          onToggleAcceptShim={() => setAcceptShim((prev) => !prev)}
          onToggleAcceptAdapter={() => setAcceptAdapter((prev) => !prev)}
          onToggleCompatibleOnly={() => setCompatibleOnly((prev) => !prev)}
          onResetFilters={() => {
            setSearchQuery("");
            setCategories([]);
            setMountTypes([]);
            setRegion(undefined);
            setAcceptShim(true);
            setAcceptAdapter(true);
            setCompatibleOnly(false);
          }}
        />
      ) : (
        <DiffPanel
          locale={locale}
          copy={copy}
          leftSeries={selectedSeries}
          rightSeries={compareSeries}
          rightCustom={rightCustom}
          onSelectLeftSeries={handleSelectSeries}
          onSelectRightSeries={setCompareSeriesId}
          onSwapSides={() => {
            setRackSeriesId(compareSeries.id);
            setCompareSeriesId(selectedSeries.id);
            setRackModelSlug(getRepresentativeSlugForSeries(compareSeries.id));
          }}
          onUpdateRightCustom={setRightCustom}
          onDiffComputed={(nextDiff) => {
            latestDiffRef.current = nextDiff;
          }}
        />
      )}
    </div>
  );
}
