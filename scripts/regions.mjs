// Region areas restricted by walls (Region Configuration > Restriction), such as area effects.
//
// Core computes the restricted area from each shape's origin without passing an elevation, so the polygon falls back
// to the level's base elevation. An area high up was cut off by walls far below it. Pass the region's own elevation:
// the point of its range closest to the level's base, so an area that reaches the ground is tested at the ground, and
// a region without limits behaves as in core.
//
// Core recomputes the area itself when a region's elevation changes or its scene is viewed. For changes of a wall's
// height, see onUpdateWall in the entry point.

import { wrapMethod } from "./wrap.mjs";

const REGION_PATH = "foundry.documents.RegionDocument.prototype";

/**
 * The elevation range of the region being computed, including changes that aren't saved yet. Only set while
 * _computeShapeConstraints runs, which is synchronous.
 * @type {{bottom: number, top: number}|null}
 */
let currentRange = null;

function computeShapeConstraints(wrapped, changes, ...args) {
  const { bottom, top } = { ...this.elevation, ...changes?.elevation };
  currentRange = { bottom: bottom ?? -Infinity, top: top ?? Infinity };
  try {
    return wrapped(changes, ...args);
  } finally {
    currentRange = null;
  }
}

function computeShapeConstraint(wrapped, origin, config, ...args) {
  if (currentRange && (origin.elevation === undefined)) {
    const elevation = Math.clamp(config.level.elevation.base, currentRange.bottom, currentRange.top);
    if (Number.isFinite(elevation)) origin = { ...origin, elevation };
  }
  return wrapped(origin, config, ...args);
}

export function registerRegionPatches() {
  wrapMethod(`${REGION_PATH}._computeShapeConstraints`, computeShapeConstraints);
  wrapMethod(`${REGION_PATH}._computeShapeConstraint`, computeShapeConstraint);
}
