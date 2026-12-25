export { CompatibilityWorkbench, type CompatibilityWorkbenchProps } from "./CompatibilityWorkbench";
export { DiscoverPanel, type DiscoverPanelProps, renderLevelBadge } from "./DiscoverPanel";
export { DiffPanel, type DiffPanelProps, type CustomSideSpec } from "./DiffPanel";
export { getCompatibilityCopy, type CompatibilityCopy } from "./copy";
export {
  buildDiffRedditMarkdown,
  buildDiscoverRedditMarkdown,
  formatProbeGuidanceLines,
  formatSeriesDisplayLabel,
  formatSeriesOptionLabel,
  formatTubeCrossSectionClean,
  resolveActiveDiscoverItem,
  resolveDefaultSeriesModel,
} from "./workbench-logic";
