import { describe, expect, it } from "vitest";
import { LOCALES } from "@powerrack/catalog";
import { createSpaceSimulationInput, evaluateSpaceClearances } from "@powerrack/rack-core";

import { getModelBySlug, getVariantsByModel } from "../../lib/catalog-data";

import { getSpaceSimulatorCopy } from "./copy";
import { buildSpaceQuickFixes, extractRackDimensionsFromCatalog, getVariantEffectiveDepthMm } from "./workbench-logic";

describe("space simulator workbench logic & P1-11 / P2-4 regressions", () => {
  it("P1-11: uses real footprint_depth_mm over upright depth_mm when loading catalog racks", () => {
    const rm6 = getModelBySlug("rogue-rm-6");
    expect(rm6).toBeDefined();
    if (rm6 === undefined) return;

    const variants = getVariantsByModel(rm6.slug);
    const variantWithFootprint = variants.find(
      (v) => v.footprint_depth_mm !== null && v.footprint_depth_mm !== undefined && v.footprint_depth_mm > v.depth_mm,
    );
    expect(variantWithFootprint).toBeDefined();
    if (variantWithFootprint === undefined) return;

    expect(getVariantEffectiveDepthMm(variantWithFootprint)).toBe(variantWithFootprint.footprint_depth_mm);
    const dims = extractRackDimensionsFromCatalog(rm6, variants, variantWithFootprint.id);
    // RM-6 footprint depth is ~80"-90" (2032-2286mm), far larger than upright depth 30"-43"
    expect(dims.rackDepthIn).toBeGreaterThan(75);
  });

  it("P1-11: generates actionable room-depth quick fixes when room depth is exceeded or tight", () => {
    const overflowSim = createSpaceSimulationInput({
      roomDepthIn: 84,
      rackBackWallGapIn: 18,
      cableRearDepthIn: 16,
      rackDepthIn: 60,
    });
    const overflowEval = evaluateSpaceClearances(overflowSim);
    const copy = getSpaceSimulatorCopy("zh", "metric");
    const fixes = buildSpaceQuickFixes(overflowSim, overflowEval, copy);

    expect(overflowEval.checks.roomDepth.status).toBe("danger");
    expect(fixes.roomDepth.map((f) => f.id)).toContain("reduce-wall-gap");
    expect(fixes.roomDepth.map((f) => f.id)).toContain("use-24-depth");
  });

  it("P2-4 & P0-6: metric space copy across all 6 locales contains zero hardcoded inches or pounds", () => {
    for (const locale of LOCALES) {
      const metricCopy = getSpaceSimulatorCopy(locale, "metric");
      const allUnitStrings = [
        ...Object.values(metricCopy.recommendations),
        ...Object.values(metricCopy.quickFix),
        ...Object.values(metricCopy.barbellPresets),
        ...Object.values(metricCopy.platePresets),
        ...Object.values(metricCopy.pullupMounts),
        metricCopy.checks.incline_bench,
      ];
      for (const text of allUnitStrings) {
        expect(text, `Locale ${locale} metric string leaked inch mark: ${text}`).not.toContain('"');
        expect(text, `Locale ${locale} metric string leaked lb: ${text}`).not.toMatch(/\b\d+\s*lb\b/i);
      }
    }
  });
});
