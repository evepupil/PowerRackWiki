export { SpaceSimulatorWorkbench, type SpaceSimulatorWorkbenchProps } from "./SpaceSimulatorWorkbench";
export { RoomControlsPanel, type RoomControlsPanelProps } from "./RoomControlsPanel";
export { ClearanceScoreboard, type ClearanceScoreboardProps, renderSpaceStatusBadge } from "./ClearanceScoreboard";
export { getSpaceSimulatorCopy, type SpaceSimulatorCopy } from "./copy";
export {
  buildSpaceQuickFixes,
  extractRackDimensionsFromCatalog,
  getVariantEffectiveDepthMm,
  type SpaceQuickFixAction,
  type SpaceQuickFixGroups,
} from "./workbench-logic";
