import { describe, expect, it } from "vitest";
import { LOCALES } from "@powerrack/catalog";
import { discoverCompatibleAttachments, evaluateCompatibility } from "@powerrack/rack-core";

import {
  getAllAttachments,
  getAllBrands,
  getAllCompatibilityOverrides,
  getBrandBySlug,
  getModelsBySeries,
  getSeriesById,
} from "../../lib/catalog-data";

import { getCompatibilityCopy } from "./copy";
import {
  buildDiscoverRedditMarkdown,
  formatProbeGuidanceLines,
  formatSeriesDisplayLabel,
  formatSeriesOptionLabel,
  formatTubeCrossSectionClean,
  resolveActiveDiscoverItem,
  resolveDefaultSeriesModel,
} from "./workbench-logic";

describe("compatibility workbench logic & P0/P1 regressions", () => {
  it("P0-5: pre-selects a concrete representative model so crossmember spans, proprietary series, and model overrides activate on default load", () => {
    const rogueMonster = getSeriesById("rogue-monster");
    const forceUsaG = getSeriesById("force-usa-g-series");
    const repPr4000 = getSeriesById("rep-pr-4000");
    expect(rogueMonster && forceUsaG && repPr4000).toBeTruthy();
    if (!rogueMonster || !forceUsaG || !repPr4000) return;

    const rmDefault = resolveDefaultSeriesModel(rogueMonster, getModelsBySeries(rogueMonster.id));
    expect(rmDefault).toBeDefined();
    expect(rmDefault?.is_proprietary_frame).toBe(false);
    expect(rmDefault?.slug).not.toBe("rogue-fm-6-twin");

    // All-proprietary series picks its proprietary model so cross-brand attachments are blocked on default state
    const gDefault = resolveDefaultSeriesModel(forceUsaG, getModelsBySeries(forceUsaG.id));
    expect(gDefault?.is_proprietary_frame).toBe(true);
    const gDiscover = discoverCompatibleAttachments({
      rackSeries: forceUsaG,
      ...(gDefault !== undefined ? { rackModel: gDefault } : {}),
      attachments: getAllAttachments(),
      overrides: getAllCompatibilityOverrides(),
    });
    const crossBrandCompatibleOnG = gDiscover.items.filter(
      (item) => item.attachment.brand_slug !== "force-usa" && item.evaluation.level !== "L4_incompatible",
    );
    expect(crossBrandCompatibleOnG).toHaveLength(0);

    // 725mm narrow webbing safeties must be blocked on 1041mm wide REP PR-4000 default model
    const pr4000Default = resolveDefaultSeriesModel(repPr4000, getModelsBySeries(repPr4000.id));
    expect(pr4000Default?.inside_width_mm).not.toBeNull();
    const narrowWebbing = getAllAttachments().find((a) => a.slug === "strength-shop-riot-mrr-webbing-safeties-725");
    if (narrowWebbing !== undefined && pr4000Default !== undefined) {
      const evalNarrow = evaluateCompatibility(repPr4000, narrowWebbing, {
        rackModel: pr4000Default,
        overrides: getAllCompatibilityOverrides(),
      });
      expect(evalNarrow.level).toBe("L4_incompatible");
      expect(evalNarrow.reasonCode).toBe("span_width_mismatch");
    }
  });

  it("P1-5: falls back to the active default first attachment when copying Reddit Markdown before manual click", () => {
    const rogueMonster = getSeriesById("rogue-monster");
    expect(rogueMonster).toBeDefined();
    if (rogueMonster === undefined) return;

    const defaultModel = resolveDefaultSeriesModel(rogueMonster, getModelsBySeries(rogueMonster.id));
    const brandsBySlug = new Map(getAllBrands().map((b) => [b.slug, b]));

    const discovery = discoverCompatibleAttachments({
      rackSeries: rogueMonster,
      ...(defaultModel !== undefined ? { rackModel: defaultModel } : {}),
      attachments: getAllAttachments(),
      overrides: getAllCompatibilityOverrides(),
    });
    const firstActive = resolveActiveDiscoverItem(discovery.items, undefined);
    expect(firstActive).toBeDefined();

    const md = buildDiscoverRedditMarkdown({
      rackSeries: rogueMonster,
      rackModel: defaultModel,
      rackBrand: getBrandBySlug(rogueMonster.brand_slug),
      attachments: getAllAttachments(),
      brandsBySlug,
      overrides: getAllCompatibilityOverrides(),
      filter: { acceptShim: true, acceptAdapter: true, compatibleOnly: false },
      inspectedAttachmentSlug: undefined,
      unitSystem: "imperial",
      shareUrl: "https://powerrackwiki.com/compatibility/?r=rogue-monster",
    });

    expect(md).toContain("### Compatibility Check:");
    expect(md).toContain("| Verdict |");
    expect(md).toContain(firstActive?.attachment.name ?? "");
  });

  it("P1-3 & P2-4: preserves distinct PRx V1/V2 generation labels without double parentheses and never swallows adapterNote alongside UHMW shim", () => {
    const prxV1 = getSeriesById("prx-profile-pro-v1");
    const prxV2 = getSeriesById("prx-profile-pro-v2");
    const giant3x = getSeriesById("giant-3x-axis");
    expect(prxV1 && prxV2 && giant3x).toBeTruthy();
    if (!prxV1 || !prxV2 || !giant3x) return;

    const v1Label = formatSeriesDisplayLabel("PRx Performance", prxV1);
    const v2Label = formatSeriesDisplayLabel("PRx Performance", prxV2);
    expect(v1Label).not.toBe(v2Label);
    expect(v1Label).toContain("V1");
    expect(v2Label).toContain("V2");
    expect(v1Label).not.toContain("((");
    expect(v2Label).not.toContain("((");

    const giantOpt = formatSeriesOptionLabel("Giant Lifting", giant3x, "imperial", true);
    expect(giantOpt).not.toContain("))");
    const giantTube = formatTubeCrossSectionClean(
      giant3x.tube_front_mm,
      giant3x.tube_side_mm,
      "imperial",
      giant3x.tube_width_nominal,
    );
    expect(giantTube).not.toContain(") (");

    // 76.2mm / 5/8" Rogue Monster Lite J-Cup on 75mm / 1" REP PR-5000 needs BOTH UHMW shim AND reducer sleeve
    const repPr5000 = getSeriesById("rep-pr-5000");
    const rmlJCup = getAllAttachments().find((a) => a.slug === "rogue-ml-sandwich-j-cup");
    expect(repPr5000 && rmlJCup).toBeTruthy();
    if (!repPr5000 || !rmlJCup) return;

    const evalBoth = evaluateCompatibility(repPr5000, rmlJCup);
    expect(evalBoth.recommendedShimMm).toBe(0.45);
    expect(evalBoth.adapterNote).not.toBeNull();

    for (const locale of LOCALES) {
      const lines = formatProbeGuidanceLines(
        evalBoth,
        locale,
        locale === "en" ? "imperial" : "metric",
        getCompatibilityCopy(locale),
      );
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines[0]).toContain("0.45");
      if (locale !== "en") {
        expect(lines.join(" ")).not.toMatch(/Use a |Verify load rating/i);
      }
    }
  });
});
