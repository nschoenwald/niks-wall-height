// Test environment: Foundry's own polygon, edge and detection code from the local source folder next to this repo
// (FoundryVTT-Node-14.*), with small stand-ins for PIXI and the documents. `available` is false without that folder.

import { existsSync, readdirSync } from "node:fs";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const reposDir = fileURLToPath(new URL("../../", import.meta.url));
const build = readdirSync(reposDir).filter(name => /^FoundryVTT-Node-14\.\d+$/.test(name))
  .sort((a, b) => Number(b.split(".")[1]) - Number(a.split(".")[1]))[0];
export const available = !!build && existsSync(`${reposDir}${build}/client/client.mjs`);

const SIZE = 6000;
const NORMAL = 20;
export const MAX_RADIUS = Math.hypot(SIZE, SIZE);

class Rectangle {
  constructor(x = 0, y = 0, width = 0, height = 0) { Object.assign(this, { x, y, width, height }); }
  get right() { return this.x + this.width; }
  get bottom() { return this.y + this.height; }
  clone() { return new Rectangle(this.x, this.y, this.width, this.height); }
  getBounds() { return this.clone(); }
  contains(x, y) { return (x >= this.x) && (x < this.right) && (y >= this.y) && (y < this.bottom); }
  overlaps(o) { return (o.right >= this.x) && (o.x <= this.right) && (o.bottom >= this.y) && (o.y <= this.bottom); }
  normalize() {
    if (this.width < 0) { this.x += this.width; this.width *= -1; }
    if (this.height < 0) { this.y += this.height; this.height *= -1; }
    return this;
  }
  ceil() {
    const { right, bottom } = this;
    this.x = Math.floor(this.x);
    this.y = Math.floor(this.y);
    this.width = Math.ceil(right) - this.x;
    this.height = Math.ceil(bottom) - this.y;
    return this;
  }
  pad(p) { return Object.assign(this, { x: this.x - p, y: this.y - p, width: this.width + 2 * p, height: this.height + 2 * p }); }
  intersection(o) {
    const x = Math.max(this.x, o.x);
    const y = Math.max(this.y, o.y);
    return new Rectangle(x, y, Math.max(0, Math.min(this.right, o.right) - x),
      Math.max(0, Math.min(this.bottom, o.bottom) - y));
  }
}

class Polygon {
  constructor(points = []) { this.points = Array.isArray(points) ? points : []; }
  addPoint({ x, y }) {
    if ((this.points.at(-2) !== x) || (this.points.at(-1) !== y)) this.points.push(x, y);
    return this;
  }
  contains(x, y) {
    let inside = false;
    const p = this.points;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if (((p[i + 1] > y) !== (p[j + 1] > y))
        && (x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i])) inside = !inside;
    }
    return inside;
  }
  getBounds() {
    const xs = this.points.filter((_, i) => !(i % 2));
    const ys = this.points.filter((_, i) => i % 2);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return new Rectangle(x, y, Math.max(...xs) - x, Math.max(...ys) - y);
  }
}

class Circle {
  static approximateVertexDensity() { return 60; }
  constructor(x, y, radius) { Object.assign(this, { x, y, radius }); }
  getBounds() { return new Rectangle(this.x - this.radius, this.y - this.radius, 2 * this.radius, 2 * this.radius); }
}

class Point {
  constructor(x, y) { Object.assign(this, { x, y }); }
  equals(o) { return (o.x === this.x) && (o.y === this.y); }
}

class Level {}
class Token {
  constructor(document) { this.document = document; }
  _getVisionSourceData() { return { elevation: this.document.getVisionOrigin().elevation }; }
}
class PointMovementSource {
  constructor({ object }) { this.object = object; }
}
// The parts of the core class that regions.mjs relies on
class RegionDocument {
  _computeShapeConstraints(changes = {}) { return this._computeShapeConstraint({ x: 0, y: 0 }, { level: canvas.level }); }
  _computeShapeConstraint(origin) { return origin; }
}

/** The module settings' registrations and values. */
export const settings = new Map();
const settingValues = new Map();
const hooks = new Map();
export const callHook = (name, ...args) => { for (const fn of hooks.get(name) ?? []) fn(...args); };
let Edge;
let Edges;
export let Sweep;

export async function setup() {
  const root = pathToFileURL(`${reposDir}${build}`).href;
  register("./loader.mjs", import.meta.url, { data: { root } });
  globalThis.window = globalThis;
  globalThis.PIXI = { Rectangle, Polygon, Circle, Point };
  await import(`${root}/common/primitives/_module.mjs`);
  globalThis.CONST = await import(`${root}/common/constants.mjs`);
  globalThis.CONFIG = { debug: {}, Canvas: { polygonBackends: {} } };
  const utils = { ...await import(`${root}/common/utils/helpers.mjs`), ...await import(`${root}/common/utils/geometry.mjs`) };
  globalThis.foundry = { utils };
  Sweep = (await import(`${root}/client/canvas/geometry/clockwise-sweep.mjs`)).default;
  const PointSourcePolygon = Object.getPrototypeOf(Sweep);
  Edge = (await import(`${root}/client/canvas/geometry/edges/edge.mjs`)).default;
  Edges = (await import(`${root}/client/canvas/geometry/edges/edges.mjs`)).default;
  Object.assign(foundry, {
    applications: { fields: {} },
    canvas: {
      geometry: { ClockwiseSweepPolygon: Sweep, PointSourcePolygon },
      layers: { WallsLayer: class { _createDragPreviewData() { return {}; } } },
      placeables: { Token },
      sources: { PointMovementSource }
    },
    data: { fields: { NumberField: class {} } },
    documents: { Level, RegionDocument }
  });
  const { default: DetectionMode } = await import(`${root}/client/canvas/perception/detection-mode.mjs`);
  foundry.canvas.perception = { DetectionMode };
  CONFIG.Canvas.polygonBackends = { sight: Sweep, move: Sweep };
  const on = (name, fn) => hooks.set(name, [...(hooks.get(name) ?? []), fn]);
  globalThis.Hooks = { on, once: on };
  globalThis.game = {
    modules: new Map(),
    settings: {
      register: (module, key, data) => { settings.set(key, data); settingValues.set(key, data.default ?? 50); },
      get: (module, key) => settingValues.get(key)
    }
  };
  globalThis.canvas = { ready: false };
}

/**
 * Create an empty scene with one level (0 to 100) and make it the canvas scene.
 * @param {object[]} walls   {c: [x0, y0, x1, y1], bottom, top, ...edge data}
 */
export function createScene(walls = []) {
  const rect = new Rectangle(0, 0, SIZE, SIZE);
  const scene = {
    id: "scene", initializedEdges: true, initializeEdges() {}, levels: [], walls: [], grid: { distance: 5 },
    dimensions: { rect, sceneRect: rect, width: SIZE, height: SIZE, maxR: MAX_RADIUS, size: 100, distance: 5 },
    testSurfaceCollision: () => false
  };
  const level = Object.assign(new Level(), { id: "level", parent: scene, elevation: { base: 0, bottom: 0, top: 100 } });
  scene.levels.push(level);
  level.edges = new Edges(level);
  const bounds = [[0, 0, SIZE, 0], [SIZE, 0, SIZE, SIZE], [SIZE, SIZE, 0, SIZE], [0, SIZE, 0, 0]].map(c => ({ c }));
  for (const [i, { c, bottom, top, ...data }] of [...walls, ...bounds].entries()) {
    const wall = { documentName: "Wall", flags: { "niks-wall-height": { bottom, top } } };
    scene.walls.push(wall);
    level.edges.set(`e${i}`, new Edge({ x: c[0], y: c[1] }, { x: c[2], y: c[3] },
      { id: `e${i}`, type: "wall", sight: NORMAL, move: NORMAL, object: wall, ...data }));
  }
  Object.assign(canvas, { scene, level });
  callHook("canvasTearDown");
  return level;
}

/** Can a viewer with its eyes at `origin` see `point`? Goes through core's DetectionMode._testCollision. */
export function canSee(origin, point, { radius = MAX_RADIUS, priority = 0 } = {}) {
  const level = canvas.level;
  const config = { type: "sight", level, radius, priority, useThreshold: true };
  let los;
  if (radius < MAX_RADIUS) { // Clipping to a circle needs ClipperLib
    los = new Sweep();
    los.initialize(origin, config);
    los.contains = (x, y) => Math.hypot(x - origin.x, y - origin.y) <= radius;
  } else los = Sweep.create(origin, config);
  const source = { origin, level, priority, constructor: { sourceType: "sight" } };
  return !foundry.canvas.perception.DetectionMode._testCollision(source, { point, level }, los);
}

/** Does a token of the given depth collide on a straight move? Elevations are the token's feet. */
export function moveCollides(from, to, depth = 1) {
  const document = { depth, parent: canvas.scene };
  const source = new PointMovementSource({ object: { document } });
  const center = p => ({ ...p, elevation: p.elevation + (depth * 5) / 2 });
  return Sweep.testCollision(center(from), center(to), { type: "move", mode: "any", level: canvas.level, source });
}
