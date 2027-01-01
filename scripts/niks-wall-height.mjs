import { registerCompatibility } from "./compat.mjs";
import { MOD_ID } from "./constants.mjs";
import { clearSceneHeights, registerDetectionHooks, registerDetectionPatches, registerDetectionSettings } from "./detection.mjs";
import { patchWallCreation, registerDefaults } from "./defaults.mjs";
import { registerEyePatches, registerEyeSetting } from "./eyes.mjs";
import { registerGroundHooks, registerGroundPatches } from "./ground.mjs";
import { refreshAllLabels, refreshLabel, registerLabels } from "./labels.mjs";
import { registerPolygonPatches } from "./polygon.mjs";
import { registerRegionPatches } from "./regions.mjs";
import { registerSides } from "./sides.mjs";
import { registerSurfaceConfig } from "./surface-config.mjs";
import { registerWallConfig } from "./wall-config.mjs";

function registerSettings() {
  game.settings.register(MOD_ID, "showLabels", {
    name: "NWH.Settings.showLabels.Name",
    hint: "NWH.Settings.showLabels.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => refreshAllLabels()
  });
  game.settings.register(MOD_ID, "labelMinLength", {
    name: "NWH.Settings.labelMinLength.Name",
    hint: "NWH.Settings.labelMinLength.Hint",
    scope: "client",
    config: true,
    type: new foundry.data.fields.NumberField({ required: true, nullable: false, min: 0, max: 5, step: 0.25,
      initial: 1 }),
    onChange: () => refreshAllLabels()
  });
  registerDetectionSettings();
  registerEyeSetting();
}

/**
 * Core only handles a changed edge when one of the wall's own fields changes. A height change is a flag change, so
 * pass it to core's handler for changed edges. It refreshes vision, lighting, sound, planned movement and the areas of
 * regions restricted by walls, for the restriction types the wall blocks.
 */
function onUpdateWall(doc, changed) {
  const flagsChanged = Object.keys(changed.flags ?? {}).some(k => k.includes(MOD_ID));
  if (!flagsChanged) return;
  const edge = doc.edge; // Null while the scene's edges aren't initialized
  if (edge) {
    const types = new Set(CONST.EDGE_RESTRICTION_TYPES.filter(type => edge[type]));
    for (const level of doc.parent.levels) {
      if (doc.includedInLevel(level)) doc._onEdgeChange(level, edge, edge, types);
    }
  }
  refreshLabel(doc.object);
}

Hooks.once("init", () => {
  registerSettings();
  registerDefaults();
  registerWallConfig();
  registerLabels();
  registerCompatibility();
  registerDetectionHooks();
  registerSides(clearSceneHeights);
  registerGroundHooks();
  registerSurfaceConfig();
  Hooks.on("updateWall", onUpdateWall);
});

// Wrapped in setup, after every module's init: without libWrapper the last wrapper is the outermost, and the height
// check must stay outside wrappers that can answer without calling the wrapped method (Monk's Wall Enhancement's
// one-way doors). With libWrapper, WRAPPER-type wrappers always run outside MIXED ones anyway.
Hooks.once("setup", () => {
  registerPolygonPatches();
  registerDetectionPatches();
  registerRegionPatches();
  registerEyePatches();
  registerGroundPatches();
  patchWallCreation();
});
