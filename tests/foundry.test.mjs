// Runs the module's wrappers on Foundry's own polygon and detection code.

import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { available, callHook, canSee, createScene, MAX_RADIUS, moveCollides, settings, setup, Sweep } from "./foundry.mjs";

const at = (x, elevation, y = 3000) => ({ x, y, elevation });
const across = [3000, 2000, 3000, 4000]; // A wall between x < 3000 and x > 3000
const LEFT = 1;

describe("with Foundry's code", { skip: !available && "no local Foundry source" }, () => {
  before(async () => {
    await setup();
    await import("../scripts/niks-wall-height.mjs");
    callHook("init");
    callHook("setup");
  });

  test("sight over a wall depends on where the line crosses it", () => {
    createScene([{ c: across, top: 10 }]);
    assert.equal(canSee(at(2400, 2.5), at(3050, 12.5, 3003)), true, "target at the edge of the ledge");
    assert.equal(canSee(at(2400, 2.5), at(3400, 12.5, 3003)), false, "line crosses the wall below its top");
    assert.equal(canSee(at(2400, 2.5), at(3050, 2.5, 3003)), false);
    createScene([{ c: across }]);
    assert.equal(canSee(at(2400, 2.5), at(3050, 12.5, 3003)), false, "wall without a height");
  });

  test("a viewer inside magical darkness doesn't see out of it", () => {
    const ring = [];
    const corner = i => [3000 + Math.round(300 * Math.cos(i * Math.PI / 6)), 3000 + Math.round(300 * Math.sin(i * Math.PI / 6))];
    for (let i = 0; i < 12; i++) {
      ring.push({ c: [...corner(i), ...corner(i + 1)], type: "source", direction: LEFT, priority: 0, object: {} });
    }
    createScene([...ring, { c: [5500, 5400, 5500, 5600], top: 4 }]);
    assert.equal(canSee(at(3600, 2.5, 3010), at(3000, 2.5)), false, "darkness hides what is inside");
    assert.equal(canSee(at(3000, 2.5), at(3600, 5, 3010), { radius: 50 }), false);
  });

  test("hideBehindWalls hides targets below the line of sight", () => {
    createScene([{ c: across, top: 10 }]);
    const flier = at(2400, 12.5);
    const close = at(3050, 2.5, 3003);
    assert.equal(canSee(flier, close), true, "off by default");
    settings.get("hideBehindWalls").onChange(true);
    assert.equal(canSee(flier, close), false);
    assert.equal(canSee(at(2900, 40), at(3400, 2.5, 3003)), true, "line passes over the wall");
    assert.equal(canSee(flier, at(2700, 2.5, 3003)), true, "target in front of the wall");
    settings.get("hideBehindWalls").onChange(false);
  });

  test("the extra ray only looks at walls along it, and only when a height matters", () => {
    const walls = Array.from({ length: 200 }, (_, i) => ({ c: [100 + i * 20, 5000, 100 + i * 20, 5100], top: 10 }));
    createScene([{ c: across, top: 10 }, ...walls]);
    const rays = []; // The number of walls each ray looked at
    const { testCollision } = Sweep;
    const { _testEdgeInclusion } = Sweep.prototype;
    let tested = 0;
    Sweep.prototype._testEdgeInclusion = function (...args) {
      tested++;
      return _testEdgeInclusion.apply(this, args);
    };
    Sweep.testCollision = function (origin, destination, config) {
      tested = 0;
      const result = testCollision.call(this, origin, destination, config);
      if (config.tMin < config.tMax) rays.push(tested);
      return result;
    };
    try {
      canSee(at(2400, 2.5), at(3050, 5, 3003));
      assert.equal(rays.length, 0, "target below the wall's top");
      canSee(at(2400, 2.5), at(3050, 12.5, 3003));
      assert.equal(rays.length, 1);
      assert.ok(rays[0] < 20, `${rays[0]} of ${walls.length} walls tested`);
    } finally {
      delete Sweep.testCollision;
      Sweep.prototype._testEdgeInclusion = _testEdgeInclusion;
    }
  });

  test("movement tests the whole body", () => {
    createScene([{ c: across, bottom: 5, top: 10 }]);
    assert.equal(moveCollides(at(2900, 0), at(3100, 0)), false, "under it");
    assert.equal(moveCollides(at(2900, 0), at(3100, 0), 2), true, "Large creature");
    assert.equal(moveCollides(at(2900, 10), at(3100, 10)), false, "on top");
    assert.equal(moveCollides(at(2900, 0), at(3100, 10)), true, "climbing into it");
    assert.equal(moveCollides(at(2900, 0), at(3100, 20)), false, "climbing over it");
  });

  test("the LOS polygon leaves out walls the eyes are above", () => {
    const level = createScene([{ c: across, top: 10 }]);
    const los = z => Sweep.create(at(2400, z), { type: "sight", level, radius: MAX_RADIUS });
    assert.equal(los(2.5).contains(3500, 3003), false);
    assert.equal(los(10).contains(3500, 3003), true);
  });

  test("restricted regions use their own elevation", () => {
    createScene();
    const region = new foundry.documents.RegionDocument();
    const elevationOf = (bottom, top, changes) => {
      region.elevation = { bottom, top };
      return region._computeShapeConstraints(changes).elevation;
    };
    assert.equal(elevationOf(20, 40), 20);
    assert.equal(elevationOf(-10, -5), -5);
    assert.equal(elevationOf(-10, 20), 0, "reaches the ground");
    assert.equal(elevationOf(-Infinity, Infinity), 0, "no limits: as in core");
    assert.equal(elevationOf(20, 40, { elevation: { bottom: 30, top: null } }), 30, "unsaved changes");
  });

  test("a height change goes through core's handler for changed edges", () => {
    const levels = [{ id: "a" }, { id: "b" }];
    const calls = [];
    const wall = {
      parent: { id: "scene", levels },
      edge: { sight: 20, move: 20, light: 0, darkness: 0, sound: 0 },
      includedInLevel: level => level.id === "a",
      _onEdgeChange: (level, edge, prior, types) => calls.push([level.id, [...types]])
    };
    callHook("updateWall", wall, { flags: { "other-module": {} } });
    assert.equal(calls.length, 0);
    callHook("updateWall", wall, { flags: { "niks-wall-height": { top: 5 } } });
    assert.deepEqual(calls, [["a", ["sight", "move"]]]);
  });

  test("the eye height moves the vision source", () => {
    const document = {
      depth: 1, parent: { grid: { distance: 5 } },
      getMovementOrigin: () => ({ elevation: 2.5 }), getVisionOrigin: () => ({ elevation: 2.5 })
    };
    const token = new foundry.canvas.placeables.Token(document);
    assert.equal(token._getVisionSourceData().elevation, 2.5);
    settings.get("eyeHeight").onChange(90);
    assert.equal(token._getVisionSourceData().elevation, 4.5);
    settings.get("eyeHeight").onChange(50);
  });
});
