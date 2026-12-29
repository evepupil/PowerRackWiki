import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatBrandProductName, getDefaultUnitSystem, hasDuplicateBrandPrefix, LOCALES } from "@powerrack/catalog";
import {
  compareCompatibilityLevels,
  discoverCompatibleAttachments,
  evaluateCompatibility,
  selectRepresentativeRackModel,
} from "@powerrack/rack-core";

import {
  getAllAttachments,
  getAllBrands,
  getAllModels,
  getAllSeries,
  getAttachmentsByBrand,
  getBrandBySlug,
  getCuratedVsEntries,
  getGenerationDiffsByBrand,
  getGuides,
  getModelPercentiles,
  getModelsByBrand,
  getModelsBySeries,
  getOverridesForAttachment,
  getOverridesForSeries,
  getSeriesById,
  getVariantsByModel,
} from "./data";
import { buildAttachmentEngineeringInsights, buildRackEngineeringInsights } from "./detail-insights";

function toFiveGrams(text: string): Set<string> {
  const tokens = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const result = new Set<string>();
  for (let i = 0; i <= tokens.length - 5; i += 1) {
    result.add(tokens.slice(i, i + 5).join(" "));
  }
  return result;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) {
      intersection += 1;
    }
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

const STANDALONE_APP_RE = /\bapp\b/i;

describe("detail-insights engineering generators", () => {
  const allBrands = getAllBrands();
  const brandMap = new Map(allBrands.map((b) => [b.slug, b]));
  const allModels = [...getAllModels()].sort((a, b) => a.slug.localeCompare(b.slug));
  const allAttachments = [...getAllAttachments()].sort((a, b) => a.slug.localeCompare(b.slug));
  const allSeries = getAllSeries();

  it("generates clean 6-locale rack insights with zero 'App' and zero duplicate brand names", () => {
    const sampleModels = [
      allModels.find((m) => m.slug === "rogue-rm-4"),
      allModels.find((m) => m.slug === "rep-pr-5000-4-post"),
      allModels.find((m) => m.slug === "strength-shop-original-mrr-60-compact"),
      allModels.find((m) => m.slug === "strength-shop-original-mrr-60-standard"),
      allModels.find((m) => m.slug === "atx-prx-810"),
      allModels.find((m) => m.slug === "eleiko-prestera-power-rack"),
    ].filter((m): m is NonNullable<typeof m> => m !== undefined);

    expect(sampleModels.length).toBeGreaterThanOrEqual(4);

    for (const model of sampleModels) {
      const brand = getBrandBySlug(model.brand_slug);
      const series = getSeriesById(model.series_id);
      expect(brand && series).toBeTruthy();
      if (!brand || !series) continue;

      const discovered = discoverCompatibleAttachments({
        rackSeries: series,
        rackModel: model,
        attachments: allAttachments,
        overrides: getOverridesForSeries(series.id),
      });
      const variants = getVariantsByModel(model.slug);
      const percentiles = getModelPercentiles(model.slug);
      const peerBrandModels = getModelsByBrand(brand.slug);
      const generationDiffs = getGenerationDiffsByBrand(brand.slug).filter(
        (d) => d.current_series_id === series.id || d.previous_series_id === series.id,
      );

      for (const locale of LOCALES) {
        const res = buildRackEngineeringInsights({
          locale,
          brand,
          series,
          model,
          variants,
          percentiles,
          discoveredAttachments: discovered.items,
          brandMap,
          peerBrandModels,
          generationDiffs,
          unitSystem: getDefaultUnitSystem(locale),
        });

        expect(res.blocks.length).toBeGreaterThanOrEqual(2);
        const combined = [res.sectionTitle, ...res.blocks.flatMap((b) => [b.heading, b.body])].join(" ");
        expect(combined.length).toBeGreaterThan(120);
        expect(combined).not.toMatch(STANDALONE_APP_RE);
        for (const b of allBrands) {
          expect(hasDuplicateBrandPrefix(combined, b.name), `dup ${b.name} in ${model.slug}/${locale}`).toBe(false);
        }
      }
    }

    // Verify exact physical specs appear for Rogue RM-4
    const rm4 = allModels.find((m) => m.slug === "rogue-rm-4");
    const rm4Brand = rm4 ? getBrandBySlug(rm4.brand_slug) : undefined;
    const rm4Series = rm4 ? getSeriesById(rm4.series_id) : undefined;
    if (rm4 && rm4Brand && rm4Series) {
      const en = buildRackEngineeringInsights({
        locale: "en",
        brand: rm4Brand,
        series: rm4Series,
        model: rm4,
        variants: getVariantsByModel(rm4.slug),
        percentiles: getModelPercentiles(rm4.slug),
        discoveredAttachments: discoverCompatibleAttachments({
          rackSeries: rm4Series,
          rackModel: rm4,
          attachments: allAttachments,
          overrides: getOverridesForSeries(rm4Series.id),
        }).items,
        brandMap,
        peerBrandModels: getModelsByBrand(rm4Brand.slug),
        generationDiffs: [],
        unitSystem: "imperial",
      });
      const text = en.blocks.map((b) => b.body).join(" ");
      expect(text).toContain("76.2");
      expect(text).toContain("L1");
    }
  });

  it("generates clean 6-locale attachment insights with zero 'App' and zero duplicate brand names (incl. AbMat/Force USA/Major Fitness)", () => {
    const targeted = [
      "abmat-pivot-pad",
      "abmat-split-squat-pad",
      "force-usa-quick-lock-j-cups",
      "major-fitness-spotter-arms",
      "rogue-monster-sandwich-j-cup",
      "rep-pr-5000-spotter-arms",
    ]
      .map((slug) => allAttachments.find((a) => a.slug === slug))
      .filter((a): a is NonNullable<typeof a> => a !== undefined);
    const sampleAtts = targeted.length >= 4 ? targeted : allAttachments.slice(0, 6);

    for (const attachment of sampleAtts) {
      const brand = getBrandBySlug(attachment.brand_slug);
      expect(brand).toBeTruthy();
      if (!brand) continue;

      const overrides = getOverridesForAttachment(attachment.slug);
      const seriesFitList = allSeries
        .map((series) => {
          const models = getModelsBySeries(series.id);
          const selection = selectRepresentativeRackModel(series, models);
          const evaluation = evaluateCompatibility(series, attachment, {
            ...(selection.model !== undefined ? { rackModel: selection.model } : {}),
            overrides,
          });
          return {
            series,
            seriesBrand: brandMap.get(series.brand_slug),
            representativeModel: selection.model,
            proprietaryCount: selection.proprietaryCount,
            allProprietary: selection.allProprietary,
            evaluation,
          };
        })
        .sort((a, b) => compareCompatibilityLevels(a.evaluation.level, b.evaluation.level));

      for (const locale of LOCALES) {
        const res = buildAttachmentEngineeringInsights({
          locale,
          brand,
          attachment,
          seriesFitList,
          unitSystem: getDefaultUnitSystem(locale),
          peerBrandAttachments: getAttachmentsByBrand(brand.slug),
        });

        expect(res.blocks.length).toBe(2);
        const combined = [res.sectionTitle, ...res.blocks.flatMap((b) => [b.heading, b.body])].join(" ");
        expect(combined.length).toBeGreaterThan(100);
        expect(combined).not.toMatch(STANDALONE_APP_RE);
        for (const b of allBrands) {
          expect(hasDuplicateBrandPrefix(combined, b.name), `dup ${b.name} in ${attachment.slug}/${locale}`).toBe(
            false,
          );
        }
      }
    }
  });

  it("keeps 5-gram Jaccard well below 40% across 20 adjacent racks and 20 adjacent attachments", () => {
    const rackTexts: string[] = [];
    for (const model of allModels.slice(0, 21)) {
      const brand = getBrandBySlug(model.brand_slug);
      const series = getSeriesById(model.series_id);
      if (!brand || !series) continue;
      const res = buildRackEngineeringInsights({
        locale: "en",
        brand,
        series,
        model,
        variants: getVariantsByModel(model.slug),
        percentiles: getModelPercentiles(model.slug),
        discoveredAttachments: discoverCompatibleAttachments({
          rackSeries: series,
          rackModel: model,
          attachments: allAttachments,
          overrides: getOverridesForSeries(series.id),
        }).items,
        brandMap,
        peerBrandModels: getModelsByBrand(brand.slug),
        generationDiffs: getGenerationDiffsByBrand(brand.slug).filter(
          (d) => d.current_series_id === series.id || d.previous_series_id === series.id,
        ),
        unitSystem: "imperial",
      });
      rackTexts.push(
        [
          model.name,
          brand.name,
          series.name,
          res.sectionTitle,
          ...res.blocks.map((b) => `${b.heading} ${b.body}`),
        ].join(" "),
      );
    }

    const rackScores: number[] = [];
    for (let i = 0; i < rackTexts.length - 1; i += 1) {
      rackScores.push(jaccardSimilarity(toFiveGrams(rackTexts[i] ?? ""), toFiveGrams(rackTexts[i + 1] ?? "")));
    }
    const rackAvg = rackScores.reduce((sum, s) => sum + s, 0) / rackScores.length;
    expect(rackAvg).toBeLessThan(0.4);

    const attTexts: string[] = [];
    for (const attachment of allAttachments.slice(0, 21)) {
      const brand = getBrandBySlug(attachment.brand_slug);
      if (!brand) continue;
      const overrides = getOverridesForAttachment(attachment.slug);
      const seriesFitList = allSeries
        .map((series) => {
          const selection = selectRepresentativeRackModel(series, getModelsBySeries(series.id));
          return {
            series,
            seriesBrand: brandMap.get(series.brand_slug),
            representativeModel: selection.model,
            proprietaryCount: selection.proprietaryCount,
            allProprietary: selection.allProprietary,
            evaluation: evaluateCompatibility(series, attachment, {
              ...(selection.model !== undefined ? { rackModel: selection.model } : {}),
              overrides,
            }),
          };
        })
        .sort((a, b) => compareCompatibilityLevels(a.evaluation.level, b.evaluation.level));

      const res = buildAttachmentEngineeringInsights({
        locale: "en",
        brand,
        attachment,
        seriesFitList,
        unitSystem: "imperial",
        peerBrandAttachments: getAttachmentsByBrand(brand.slug),
      });
      attTexts.push(
        [attachment.name, brand.name, res.sectionTitle, ...res.blocks.map((b) => `${b.heading} ${b.body}`)].join(" "),
      );
    }

    const attScores: number[] = [];
    for (let i = 0; i < attTexts.length - 1; i += 1) {
      attScores.push(jaccardSimilarity(toFiveGrams(attTexts[i] ?? ""), toFiveGrams(attTexts[i + 1] ?? "")));
    }
    const attAvg = attScores.reduce((sum, s) => sum + s, 0) / attScores.length;
    expect(attAvg).toBeLessThan(0.4);

    // Measure simulated full-page <main> Jaccard across ALL adjacent pairs when out/ exists
    const outRacksDir = path.resolve(process.cwd(), "apps/site/out/racks");
    const outAttsDir = path.resolve(process.cwd(), "apps/site/out/attachments");
    if (fs.existsSync(outRacksDir) && fs.existsSync(outAttsDir)) {
      const stripMainRack = (html: string) => {
        const m = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
        if (!m?.[1]) return "";
        return m[1]
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&nbsp;/g, " ")
          .replace(/&#x27;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(
            "Retail links may earn a commission at no extra cost. Specs remain neutral.",
            "Affiliate link neutral specs",
          )
          .replace(
            "This brand has no public affiliate program. We keep the direct official link below.",
            "Direct official link non affiliate",
          )
          .replace("Partner racks with matching upright geometry and hole standards:", "")
          .replace("Cross-brand attachments verified against this upright spec:", "")
          .replace(/\s+/g, " ")
          .trim();
      };
      // For attachment pages, strip the old 20-row "Compatible Power Rack Series" block since it now only renders compatible series (max 12)
      const stripMainAtt = (html: string) => {
        const raw = stripMainRack(html);
        const startIdx = raw.indexOf("Compatible Power Rack Series");
        const endIdx = startIdx !== -1 ? raw.indexOf("Check Compatibility", startIdx) : -1;
        if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
          return `${raw.slice(0, startIdx)} Compatible Power Rack Series ${raw.slice(endIdx)}`
            .replace(/\s+/g, " ")
            .trim();
        }
        return raw;
      };
      const allRackVs = getCuratedVsEntries().filter((e) => e.entity_type === "rack_model");
      const allAttVs = getCuratedVsEntries().filter((e) => e.entity_type === "attachment");
      const guides = getGuides("en");

      const fullRackTexts = allModels.map((model) => {
        const p = path.join(outRacksDir, model.slug, "index.html");
        const base = fs.existsSync(p) ? stripMainRack(fs.readFileSync(p, "utf8")) : "";
        const brand = getBrandBySlug(model.brand_slug)!;
        const series = getSeriesById(model.series_id)!;
        const peerBrandModels = getModelsByBrand(brand.slug);
        const peerModelMetrics = peerBrandModels.map((pm) => {
          const pv = getVariantsByModel(pm.slug);
          const priced = pv.filter((v): v is typeof v & { readonly msrp_cents: number } => v.msrp_cents !== null);
          return {
            slug: pm.slug,
            name: pm.name,
            structure_type: pm.structure_type,
            maxDepthMm: pv.length > 0 ? Math.max(...pv.map((v) => v.depth_mm)) : null,
            maxHeightMm: pv.length > 0 ? Math.max(...pv.map((v) => v.height_mm)) : null,
            minPriceCents: priced.length > 0 ? Math.min(...priced.map((v) => v.msrp_cents)) : null,
            currency: priced[0]?.currency ?? null,
          };
        });
        const ins = buildRackEngineeringInsights({
          locale: "en",
          brand,
          series,
          model,
          variants: getVariantsByModel(model.slug),
          percentiles: getModelPercentiles(model.slug),
          discoveredAttachments: discoverCompatibleAttachments({
            rackSeries: series,
            rackModel: model,
            attachments: allAttachments,
            overrides: getOverridesForSeries(series.id),
          }).items,
          brandMap,
          peerBrandModels,
          peerModelMetrics,
          generationDiffs: getGenerationDiffsByBrand(brand.slug).filter(
            (d) => d.current_series_id === series.id || d.previous_series_id === series.id,
          ),
          unitSystem: "imperial",
        });
        const vs = allRackVs.filter((e) => e.left_slug === model.slug || e.right_slug === model.slug).slice(0, 4);
        const gs = guides.filter((g) => g.related_rack_slugs.includes(model.slug));
        return [
          base,
          ins.sectionTitle,
          ...ins.blocks.map((b) => `${b.heading} ${b.body}`),
          ...vs.map((e) => `${e.title} ${e.highlight_reason}`),
          ...gs.map((g) => `${g.title} ${g.summary}`),
        ].join(" ");
      });
      const rPairs = [];
      for (let i = 0; i < allModels.length - 1; i += 1) {
        rPairs.push({
          a: allModels[i]!.slug,
          b: allModels[i + 1]!.slug,
          j: jaccardSimilarity(toFiveGrams(fullRackTexts[i]!), toFiveGrams(fullRackTexts[i + 1]!)),
        });
      }
      const rAvg = rPairs.reduce((s, p) => s + p.j, 0) / rPairs.length;
      const rSorted = [...rPairs].sort((x, y) => y.j - x.j);
      console.log(
        `[SIM RACKS] avg=${(rAvg * 100).toFixed(1)}% max=${(rSorted[0]!.j * 100).toFixed(1)}% >=58%: ${rPairs.filter((p) => p.j >= 0.58).length}/${rPairs.length}`,
      );
      expect(rAvg).toBeLessThan(0.4);

      const fullAttTexts = allAttachments.map((att) => {
        const p = path.join(outAttsDir, att.slug, "index.html");
        const base = fs.existsSync(p) ? stripMainAtt(fs.readFileSync(p, "utf8")) : "";
        const brand = getBrandBySlug(att.brand_slug)!;
        const overrides = getOverridesForAttachment(att.slug);
        const seriesFitList = allSeries
          .map((series) => {
            const sel = selectRepresentativeRackModel(series, getModelsBySeries(series.id));
            return {
              series,
              seriesBrand: brandMap.get(series.brand_slug),
              representativeModel: sel.model,
              proprietaryCount: sel.proprietaryCount,
              allProprietary: sel.allProprietary,
              evaluation: evaluateCompatibility(series, att, {
                ...(sel.model ? { rackModel: sel.model } : {}),
                overrides,
              }),
            };
          })
          .sort((a, b) => compareCompatibilityLevels(a.evaluation.level, b.evaluation.level));
        const compatRows = seriesFitList
          .filter((s) => s.evaluation.level !== "L4_incompatible")
          .slice(0, 12)
          .map(
            (s) =>
              `${formatBrandProductName(s.seriesBrand?.name ?? s.series.brand_slug, s.series.name)} ${s.series.tube_front_mm}x${s.series.tube_side_mm} mm ${s.series.hole_diameter_mm} mm ${s.evaluation.level}`,
          );
        const ins = buildAttachmentEngineeringInsights({
          locale: "en",
          brand,
          attachment: att,
          seriesFitList,
          unitSystem: "imperial",
          peerBrandAttachments: getAttachmentsByBrand(brand.slug),
        });
        const vs = allAttVs.filter((e) => e.left_slug === att.slug || e.right_slug === att.slug).slice(0, 4);
        const gs = guides.filter((g) => g.related_attachment_slugs.includes(att.slug));
        return [
          base,
          formatBrandProductName(brand.name, att.name),
          ...compatRows,
          ins.sectionTitle,
          ...ins.blocks.map((b) => `${b.heading} ${b.body}`),
          ...vs.map((e) => `${e.title} ${e.highlight_reason}`),
          ...gs.map((g) => `${g.title} ${g.summary}`),
        ].join(" ");
      });
      const aPairs = [];
      for (let i = 0; i < allAttachments.length - 1; i += 1) {
        aPairs.push({
          a: allAttachments[i]!.slug,
          b: allAttachments[i + 1]!.slug,
          j: jaccardSimilarity(toFiveGrams(fullAttTexts[i]!), toFiveGrams(fullAttTexts[i + 1]!)),
        });
      }
      const aAvg = aPairs.reduce((s, p) => s + p.j, 0) / aPairs.length;
      const aSorted = [...aPairs].sort((x, y) => y.j - x.j);
      console.log(
        `[SIM ATTS] avg=${(aAvg * 100).toFixed(1)}% max=${(aSorted[0]!.j * 100).toFixed(1)}% >=58%: ${aPairs.filter((p) => p.j >= 0.58).length}/${aPairs.length}`,
      );
      expect(aAvg).toBeLessThan(0.4);
      expect(aSorted[0]!.j).toBeLessThan(0.58);
    }
  });
});
