// Reading wall heights and deciding whether an elevation range passes a wall.

import { MOD_ID } from "./constants.mjs";

/** The `documentName` of the object that owns the edges of a region with solid sides, see sides.mjs. */
export const REGION_SIDES = "RegionSides";

/**
 * The height range of a wall or of the solid sides of a region, or null if the wall has none (it then blocks at every elevation of its levels).
 * A range whose top is below its bottom is invalid and ignored.
 * @param {WallDocument|Wall|Edge["object"]} object   The wall document or placeable (an Edge's `object`)
 * @returns {{bottom: number, top: number}|null}
 */
export function getWallHeight(object) {
  const doc = object?.document ?? object;
  if ((doc?.documentName !== "Wall") && (doc?.documentName !== REGION_SIDES)) return null;
  const flags = doc.flags?.[MOD_ID];
  if (!flags) return null;
  const bottom = Number.isFinite(flags.bottom) ? flags.bottom : -Infinity;
  const top = Number.isFinite(flags.top) ? flags.top : Infinity;
  if (bottom === -Infinity && top === Infinity) return null;
  if (top < bottom) return null;
  return { bottom, top };
}

/**
 * The elevation ranges of the levels a wall is on, sorted by bottom. A wall without levels is on every level.
 * @param {Scene} scene
 * @param {Iterable<string>} levelIds   The wall's level IDs
 * @returns {{bottom: number, top: number}[]}
 */
export function getLevelRanges(scene, levelIds) {
  const ids = new Set(levelIds);
  const levels = ids.size ? scene.levels.filter(l => ids.has(l.id)) : Array.from(scene.levels);
  return levels.map(l => ({ bottom: l.elevation.bottom, top: l.elevation.top })).sort((a, b) => a.bottom - b.bottom);
}

/** Is the elevation inside one of the ranges (bounds included)? */
export function isInRanges(ranges, z) {
  return ranges.some(r => (z >= r.bottom) && (z <= r.top));
}

/** Does the range [bottom, top] overlap one of the ranges? */
export function overlapsRanges(ranges, bottom, top) {
  return ranges.some(r => (bottom < r.top) && (top > r.bottom));
}

/** Tolerance for elevations that went through arithmetic (0.3 + 2.5 - 2.5 is less than 0.3). */
const EPSILON = 1e-6;

/**
 * Does something centred at elevation `z` and extending `half` above and below it miss the wall's height range?
 * A body may touch the range: a token standing exactly on top of a wall passes it, and so does one whose head just
 * reaches the bottom. With `half` 0 this is a point test: the wall blocks from its bottom (inclusive) to its top
 * (exclusive).
 * @param {{bottom: number, top: number}} height
 * @param {number} z
 * @param {number} [half=0]
 * @returns {boolean}
 */
export function passesWall(height, z, half = 0) {
  if ((z - half) >= (height.top - EPSILON)) return true;
  return (half > 0) ? ((z + half) <= (height.bottom + EPSILON)) : (z < (height.bottom - EPSILON));
}

/** Can a line from elevation z0, which the wall blocks, leave the wall's height range on its way to z1? */
export function mayLeaveRange(height, z0, z1) {
  return !passesWall(height, z0) && passesWall(height, z1);
}

/** Can a line from elevation z0, which passes the wall, enter the wall's height range on its way to z1? */
export function mayEnterRange(height, z0, z1) {
  if (!passesWall(height, z0)) return false;
  const above = z0 >= (height.top - EPSILON);
  return above ? (z1 < (height.top - EPSILON)) : (z1 >= (height.bottom - EPSILON));
}
