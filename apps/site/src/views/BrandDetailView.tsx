import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import {
  formatBrandProductName,
  getDefaultUnitSystem,
  type Brand,
  type Locale,
  type RackVariant,
  type UnitSystem,
} from "@powerrack/catalog";

import {
  BrandLogoTile,
  getCatalogCopy,
  hasRealProductImage,
  ProductCard,
  resolveBrandMarks,
  resolveProductImage,
} from "@/components/catalog";
import { AlternativesCard } from "@/components/catalog/AlternativesCard";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import {
  getAttachmentsByBrand,
  getGenerationDiffsByBrand,
  getLocalizedBrandSummary,
  getModelsByBrand,
  getSeriesByBrand,
  getVariantsByModel,
} from "@/lib/data";
import { formatHeightDimension, formatHoleSize, formatMsrp, formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface BrandDetailViewProps {
  readonly locale: Locale;
  readonly brand: Brand;
}

const BRAND_UI: Record<
  Locale,
  { readonly compare: string; readonly pinPrefix: string; readonly badgeTrue3x3: string }
> = {
  en: { compare: "Compare", pinPrefix: "Pin", badgeTrue3x3: 'True 3×3"' },
  de: { compare: "Vergleichen", pinPrefix: "Bolzen", badgeTrue3x3: 'Echt 3×3"' },
  fr: { compare: "Comparer", pinPrefix: "Axe", badgeTrue3x3: 'Vrai 3×3"' },
  es: { compare: "Comparar", pinPrefix: "Pin", badgeTrue3x3: '3×3" Real' },
  ja: { compare: "比較", pinPrefix: "ピン", badgeTrue3x3: '真 3×3"' },
  zh: { compare: "对比", pinPrefix: "插销", badgeTrue3x3: '真美制 3×3"' },
};

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function formatRackHeights(variants: readonly RackVariant[], unitSystem: UnitSystem): string | undefined {
  if (variants.length === 0) return undefined;
  const uniqueHeights = [...new Set(variants.map((v) => v.height_mm))].sort((a, b) => a - b);
  if (uniqueHeights.length === 1) {
    return formatHeightDimension(uniqueHeights[0]!, unitSystem, { compact: true });
  }
  return `${formatHeightDimension(uniqueHeights[0]!, unitSystem, { compact: true })} / ${formatHeightDimension(uniqueHeights[uniqueHeights.length - 1]!, unitSystem, { compact: true })}`;
}

export function BrandDetailView({ locale, brand }: BrandDetailViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);
  const ui = BRAND_UI[locale];
  const unitSystem = getDefaultUnitSystem(locale);

  const seriesList = getSeriesByBrand(brand.slug);
  const models = [...getModelsByBrand(brand.slug)].sort(
    (a, b) => (hasRealProductImage(b) ? 1 : 0) - (hasRealProductImage(a) ? 1 : 0) || a.name.localeCompare(b.name),
  );
  const attachments = [...getAttachmentsByBrand(brand.slug)].sort(
    (a, b) => (hasRealProductImage(b) ? 1 : 0) - (hasRealProductImage(a) ? 1 : 0) || a.name.localeCompare(b.name),
  );
  const genDiffs = getGenerationDiffsByBrand(brand.slug);
  const seriesById = new Map(seriesList.map((s) => [s.id, s]));
  const countryName = copy.countriesMap[brand.country_code] ?? brand.country_code;
  const { logoMark, iconMark } = resolveBrandMarks(brand);
  const domain = extractDomain(brand.website_url);

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.brands, routePath: "/brands/" },
    { name: brand.name, routePath: `/brands/${brand.slug}/` },
  ];

  const localizedSummary = getLocalizedBrandSummary(brand, locale);

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      {/* Header with BrandLogoTile (logo wordmark or 56px BrandAvatar fallback) */}
      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <BrandLogoTile name={brand.name} logo={logoMark} icon={iconMark} />
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="font-heading text-[26px] leading-[32px] font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
                {brand.name}
              </h1>
              <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
                <Link
                  href={translator.path(`/countries/${brand.country_code.toLowerCase()}/`)}
                  className="hover:text-foreground hover:underline"
                >
                  {countryName}
                </Link>
                <span>·</span>
                <a
                  href={brand.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-w-0 items-center gap-1 break-all underline underline-offset-2 hover:text-foreground"
                >
                  <span className="break-all">{domain}</span>
                  <ExternalLinkIcon className="size-3.5 shrink-0" aria-hidden="true" />
                </a>
                <span>·</span>
                <span>{brand.default_unit_system === "metric" ? copy.common.metric : copy.common.imperial}</span>
              </p>
            </div>
          </div>
        </header>

        {localizedSummary !== undefined ? (
          <p className="mt-4 max-w-3xl text-[15px] leading-6 text-muted-foreground">{localizedSummary}</p>
        ) : null}
      </div>

      {/* Real-Photo ProductCard Grid for Racks */}
      {models.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-heading text-xl font-semibold text-foreground md:text-[22px] tabular-nums">
            {copy.common.racks} ({String(models.length)})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
            {models.map((model, idx) => {
              const series = seriesById.get(model.series_id);
              const variants = getVariantsByModel(model.slug);
              const price = formatMsrpRange(variants, locale);
              const heightFallback = formatRackHeights(variants, unitSystem);
              const tubeSpec = series
                ? `${String(series.tube_front_mm)} mm · ${formatHoleSize(series.hole_diameter_mm, unitSystem)}`
                : undefined;
              const badge = series
                ? Math.abs(series.tube_front_mm - 76.2) <= 0.4
                  ? ui.badgeTrue3x3
                  : Math.abs(series.tube_front_mm - 75) <= 0.6
                    ? "75 mm"
                    : `${String(series.tube_front_mm)} mm`
                : undefined;

              return (
                <ProductCard
                  key={model.slug}
                  href={translator.path(`/racks/${model.slug}/`)}
                  title={model.name}
                  ariaLabel={formatBrandProductName(brand.name, model.name)}
                  headlineSpec={tubeSpec}
                  subtitle={`${brand.name} · ${copy.structureTypes[model.structure_type]}`}
                  emphasis={price ?? heightFallback}
                  image={resolveProductImage(model)}
                  fallbackKind="rack"
                  fallbackStructureType={model.structure_type}
                  badge={badge}
                  compareHref={translator.path(`/compare/?items=${encodeURIComponent(model.slug)}`)}
                  compareLabel={`${ui.compare} ${model.name}`}
                  priority={idx < 5}
                />
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Real-Photo ProductCard Grid for Attachments */}
      {attachments.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-heading text-xl font-semibold text-foreground md:text-[22px] tabular-nums">
            {copy.common.attachments} ({String(attachments.length)})
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
            {attachments.map((att) => {
              const price = formatMsrp(att.msrp_cents, att.currency, locale);
              const pinSpec =
                att.pin_diameter_mm !== null
                  ? `${ui.pinPrefix} ${formatHoleSize(att.pin_diameter_mm, unitSystem)}`
                  : undefined;
              const tubeFallback =
                att.target_tube_front_mm !== null && att.target_tube_side_mm !== null
                  ? `${String(att.target_tube_front_mm)}×${String(att.target_tube_side_mm)} mm`
                  : undefined;

              return (
                <ProductCard
                  key={att.slug}
                  href={translator.path(`/attachments/${att.slug}/`)}
                  title={att.name}
                  ariaLabel={formatBrandProductName(brand.name, att.name)}
                  headlineSpec={pinSpec}
                  subtitle={`${brand.name} · ${copy.attachmentCategories[att.category]}`}
                  emphasis={price ?? tubeFallback}
                  image={resolveProductImage(att)}
                  fallbackKind="attachment"
                  fallbackAttachmentCategory={att.category}
                  badge={att.target_tube_front_mm !== null ? `${String(att.target_tube_front_mm)} mm` : undefined}
                />
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Upright Series Specification Matrix */}
      {seriesList.length > 0 ? (
        <Card className="overflow-hidden rounded-2xl border-border py-0 shadow-none">
          <CardHeader className="border-b border-border px-4 py-3.5 sm:px-6">
            <CardTitle className="font-heading text-base leading-6 font-semibold sm:text-lg">
              {copy.spec.groupPhysical}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/35">
                  <TableHead className="pl-4 sm:pl-6">{copy.common.racks}</TableHead>
                  <TableHead>{copy.spec.tubeCrossSection}</TableHead>
                  <TableHead>{copy.spec.holeDiameter}</TableHead>
                  <TableHead>{copy.spec.holeSpacingMain}</TableHead>
                  <TableHead className="pr-4 sm:pr-6">{copy.spec.holeFaces}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {seriesList.map((series) => (
                  <TableRow key={series.id}>
                    <TableCell className="pl-4 font-medium text-foreground sm:pl-6">
                      {series.name}{" "}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">({series.generation})</span>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {String(series.tube_front_mm)}×{String(series.tube_side_mm)} mm
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {String(series.hole_diameter_mm)} mm ({series.hole_diameter_nominal})
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {String(series.hole_spacing_main_mm)} mm
                      {series.hole_spacing_bench_mm !== null ? ` / ${String(series.hole_spacing_bench_mm)} mm` : ""}
                    </TableCell>
                    <TableCell className="pr-4 text-xs sm:pr-6">
                      {series.hole_faces === 4 ? copy.common.fourSidedHoles : copy.common.twoSidedHoles}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      {/* Generation diffs if any */}
      {genDiffs.length > 0 ? (
        <Card className="overflow-hidden rounded-2xl border-status-warn-stroke/60 py-0 shadow-none">
          <CardHeader className="border-b border-border bg-status-warn-bg/50 px-4 py-3.5 sm:px-6">
            <CardTitle className="font-heading text-base font-semibold text-status-warn-fg">
              {copy.detail.generationDiffTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-4 sm:p-6">
            {genDiffs.map((diff) => (
              <div key={`${diff.previous_series_id}-${diff.current_series_id}`} className="space-y-1.5 text-sm">
                <p className="font-semibold text-foreground">
                  {diff.previous_generation} → {diff.current_generation}
                </p>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {diff.changes.map((c) => {
                    const genFieldLabel: Record<string, string> = {
                      tube_size_mm: copy.spec.tubeCrossSection,
                      tube_front_mm: `${copy.spec.tubeCrossSection} (Front)`,
                      tube_side_mm: `${copy.spec.tubeCrossSection} (Side)`,
                      hole_diameter_mm: copy.spec.holeDiameter,
                      hole_spacing_main_mm: copy.spec.holeSpacingMain,
                      hole_spacing_bench_mm: copy.spec.holeSpacingBench,
                      hole_faces: copy.spec.holeFaces,
                      keyhole_slots: copy.spec.keyholeSlots,
                      has_keyhole_slots: copy.spec.keyholeSlots,
                      steel_gauge: copy.spec.steelGauge,
                      hardware_bolt_size: copy.spec.hardwareBolt,
                    };
                    return (
                      <li key={c.field} className="tabular-nums">
                        <span className="font-medium text-foreground">{genFieldLabel[c.field] ?? c.field}</span>:{" "}
                        <span className="font-mono">{c.previous}</span> →{" "}
                        <strong className="font-mono text-foreground">{c.current}</strong>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Non-affiliate brand same-spec alternatives & universal compatible attachments (P1-9) */}
      {!brand.has_affiliate && seriesList[0] !== undefined ? (
        <AlternativesCard locale={locale} targetBrand={brand} targetSeries={seriesList[0]} />
      ) : null}
    </div>
  );
}
