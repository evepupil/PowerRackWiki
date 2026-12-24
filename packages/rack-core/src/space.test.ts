import { describe, expect, it } from "vitest";
import {
  BARBELL_PRESETS,
  PLATE_PRESETS,
  ROOM_PRESETS,
  buildSpaceBlueprintGeometry,
  createSpaceInputFromMetric,
  createSpaceSimulationInput,
  elevationToSvgY,
  evaluateSpaceClearances,
  listBarbellPresets,
  listPlatePresets,
  listRoomPresets,
} from "./index.js";

describe("space presets and standard dimensions", () => {
  it("provides 4 room presets, 3 barbell presets, and 3 plate diameter presets", () => {
    expect(listRoomPresets()).toHaveLength(4);
    expect(ROOM_PRESETS.single_car_garage.widthIn).toBe(120);
    expect(ROOM_PRESETS.single_car_garage.depthIn).toBe(240);
    expect(ROOM_PRESETS.single_car_garage.heightIn).toBe(96);
    expect(ROOM_PRESETS.low_basement.heightIn).toBe(90);

    expect(listBarbellPresets()).toHaveLength(3);
    expect(BARBELL_PRESETS.mens_olympic.lengthIn).toBe(86.6);
    expect(BARBELL_PRESETS.mens_olympic.lengthMm).toBe(2200);
    expect(BARBELL_PRESETS.womens_olympic.lengthIn).toBe(79.1);
    expect(BARBELL_PRESETS.short_olympic.lengthIn).toBe(72.0);

    expect(listPlatePresets()).toHaveLength(3);
    expect(PLATE_PRESETS.bumper_45lb.diameterIn).toBe(17.7);
    expect(PLATE_PRESETS.bumper_45lb.radiusIn).toBe(8.85);
    expect(PLATE_PRESETS.bumper_25lb.radiusIn).toBe(6.3);
  });
});

describe("2D garage clearance checks (L2 section 3.2 & 5)", () => {
  it('evaluates 10×20×8ft single-car garage + 86.6" bar + 5\'10" lifter + 0.75" mat across 93" vs 80" racks and pull-up bar mounts', () => {
    // 93" rack under 8ft (96") ceiling with 0.75" mat -> effective ceiling = 95.25"
    const rack93Input = createSpaceSimulationInput(
      {
        userHeightIn: 70, // 5'10"
        matThicknessIn: 0.75,
        rackHeightIn: 93,
        rackOuterWidthIn: 47, // REP PR-5000 47" outer width
        pullupMount: "standard",
        floorSlopeInPerFt: 0,
      },
      "single_car_garage",
    );
    const eval93 = evaluateSpaceClearances(rack93Input);

    expect(eval93.effectiveCeiling.inches).toBe(95.25);
    // Plate loading: (120 - 86.6) / 2 = 16.7" -> warn (12"–18")
    expect(eval93.checks.plateLoading.value.inches).toBe(16.7);
    expect(eval93.checks.plateLoading.status).toBe("warn");
    expect(eval93.checks.plateLoading.withShortBarClearance.inches).toBe(24);
    // Sleeve pinch: 51.57 - 47 = 4.57" -> safe (>= 4")
    expect(eval93.checks.sleevePinch.value.inches).toBe(4.57);
    expect(eval93.checks.sleevePinch.status).toBe("safe");
    // Rack static height: 95.25 - 93 = 2.25" (< 3" assembly margin) -> warn horizontal pre-assembly
    expect(eval93.checks.rackHeight.value.inches).toBe(2.25);
    expect(eval93.checks.rackHeight.status).toBe("warn");
    expect(eval93.checks.rackHeight.requiresHorizontalPreAssembly).toBe(true);
    // Pull-up headroom: 95.25 - 93 = 2.25" (< 12") -> danger
    expect(eval93.checks.pullupHeadroom.value.inches).toBe(2.25);
    expect(eval93.checks.pullupHeadroom.status).toBe("danger");
    // OHP: 95.25 - (1.20 * 70 + 8.85) = 95.25 - 92.85 = 2.40" (0–3") -> warn
    expect(eval93.checks.overheadPress.peakHeight.inches).toBe(92.85);
    expect(eval93.checks.overheadPress.value.inches).toBe(2.4);
    expect(eval93.checks.overheadPress.status).toBe("warn");
    expect(eval93.overallStatus).toBe("danger");

    // 80" rack standard pullup -> 15.25" warn; lowered -> 19.25" safe; inverted (-6") -> 21.25" safe; raised (+6") -> 9.25" danger
    const rack80Std = evaluateSpaceClearances({ ...rack93Input, rackHeightIn: 80, pullupMount: "standard" });
    expect(rack80Std.checks.rackHeight.status).toBe("safe");
    expect(rack80Std.checks.pullupHeadroom.value.inches).toBe(15.25);
    expect(rack80Std.checks.pullupHeadroom.status).toBe("warn");

    const rack80Lowered = evaluateSpaceClearances({ ...rack93Input, rackHeightIn: 80, pullupMount: "lowered" });
    expect(rack80Lowered.checks.pullupHeadroom.value.inches).toBe(19.25);
    expect(rack80Lowered.checks.pullupHeadroom.status).toBe("safe");

    const rack80Inverted = evaluateSpaceClearances({ ...rack93Input, rackHeightIn: 80, pullupMount: "inverted" });
    expect(rack80Inverted.checks.pullupHeadroom.value.inches).toBe(21.25);
    expect(rack80Inverted.checks.pullupHeadroom.status).toBe("safe");

    const rack80Raised = evaluateSpaceClearances({ ...rack93Input, rackHeightIn: 80, pullupMount: "raised" });
    expect(rack80Raised.checks.pullupHeadroom.value.inches).toBe(9.25);
    expect(rack80Raised.checks.pullupHeadroom.status).toBe("danger");
  });

  it('detects OHP ceiling collision with 25lb plate savings, sleeve pinch, shallow 24" incline interference, and floor slope drop', () => {
    const input = createSpaceSimulationInput({
      roomWidthIn: 108, // 9ft narrow room -> (108 - 86.6)/2 = 10.7" danger
      roomHeightIn: 96,
      matThicknessIn: 0.75,
      userHeightIn: 73, // 6'1" -> 1.20 * 73 + 8.85 = 96.45" > 95.25" (-1.20" danger)
      rackOuterWidthIn: 50, // 51.57 - 50 = 1.57" danger sleeve pinch
      rackDepthIn: 24,
      cableRearDepthIn: 12,
      benchPosition: "in",
      inclineAngleDeg: 35,
      floorSlopeInPerFt: 0.25, // (24 + 12)/12 * 0.25 = 0.75" danger
    });

    const result = evaluateSpaceClearances(input);
    expect(result.checks.plateLoading.status).toBe("danger");
    expect(result.checks.plateLoading.recommendations).toContain("use_short_barbell_72in");

    expect(result.checks.sleevePinch.status).toBe("danger");
    expect(result.checks.sleevePinch.value.inches).toBe(1.57);

    expect(result.checks.overheadPress.status).toBe("danger");
    expect(result.checks.overheadPress.value.inches).toBe(-1.2);
    expect(result.checks.overheadPress.savingsWith25lbPlates.inches).toBe(2.55);
    expect(result.checks.overheadPress.marginWith25lbPlates.inches).toBe(1.35);
    expect(result.checks.overheadPress.fitsWith25lbPlates).toBe(true);
    expect(result.checks.overheadPress.recommendations).toContain("switch_to_25lb_plates_for_ohp");
    expect(result.checks.overheadPress.recommendations).toContain("perform_seated_overhead_press");

    expect(result.checks.inclineBench.hasShallowRackInterference).toBe(true);
    expect(result.checks.inclineBench.status).toBe("warn");

    expect(result.checks.floorSlope.value.inches).toBe(0.75);
    expect(result.checks.floorSlope.status).toBe("danger");
  });

  it("converts metric inputs and builds top-down + side-view blueprint geometry with collision zones", () => {
    const metricInput = createSpaceInputFromMetric({
      roomWidthMm: 3048,
      roomDepthMm: 6096,
      roomHeightMm: 2438.4,
      matThicknessMm: 19.05,
      ceilingObstructionMm: 101.6, // 4" beam
      userHeightMm: 1854.2, // 73" -> hits effective ceiling 91.25"
      rackHeightMm: 2032, // 80"
      rackDepthMm: 762, // 30"
      rackOuterWidthMm: 1244.6, // 49"
    });

    const blueprint = buildSpaceBlueprintGeometry(metricInput);
    expect(blueprint.topDown.uprightFootprints).toHaveLength(4);
    expect(blueprint.topDown.barbell.totalLengthIn).toBe(86.6);
    expect(blueprint.topDown.loadingZones.left.clearanceIn).toBe(16.7);
    expect(blueprint.topDown.loadingZones.right.clearanceIn).toBe(16.7);

    expect(blueprint.sideView.ceilingObstructionRect).not.toBeNull();
    expect(blueprint.sideView.ohpEnvelope.collisionZoneRect).not.toBeNull();
    expect(blueprint.sideView.ohpEnvelope.status).toBe("danger");
    expect(elevationToSvgY(96, 95.25)).toBe(0.75);
  });
});
