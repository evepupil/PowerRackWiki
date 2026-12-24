import type { GenerationDiff, GenerationDiffField } from "../schema/bundle.js";
import type { RackSeries } from "../schema/rack.js";

/**
 * 对比同品牌同系列跨代物理规格差异（例如 PRx Profile PRO V1 1" → V2 5/8"）。
 */
export function computeGenerationDiff(previous: RackSeries, current: RackSeries): GenerationDiff {
  const changes: GenerationDiffField[] = [];

  if (previous.tube_front_mm !== current.tube_front_mm || previous.tube_side_mm !== current.tube_side_mm) {
    changes.push({
      field: "tube_size_mm",
      previous: `${String(previous.tube_front_mm)}×${String(previous.tube_side_mm)} mm (${previous.tube_width_nominal})`,
      current: `${String(current.tube_front_mm)}×${String(current.tube_side_mm)} mm (${current.tube_width_nominal})`,
      compatibility_impact: "breaking",
    });
  }

  if (previous.hole_diameter_mm !== current.hole_diameter_mm) {
    changes.push({
      field: "hole_diameter_mm",
      previous: `${String(previous.hole_diameter_mm)} mm (${previous.hole_diameter_nominal})`,
      current: `${String(current.hole_diameter_mm)} mm (${current.hole_diameter_nominal})`,
      compatibility_impact: "breaking",
    });
  }

  if (previous.hole_spacing_main_mm !== current.hole_spacing_main_mm) {
    changes.push({
      field: "hole_spacing_main_mm",
      previous: `${String(previous.hole_spacing_main_mm)} mm`,
      current: `${String(current.hole_spacing_main_mm)} mm`,
      compatibility_impact: "breaking",
    });
  }

  if (previous.hole_spacing_bench_mm !== current.hole_spacing_bench_mm) {
    changes.push({
      field: "hole_spacing_bench_mm",
      previous: previous.hole_spacing_bench_mm !== null ? `${String(previous.hole_spacing_bench_mm)} mm` : "uniform",
      current: current.hole_spacing_bench_mm !== null ? `${String(current.hole_spacing_bench_mm)} mm` : "uniform",
      compatibility_impact: "minor",
    });
  }

  if (previous.hole_faces !== current.hole_faces) {
    changes.push({
      field: "hole_faces",
      previous: `${String(previous.hole_faces)}-sided`,
      current: `${String(current.hole_faces)}-sided`,
      compatibility_impact: "breaking",
    });
  }

  if (previous.has_keyhole_slots !== current.has_keyhole_slots || previous.keyhole_pin_mm !== current.keyhole_pin_mm) {
    changes.push({
      field: "keyhole_slots",
      previous: previous.has_keyhole_slots ? `yes (${String(previous.keyhole_pin_mm ?? "")} mm)` : "no",
      current: current.has_keyhole_slots ? `yes (${String(current.keyhole_pin_mm ?? "")} mm)` : "no",
      compatibility_impact: "minor",
    });
  }

  if (previous.steel_gauge !== current.steel_gauge) {
    changes.push({
      field: "steel_gauge",
      previous: previous.steel_gauge ?? "undisclosed",
      current: current.steel_gauge ?? "undisclosed",
      compatibility_impact: "none",
    });
  }

  return {
    brand_slug: current.brand_slug,
    previous_series_id: previous.id,
    current_series_id: current.id,
    previous_generation: previous.generation,
    current_generation: current.generation,
    changes,
  };
}

/**
 * 扫描全部系列，自动找出带有 `predecessor_series_id` 的跨代组合并生成差异列表。
 */
export function computeAllGenerationDiffs(seriesList: readonly RackSeries[]): GenerationDiff[] {
  const byId = new Map<string, RackSeries>(seriesList.map((series) => [series.id, series]));
  const diffs: GenerationDiff[] = [];

  for (const current of seriesList) {
    if (current.predecessor_series_id !== undefined && current.predecessor_series_id !== null) {
      const previous = byId.get(current.predecessor_series_id);
      if (previous !== undefined) {
        diffs.push(computeGenerationDiff(previous, current));
      }
    }
  }

  return diffs;
}
