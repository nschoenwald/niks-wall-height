// Ground elevation: tokens that stand on the ground are raised onto a region's surface when they enter the region, and
// optionally lowered to the ground below when they leave it. Set per Define Surface behavior (surface-config.mjs).
//
// The movement keeps its path and elevation. At the grid space where the ground changes, a "displace" waypoint is
// added that only changes the elevation. Core neither measures displacement nor tests it for walls and surfaces, so
// the step costs no movement, and the surface (which restricts movement by default) doesn't block the token from below.
// Everything happens before core processes the movement, in a single update by the user who moves the token.

import { MOD_ID } from "./constants.mjs";
import { getSurfaceBehaviors } from "./sides.mjs";
import { wrapMethod } from "./wrap.mjs";

/**
 * @typedef {object} GroundSurface
 * @property {number} elevation   The elevation of the surface
 * @property {number} bottom      The bottom of its region: below it, tokens walk underneath
 * @property {boolean} raise      Are tokens raised onto it?
 * @property {boolean} lower      Are tokens lowered when they leave it?
 * @property {PolygonTree} [area]
 */

/** Movement that doesn't follow the ground. "fall" is D&D 5e's. */
const OFF_GROUND = new Set(["fly", "burrow", "displace", "fall"]);
/** Movement that only touches the ground where it ends, besides teleportation. */
const AIRBORNE = new Set(["jump"]);
const EPSILON = 1e-6;
const isSame = (a, b) => Math.abs(a - b) < EPSILON;

/**
 * What something at elevation z rests on: the highest surface at or below it, or else the level's base.
 * @param {GroundSurface[]} surfaces   In ascending order
 * @returns {{elevation: number, lower?: boolean}|null}
 */
function findSupport(surfaces, base, z) {
  const surface = surfaces.findLast(s => s.elevation <= (z + EPSILON));
  if (surface && (surface.elevation >= base)) return surface;
  return (base <= (z + EPSILON)) ? { elevation: base } : (surface ?? null);
}

/**
 * The elevation after being raised onto every surface whose region contains it.
 * @param {GroundSurface[]} surfaces   In ascending order
 */
export function raiseElevation(surfaces, z) {
  for (const s of surfaces) {
    if (s.raise && (s.bottom <= (z + EPSILON)) && (s.elevation > z)) z = s.elevation;
  }
  return z;
}

/**
 * The elevation of a token after a step, if it stood on the ground before. Otherwise it keeps its elevation.
 * @param {GroundSurface[]} from   The surfaces at the previous position, in ascending order
 * @param {GroundSurface[]} to     The surfaces at the new position, in ascending order
 * @param {number} base            The base elevation of the level
 * @param {number} z               The token's elevation
 * @returns {number}
 */
export function getNextElevation(from, to, base, z) {
  const support = findSupport(from, base, z);
  if (!support || !isSame(support.elevation, z)) return z;
  const raised = raiseElevation(to, z);
  if (raised > z) return raised;
  if (!support.lower) return z;
  return findSupport(to, base, z)?.elevation ?? z;
}

/* -------------------------------------------- */

/**
 * The surfaces a token can stand on in a level, or null if none of them raises or lowers tokens.
 * @returns {GroundSurface[]|null}
 */
function getGroundSurfaces(token, levelId) {
  const surfaces = [];
  let active = false;
  for (const surface of token.parent.getSurfaces({ level: levelId })) {
    const { region, elevation } = surface;
    if (!Number.isFinite(elevation) || (region.attachment.token === token)) continue;
    const flags = getSurfaceBehaviors(region).map(b => b.flags[MOD_ID] ?? {});
    const raise = flags.some(f => f.raise);
    const lower = flags.some(f => f.lower);
    if (!raise && !lower && !surface.move) continue;
    active ||= raise || lower;
    surfaces.push({ elevation, bottom: region.elevation.bottom, raise, lower, area: region.polygonTree });
  }
  return active ? surfaces : null;
}

/** The surfaces at the center of a token. */
function getSurfacesAt(surfaces, token, position) {
  const center = token.getCenterPoint(position);
  return surfaces.filter(s => s.area.testPoint(center));
}

/** The positions of a token between two waypoints, including the last one. */
function getSteps(token, from, to) {
  const config = CONFIG.Token.movement.actions[to.action];
  if (!config || config.teleport || AIRBORNE.has(to.action)) return [to];
  const grid = token.parent.grid;
  if (!grid.isGridless) return [...token.getCompleteMovementPath([from, to]).slice(1, -1), to];
  const steps = [];
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (grid.size / 4));
  for (let i = 1; i < n; i++) {
    steps.push({ x: Math.round(Math.mix(from.x, to.x, i / n)), y: Math.round(Math.mix(from.y, to.y, i / n)) });
  }
  return [...steps, to];
}

const POSITION_KEYS = ["x", "y", "elevation", "width", "height", "depth", "shape", "level"];
const pick = (object, keys) => Object.fromEntries(keys.filter(k => object[k] !== undefined).map(k => [k, object[k]]));

/**
 * Add the elevation changes of the ground to a movement path.
 * @param {TokenDocument} token
 * @param {Partial<TokenMovementWaypoint>[]} waypoints
 * @returns {Partial<TokenMovementWaypoint>[]}   The same array if the ground changes nothing
 */
export function followGround(token, waypoints) {
  const levelSurfaces = new Map();
  const getLevelSurfaces = id => {
    if (!levelSurfaces.has(id)) levelSurfaces.set(id, getGroundSurfaces(token, id));
    return levelSurfaces.get(id);
  };
  const path = [];
  let changed = false;
  let previous = { ...pick(token._source, POSITION_KEYS), action: token.movementAction };
  let planned = previous.elevation; // The elevation in the original path, which doesn't know about the ground
  let z = previous.elevation;       // The actual elevation

  for (const waypoint of waypoints) {
    const next = { ...previous, elevation: planned, ...pick(waypoint, [...POSITION_KEYS, "action"]) };
    const keepsElevation = isSame(next.elevation, planned);
    planned = next.elevation;
    if (!keepsElevation) z = next.elevation; // Changed by the user: it counts as it is
    next.elevation = z;

    const surfaces = getLevelSurfaces(next.level);
    const base = token.parent.levels.get(next.level)?.elevation.base;
    const last = { ...waypoint, ...next };
    if (!surfaces || !keepsElevation || (next.level !== previous.level) || OFF_GROUND.has(next.action)) path.push(last);
    else {
      let from = getSurfacesAt(surfaces, token, previous);
      for (const step of getSteps(token, previous, next)) {
        const isLast = step === next;
        const position = { ...next, x: step.x, y: step.y, elevation: z };
        const to = getSurfacesAt(surfaces, token, position);
        const elevation = getNextElevation(from, to, base, z);
        from = to;
        if (isSame(elevation, z)) {
          if (isLast) path.push({ ...last, elevation: z });
          continue;
        }
        changed = true;
        z = elevation;
        const snapped = (isLast ? waypoint.snapped : step.snapped) ?? false;
        path.push({ ...position, snapped, explicit: isLast && !!waypoint.explicit, checkpoint: false });
        path.push({ ...position, elevation, action: "displace", snapped, explicit: false,
          checkpoint: isLast && !!waypoint.checkpoint });
      }
    }
    previous = { ...next, elevation: z };
  }
  return changed ? path : waypoints;
}

/* -------------------------------------------- */

function adjustMovement(token, changes, options) {
  if (options.isUndo || options.isPaste || options.teleport || !token.parent) return;
  const instruction = options.movement?.[token.id];
  if (instruction?.planned ?? options.planned) return; // Adjusted once the planned movement is carried out
  let waypoints = instruction?.waypoints;
  if (!waypoints?.length) {
    // A plain update of the position
    if (!("x" in changes) && !("y" in changes)) return;
    waypoints = [{ ...pick(changes, POSITION_KEYS), checkpoint: true }];
  }
  const path = followGround(token, waypoints);
  if (path !== waypoints) options.movement = { ...options.movement, [token.id]: { ...instruction, waypoints: path } };
}

function preUpdate(wrapped, changes, options, ...args) {
  try {
    adjustMovement(this, changes, options);
  } catch (err) {
    console.error(`${MOD_ID} | The ground elevation couldn't be applied`, err); // Never stop a token from moving
  }
  return wrapped(changes, options, ...args);
}

/** Tokens created inside a region, for example dropped from the sidebar, are placed on its surface. */
function onPreCreateToken(token, data, options) {
  if (options.isUndo || !token.parent) return;
  const surfaces = getGroundSurfaces(token, token.level);
  if (!surfaces) return;
  const z = token._source.elevation;
  const elevation = raiseElevation(getSurfacesAt(surfaces, token, token._source), z);
  if (elevation > z) token.updateSource({ elevation });
}

export function registerGroundHooks() {
  Hooks.on("preCreateToken", onPreCreateToken);
}

export function registerGroundPatches() {
  wrapMethod("foundry.documents.TokenDocument.prototype._preUpdate", preUpdate);
}
