import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import type { Brand, Locale } from "@powerrack/catalog";

import { getCatalogCopy, RackVisualPlaceholder } from "@/components/catalog";
import {
  Badge,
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
  getModelsByBrand,
  getSeriesByBrand,
  getVariantsByModel,
} from "@/lib/data";
import { formatMsrp, formatMsrpRange } from "@/lib/format";
import { getTranslator } from "@/lib/i18n";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

import { JsonLd, WikiBreadcrumbs } from "./JsonLd";

export interface BrandDetailViewProps {
  readonly locale: Locale;
  readonly brand: Brand;
}

export function BrandDetailView({ locale, brand }: BrandDetailViewProps) {
  const translator = getTranslator(locale);
  const copy = getCatalogCopy(locale);

  const seriesList = getSeriesByBrand(brand.slug);
  const models = getModelsByBrand(brand.slug);
  const attachments = getAttachmentsByBrand(brand.slug);
  const genDiffs = getGenerationDiffsByBrand(brand.slug);
  const seriesById = new Map(seriesList.map((s) => [s.id, s]));
  const countryName = copy.countriesMap[brand.country_code] ?? brand.country_code;

  const breadcrumbs = [
    { name: copy.common.home, routePath: "/" },
    { name: copy.common.brands, routePath: "/brands/" },
    { name: brand.name, routePath: `/brands/${brand.slug}/` },
  ];

  return (
    <div className="space-y-8">
      <JsonLd data={buildBreadcrumbJsonLd(locale, breadcrumbs)} />

      <div>
        <WikiBreadcrumbs locale={locale} items={breadcrumbs} />
        <Card className="py-5">
          <CardContent className="space-y-3 px-4 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={translator.path(`/countries/${brand.country_code.toLowerCase()}/`)}
                    className="text-xs font-semibold text-brand hover:underline"
                  >
                    {countryName} ({brand.country_code})
                  </Link>
                  <Badge variant={brand.default_unit_system === "metric" ? "dimension" : "secondary"}>
                    {brand.default_unit_system === "metric" ? copy.common.metric : copy.common.imperial}
                  </Badge>
                  {brand.regions.map((reg) => (
                    <Badge key={reg} variant="outline" className="text-[11px]">
                      {reg}
                    </Badge>
                  ))}
                </div>
                <h1 className="text-[28px] leading-[34px] font-bold tracking-tight text-foreground">{brand.name}</h1>
              </div>

              <a
                href={brand.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
              >
                <span>{copy.common.officialSite}</span>
                <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
              </a>
            </div>

            {brand.summary !== undefined ? (
              <p className="max-w-3xl text-base leading-[26px] text-muted-foreground">{brand.summary}</p>
            ) : null}

            <p className="text-xs text-muted-foreground tabular-nums">
              {String(seriesList.length)} {copy.common.seriesCount} · {String(models.length)} {copy.common.modelsCount}{" "}
              · {String(attachments.length)} {copy.common.attachmentsCount} · {copy.common.verifiedOn}:{" "}
              {translator.formatDate(brand.last_verified_at)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Upright Series Specification Matrix */}
      <Card className="overflow-hidden py-0">
        <CardHeader className="border-b border-border bg-secondary/35 px-4 py-3 sm:px-5">
          <CardTitle className="text-lg leading-6 font-semibold">{copy.spec.groupPhysical}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4 sm:pl-5">{copy.common.racks}</TableHead>
                <TableHead>{copy.spec.tubeCrossSection}</TableHead>
                <TableHead>{copy.spec.holeDiameter}</TableHead>
                <TableHead>{copy.spec.holeSpacingMain}</TableHead>
                <TableHead className="pr-4 sm:pr-5">{copy.spec.holeFaces}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {seriesList.map((series) => (
                <TableRow key={series.id}>
                  <TableCell className="pl-4 font-semibold text-foreground sm:pl-5">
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
                  <TableCell className="pr-4 text-xs sm:pr-5">
                    {series.hole_faces === 4 ? copy.common.fourSidedHoles : copy.common.twoSidedHoles}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Generation diffs if any */}
      {genDiffs.length > 0 ? (
        <Card className="overflow-hidden border-status-warn-stroke/60 py-0">
          <CardHeader className="border-b border-border bg-status-warn-bg/50 px-4 py-3 sm:px-5">
            <CardTitle className="text-base font-semibold text-status-warn-fg">
              {copy.detail.generationDiffTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-4 sm:p-5">
            {genDiffs.map((diff) => (
              <div key={`${diff.previous_series_id}-${diff.current_series_id}`} className="space-y-1.5 text-sm">
                <p className="font-semibold text-foreground">
                  {diff.previous_generation} → {diff.current_generation}
                </p>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {diff.changes.map((c) => (
                    <li key={c.field} className="font-mono tabular-nums">
                      {c.field}: {c.previous} → <strong className="text-foreground">{c.current}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Models Grid */}
      {models.length > 0 ? (
        <section className="space-y-3.5">
          <h2 className="text-[22px] leading-7 font-bold text-foreground">
            {brand.name} {copy.common.racks} ({String(models.length)})
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {models.map((model) => {
              const series = seriesById.get(model.series_id);
              const variants = getVariantsByModel(model.slug);
              const price = formatMsrpRange(variants, locale);
              return (
                <Link key={model.slug} href={translator.path(`/racks/${model.slug}/`)} className="group block">
                  <Card className="h-full overflow-hidden py-0 transition-colors group-hover:border-foreground">
                    <div className="p-4">
                      <RackVisualPlaceholder
                        kind="rack"
                        structureType={model.structure_type}
                        imagePublicPath={model.image_public_path}
                        imageAlt={model.image_alt ?? model.name}
                        dimensionTag={
                          series !== undefined
                            ? `${String(series.tube_front_mm)}×${String(series.tube_side_mm)} mm`
                            : undefined
                        }
                      />
                      <p className="mt-3 text-xs text-muted-foreground">{copy.structureTypes[model.structure_type]}</p>
                      <h3 className="mt-0.5 line-clamp-2 text-[15px] leading-[22px] font-semibold text-foreground group-hover:underline">
                        {model.name}
                      </h3>
                      <p className="mt-2 text-sm font-bold text-foreground tabular-nums">
                        {price ?? copy.variants.msrpNotListed}
                      </p>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Attachments Grid */}
      {attachments.length > 0 ? (
        <section className="space-y-3.5">
          <h2 className="text-[22px] leading-7 font-bold text-foreground">
            {brand.name} {copy.common.attachments} ({String(attachments.length)})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {attachments.map((att) => (
              <Link key={att.slug} href={translator.path(`/attachments/${att.slug}/`)} className="group block">
                <Card className="h-full py-3.5 transition-colors group-hover:border-foreground">
                  <CardContent className="flex items-start justify-between gap-2 px-4">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">{copy.attachmentCategories[att.category]}</p>
                      <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold text-foreground group-hover:underline">
                        {att.name}
                      </h3>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                        {att.pin_diameter_mm !== null
                          ? `Ø ${String(att.pin_diameter_mm)} mm`
                          : copy.mountTypes[att.mount_type]}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-foreground tabular-nums">
                      {formatMsrp(att.msrp_cents, att.currency, locale) ?? "—"}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
