// Solid sides: a region with core's Define Surface behavior also blocks along its outline, like walls from the region's
// Bottom to its Top. Core surfaces are horizontal planes, so without sides a line that stays below the surface passes
// straight through a hill.
//
// The sides are edges in each level's edge collection, next to the walls' edges. They belong to a RegionSides object,
// which carries the height in the same flags as a wall. Everything that reads wall heights from `edge.object`
// (polygon.mjs, Nik's Cover for D&D 5e) works with them unchanged.
//
// Left out on purpose:
// - Regions restricted by walls: their own sides would change the restricted area they are made from.
// - Regions attached to a token: the token would stand inside its own walls.

import { MOD_ID } from "./constants.mjs";
import { REGION_SIDES } from "./heights.mjs";

const { Edge } = foundry.canvas.geometry.edges;
const SENSES = ["light", "sight", "sound"];

/**
 * The sides of each scene's regions, only for scenes whose edges are initialized.
 * @type {WeakMap<Scene, Map<string, {key: string, tree: PolygonTree, object: RegionSides, edges: Edge[],
 *   types: Set<string>, levels: Level[]}>>}
 */
const sceneSides = new WeakMap();

/** The `object` of the edges of one region. */
class RegionSides {
  constructor(region) {
    const { bottom, top } = region.elevation;
    this.id = region.id;
    this.region = region;
    this.flags = { [MOD_ID]: { bottom, top } };
  }

  documentName = REGION_SIDES;
}

/** The enabled Define Surface behaviors of a region. */
export function getSurfaceBehaviors(region) {
  return region.behaviors.filter(b => (b.type === "defineSurface") && !b.disabled);
}

/** The restriction types the sides of a region block. Empty for a region without solid sides. */
function getBlockedTypes(region) {
  const types = new Set();
  if (!region.active || region.attachment.token || region.restriction.enabled) return types;
  if (!(region.elevation.bottom < region.elevation.top)) return types;
  for (const { system, flags } of getSurfaceBehaviors(region)) {
    if (!flags[MOD_ID]?.solid) continue;
    for (const type of SENSES) if (system[type]) types.add(type);
    if (flags[MOD_ID].solidMove) types.add("move");
  }
  if (types.has("light")) types.add("darkness");
  return types;
}

/** The outline of a region, including its holes, as line segments between whole pixels. */
export function getOutline(polygonTree) {
  const segments = [];
  for (const { path } of polygonTree) {
    const points = path.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }));
    for (let i = 0; i < points.length; i++) {
      const a = points.at(i - 1);
      const b = points[i];
      if ((a.x !== b.x) || (a.y !== b.y)) segments.push([a, b]);
    }
  }
  return segments;
}

function createSides(region, types, key) {
  const object = new RegionSides(region);
  const senses = Object.fromEntries(Array.from(types, type => [type, CONST.EDGE_SENSE_TYPES.NORMAL]));
  const edges = getOutline(region.polygonTree).map(([a, b], i) => (
    new Edge(a, b, { id: `${MOD_ID}.${region.id}.${i}`, type: "wall", object, ...senses })));
  const levels = region.parent.levels.filter(level => region.includedInLevel(level));
  return { key, tree: region.polygonTree, object, edges, types, levels };
}

/**
 * Bring the sides of a scene's regions up to date. Only touches regions whose sides changed.
 * @param {Scene} scene
 * @returns {Map<Level, Set<string>>}   The restriction types that changed in each level
 */
function updateSides(scene) {
  const sides = sceneSides.get(scene);
  const changed = new Map();
  const markChanged = ({ levels, types }) => {
    for (const level of levels) changed.set(level, new Set([...(changed.get(level) ?? []), ...types]));
  };
  const remove = (id, prior) => {
    for (const level of prior.levels) for (const edge of prior.edges) level.edges.delete(edge.id);
    sides.delete(id);
    markChanged(prior);
  };

  for (const [id, prior] of sides) if (!scene.regions.has(id)) remove(id, prior);
  for (const region of scene.regions) {
    const prior = sides.get(region.id);
    const types = getBlockedTypes(region);
    if (!types.size) {
      if (prior) remove(region.id, prior);
      continue;
    }
    const { bottom, top } = region.elevation;
    const key = [bottom, top, ...Array.from(types).sort(), "|", ...region.levels].join();
    // The polygon tree is a new object whenever the region's shape has changed
    if ((prior?.key === key) && (prior.tree === region.polygonTree)) continue;
    if (prior) remove(region.id, prior);
    const next = createSides(region, types, key);
    for (const level of next.levels) for (const edge of next.edges) level.edges.set(edge.id, edge);
    sides.set(region.id, next);
    markChanged(next);
  }
  return changed;
}

/** Core has (re)built the scene's edges from its walls and refreshes everything itself. */
function onInitializeEdges(scene) {
  sceneSides.set(scene, new Map());
  updateSides(scene);
}

function refreshSides(scene) {
  if (!scene?.initializedEdges || !sceneSides.has(scene)) return;
  for (const [level, types] of updateSides(scene)) {
    // Core's handler for changed wall edges refreshes vision, lighting, sound, planned movement and the areas of
    // regions restricted by walls. It uses nothing of the wall itself.
    foundry.documents.WallDocument.prototype._onEdgeChange.call(null, level, null, null, types);
  }
}

/** The elevation ranges of a scene's solid sides that block sight. */
export function getSightSideRanges(scene) {
  return Array.from(sceneSides.get(scene)?.values() ?? []).filter(s => s.types.has("sight"))
    .map(s => s.object.flags[MOD_ID]);
}

/**
 * Registers the hooks that keep the sides in step with the regions.
 * @param {(scene: Scene) => void} onChange   Called after the sides of a scene may have changed
 */
export function registerSides(onChange) {
  Hooks.on("initializeEdges", scene => {
    onInitializeEdges(scene);
    onChange(scene);
  });
  const refresh = scene => {
    onChange(scene);
    refreshSides(scene);
  };
  for (const action of ["create", "update", "delete"]) {
    Hooks.on(`${action}Region`, region => refresh(region.parent));
    Hooks.on(`${action}RegionBehavior`, behavior => refresh(behavior.scene));
  }
  Hooks.on("updateScene", refresh); // Grid changes can change the shape of regions
}
