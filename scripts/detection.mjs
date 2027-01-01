// Detection across wall heights: whether a token sees another token when the line between them rises or falls.
//
// Core's DetectionMode._testCollision tests the part of the line in the viewer's level against the vision source's
// LOS polygon (`los.contains`). That polygon is flat, computed at the viewer's eye elevation: a wall the eyes are
// below cuts it off entirely, a wall the eyes are above is missing from it, whatever the target's elevation.
// Two world settings correct the result by casting the line as a ray, where polygon.mjs checks each wall at the
// elevation the ray crosses it:
// - "seeOverWalls": the polygon says "blocked", but the line passes over (or under) the wall.
// - "hideBehindWalls": the polygon says "visible", but the line runs into a wall the eyes are above (or below).
// The solid sides of regions always hide what is behind them, like core's surfaces do, whatever "hideBehindWalls" says.
// The ray is only cast when a height in the scene can change the result for these two elevations.

import { MOD_ID } from "./constants.mjs";
import { getWallHeight, mayEnterRange, mayLeaveRange } from "./heights.mjs";
import { ONLY } from "./polygon.mjs";
import { getSightSideRanges } from "./sides.mjs";
import { wrapMethod } from "./wrap.mjs";

/** The world settings, cached because the wrapper runs for every visibility test point. */
const enabled = { seeOverWalls: true, hideBehindWalls: false };

/** The distinct heights of each scene's walls and region sides. Cleared when walls or regions change. */
const sceneHeights = new Map();

function getDistinct(heights) {
  const distinct = new Map();
  for (const height of heights) if (height) distinct.set(`${height.bottom}|${height.top}`, height);
  return Array.from(distinct.values());
}

/** @returns {{all: {bottom: number, top: number}[], sides: {bottom: number, top: number}[]}} */
function getSceneHeights(scene) {
  if (!scene) return { all: [], sides: [] };
  let heights = sceneHeights.get(scene.id);
  if (!heights) {
    const sides = getSightSideRanges(scene);
    heights = { all: getDistinct([...Array.from(scene.walls, getWallHeight), ...sides]), sides: getDistinct(sides) };
    sceneHeights.set(scene.id, heights);
  }
  return heights;
}

export function clearSceneHeights(scene) {
  sceneHeights.delete(scene?.id);
}

/**
 * Is the point beyond the polygon's radius? Core shrinks the LOS of a viewer inside magical darkness to the token
 * itself. Rays ignore the radius, so they must not overrule the polygon there.
 */
function isBeyondRadius({ hasLimitedRadius, radius }, origin, point) {
  return hasLimitedRadius && (Math.hypot(point.x - origin.x, point.y - origin.y) > radius);
}

function testCollision(wrapped, visionSource, test, configOrLos, ...args) {
  const collides = wrapped(visionSource, test, configOrLos, ...args);
  if (collides && !enabled.seeOverWalls) return true;
  // Without a polygon, core has already cast a ray
  if (!(configOrLos instanceof foundry.canvas.geometry.PointSourcePolygon)) return collides;
  const origin = visionSource.origin;
  const z0 = origin?.elevation;
  const z1 = test.point?.elevation;
  // At the eyes' elevation the ray drops the same walls as the polygon did
  if (!Number.isFinite(z0) || !Number.isFinite(z1) || (z0 === z1)) return collides;

  const { all, sides } = getSceneHeights(canvas.scene);
  const heights = (collides || enabled.hideBehindWalls) ? all : sides;
  if (!heights.length) return collides;

  // The polygon's bounding box covers the whole scene. Without it, core only collects the walls along the ray.
  const config = { ...configOrLos.config, boundingBox: undefined };
  if (collides) {
    if (!heights.some(h => mayLeaveRange(h, z0, z1)) || isBeyondRadius(config, origin, test.point)) return true;
    return wrapped(visionSource, test, config, ...args);
  }
  if (!heights.some(h => mayEnterRange(h, z0, z1))) return false;
  // The polygon has settled everything but the walls it left out because of their height, also the vision angle
  return wrapped(visionSource, test, { ...config, angle: 360, [ONLY]: enabled.hideBehindWalls ? "heights" : "sides" }, ...args);
}

function registerToggle(key) {
  game.settings.register(MOD_ID, key, {
    name: `NWH.Settings.${key}.Name`,
    hint: `NWH.Settings.${key}.Hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: enabled[key],
    onChange: value => {
      enabled[key] = value;
      if (canvas.ready) canvas.perception.update({ refreshVision: true });
    }
  });
  enabled[key] = game.settings.get(MOD_ID, key);
}

export function registerDetectionSettings() {
  registerToggle("seeOverWalls");
  registerToggle("hideBehindWalls");
}

export function registerDetectionHooks() {
  for (const hook of ["createWall", "updateWall", "deleteWall"]) Hooks.on(hook, wall => clearSceneHeights(wall.parent));
  Hooks.on("canvasTearDown", () => sceneHeights.clear());
}

// Subclasses (core and module detection modes) call this.constructor._testCollision and inherit the wrapper.
export function registerDetectionPatches() {
  wrapMethod("foundry.canvas.perception.DetectionMode._testCollision", testCollision);
}
