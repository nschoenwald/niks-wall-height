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

/** The changes core would be told about, as [level id, restriction types]. */
export const edgeChanges = [];
class WallDocument {
  _onEdgeChange(level, edge, prior, types) { edgeChanges.push([level.id, [...types].sort()]); }
}
// The parts of the core class that ground.mjs relies on, on a grid of 100 px squares
class TokenDocument {
  constructor(source) {
    this._source = { x: 0, y: 0, elevation: 0, width: 1, height: 1, depth: 1, shape: 4, level: "level", ...source };
    Object.assign(this, { id: "token", parent: canvas.scene, movementAction: "walk", level: "level" });
  }
  getCenterPoint({ x, y, width = 1, height = 1 }) { return { x: x + width * 50, y: y + height * 50 }; }
  getCompleteMovementPath([from, to]) {
    const n = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) / 100;
    const path = [from];
    for (let i = 1; i < n; i++) {
      path.push({ ...to, x: Math.round(Math.mix(from.x, to.x, i / n)), y: Math.round(Math.mix(from.y, to.y, i / n)),
        snapped: true, intermediate: true });
    }
    return [...path, to];
  }
  updateSource(changes) { Object.assign(this._source, changes); }
  async _preUpdate(changes, options) { this.received = options.movement?.[this.id]?.waypoints; }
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
  const actions = { walk: {}, fly: {}, jump: {}, blink: { teleport: true }, displace: { teleport: true } };
  globalThis.CONFIG = { debug: {}, Canvas: { polygonBackends: {} }, Token: { movement: { actions } } };
  const utils = { ...await import(`${root}/common/utils/helpers.mjs`), ...await import(`${root}/common/utils/geometry.mjs`) };
  globalThis.foundry = { utils };
  Sweep = (await import(`${root}/client/canvas/geometry/clockwise-sweep.mjs`)).default;
  const PointSourcePolygon = Object.getPrototypeOf(Sweep);
  Edge = (await import(`${root}/client/canvas/geometry/edges/edge.mjs`)).default;
  Edges = (await import(`${root}/client/canvas/geometry/edges/edges.mjs`)).default;
  Object.assign(foundry, {
    applications: { fields: {} },
    canvas: {
      geometry: { ClockwiseSweepPolygon: Sweep, PointSourcePolygon, edges: { Edge } },
      layers: { WallsLayer: class { _createDragPreviewData() { return {}; } } },
      placeables: { Token },
      sources: { PointMovementSource }
    },
    data: { fields: { NumberField: class {} } },
    documents: { Level, RegionDocument, TokenDocument, WallDocument }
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
    id: "scene", initializedEdges: true, initializeEdges() {}, levels: [], walls: [], grid: { distance: 5, size: 100 },
    dimensions: { rect, sceneRect: rect, width: SIZE, height: SIZE, maxR: MAX_RADIUS, size: 100, distance: 5 },
    testSurfaceCollision: () => false,
    regions: Object.assign(new Map(), { [Symbol.iterator]() { return this.values(); } }),
    getSurfaces() {
      return Array.from(this.regions).map(region => {
        const { placement, move } = region.behaviors[0].system;
        return { region, move, elevation: region.elevation[placement] };
      }).sort((a, b) => a.elevation - b.elevation);
    }
  };
  const level = Object.assign(new Level(), { id: "level", parent: scene, elevation: { base: 0, bottom: 0, top: 100 } });
  scene.levels.push(level);
  scene.levels.get = id => scene.levels.find(l => l.id === id);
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
  callHook("initializeEdges", scene);
  return level;
}

/**
 * Add a rectangular region with a Define Surface behavior to the canvas scene.
 * @param {number[]} rect     [x0, y0, x1, y1]
 * @param {object} flags      The module's flags of the behavior
 * @param {object} [system]   The behavior's own data
 */
export function addRegion(id, [x0, y0, x1, y1], [bottom, top], flags, { system, ...data } = {}) {
  const { scene } = canvas;
  const polygon = new Polygon([x0, y0, x1, y0, x1, y1, x0, y1]);
  const path = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  const region = {
    id, parent: scene, active: true, attachment: { token: null }, restriction: { enabled: false }, levels: new Set(),
    elevation: { bottom, top }, includedInLevel: () => true,
    polygonTree: { testPoint: ({ x, y }) => polygon.contains(x, y), *[Symbol.iterator]() { yield { path }; } },
    behaviors: [{ type: "defineSurface", disabled: false, flags: { "niks-wall-height": flags },
      system: { placement: "top", light: true, sight: true, sound: true, move: true, ...system } }],
    ...data
  };
  scene.regions.set(id, region);
  return region;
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
