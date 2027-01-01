// Runs the module's wrappers on Foundry's own polygon and detection code.

import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  addRegion, available, callHook, canSee, createScene, edgeChanges, MAX_RADIUS, moveCollides, settings, setup, Sweep
} from "./foundry.mjs";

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

  describe("solid sides of regions", () => {
    const hill = [3000, 2500, 3500, 3500];
    const sideEdges = level => [...level.edges.values()].filter(e => e.object?.documentName === "RegionSides");

    test("block sight up to the region's top, in every direction", () => {
      createScene();
      const region = addRegion("hill", hill, [0, 10], {});
      callHook("createRegion", region);
      assert.equal(canSee(at(2400, 2.5), at(4000, 2.5, 3003)), true, "a surface alone has no sides");
      region.behaviors[0].flags["niks-wall-height"].solid = true;
      callHook("updateRegionBehavior", { scene: canvas.scene });
      assert.equal(canSee(at(2400, 2.5), at(4000, 2.5, 3003)), false, "through the hill");
      assert.equal(canSee(at(2400, 2.5), at(3050, 12.5, 3003)), true, "near the edge on top");
      assert.equal(canSee(at(2400, 2.5), at(3400, 12.5, 3003)), false, "further back on top");
      assert.equal(canSee(at(3250, 12.5), at(4500, 12.5, 3003)), true, "from the top");
      assert.equal(canSee(at(2400, 2.5), at(4000, 2.5, 5900)), true, "past the hill");
    });

    test("hide targets from above without the setting for walls", () => {
      createScene([{ c: [1000, 2000, 1000, 4000], top: 10 }]);
      callHook("createRegion", addRegion("hill", hill, [0, 10], { solid: true }));
      assert.equal(canSee(at(2400, 12.5), at(3550, 2.5, 3003)), false, "behind the hill");
      assert.equal(canSee(at(1400, 12.5), at(950, 2.5, 3003)), true, "walls still follow the setting");
    });

    test("only block movement when asked to", () => {
      createScene();
      const region = addRegion("hill", hill, [0, 10], { solid: true });
      callHook("createRegion", region);
      assert.equal(moveCollides(at(2900, 0), at(3100, 0)), false);
      region.behaviors[0].flags["niks-wall-height"].solidMove = true;
      callHook("updateRegionBehavior", { scene: canvas.scene });
      assert.equal(moveCollides(at(2900, 0), at(3100, 0)), true);
      assert.equal(moveCollides(at(2900, 10), at(3100, 10)), false, "onto the top");
    });

    test("follow the region and report what changed once", () => {
      const level = createScene();
      const region = addRegion("hill", hill, [0, 10], { solid: true }, { system: { sound: false } });
      edgeChanges.length = 0;
      callHook("createRegion", region);
      assert.equal(sideEdges(level).length, 4);
      assert.deepEqual(edgeChanges, [["level", ["darkness", "light", "sight"]]]);
      callHook("updateRegion", region);
      assert.equal(edgeChanges.length, 1, "nothing changed");
      region.elevation = { bottom: 0, top: 20 };
      callHook("updateRegion", region);
      assert.equal(sideEdges(level)[0].object.flags["niks-wall-height"].top, 20);
      assert.equal(sideEdges(level).length, 4);
      region.restriction.enabled = true;
      callHook("updateRegion", region);
      assert.equal(sideEdges(level).length, 0, "restricted by walls");
      region.restriction.enabled = false;
      callHook("updateRegion", region);
      canvas.scene.regions.delete("hill");
      callHook("deleteRegion", region);
      assert.equal(sideEdges(level).length, 0);
    });
  });

  describe("ground elevation", () => {
    const hill = [300, 0, 600, 100];
    const move = async (source, waypoints, { changes = {}, options = {}, ...token } = {}) => {
      const doc = Object.assign(new foundry.documents.TokenDocument(source), token);
      await doc._preUpdate(changes, waypoints ? { ...options, movement: { token: { waypoints } } } : options);
      return doc.received?.map(w => [w.x / 100, w.elevation, w.action]);
    };
    const walkTo = (x, data) => [{ x: x * 100, y: 0, checkpoint: true, ...data }];

    test("entering raises at the edge, leaving lowers only when asked to", async () => {
      createScene();
      const region = addRegion("hill", hill, [0, 10], { raise: true });
      const raised = [[3, 0, "walk"], [3, 10, "displace"]];
      assert.deepEqual(await move({}, walkTo(4)), [...raised, [4, 10, "walk"]]);
      assert.deepEqual(await move({}, walkTo(3)), raised);
      assert.deepEqual(await move({}, walkTo(8)), [...raised, [8, 10, "walk"]], "stays up");
      region.behaviors[0].flags["niks-wall-height"].lower = true;
      assert.deepEqual(await move({}, walkTo(8)), [...raised, [6, 10, "walk"], [6, 0, "displace"], [8, 0, "walk"]]);
      assert.deepEqual(await move({ x: 500, elevation: 10 }, walkTo(6)), [[6, 10, "walk"], [6, 0, "displace"]]);
    });

    test("the checkpoint moves to the last waypoint", async () => {
      createScene();
      addRegion("hill", hill, [0, 10], { raise: true });
      const doc = new foundry.documents.TokenDocument();
      await doc._preUpdate({}, { movement: { token: { waypoints: walkTo(3) } } });
      assert.deepEqual(doc.received.map(w => w.checkpoint), [false, true]);
    });

    test("later waypoints continue from the new elevation, and the result is stable", async () => {
      createScene();
      addRegion("hill", hill, [0, 10], { raise: true });
      const doc = new foundry.documents.TokenDocument();
      await doc._preUpdate({}, { movement: { token: { waypoints: [{ x: 300, y: 0 }, { x: 500, y: 0 }] } } });
      const path = doc.received;
      assert.deepEqual(path.map(w => w.elevation), [0, 10, 10]);
      assert.equal(path[2].action, "walk");
      const next = new foundry.documents.TokenDocument({ x: 300, elevation: 10 });
      const rest = [path[2]];
      await next._preUpdate({}, { movement: { token: { waypoints: rest } } });
      assert.equal(next.received, rest, "continued movement isn't changed again");
    });

    test("leaves other movement alone", async () => {
      createScene();
      addRegion("hill", hill, [0, 10], { raise: true, lower: true });
      const unchanged = async (...args) => assert.equal((await move(...args)).length, 1);
      await unchanged({}, walkTo(4, { action: "fly" }));
      await unchanged({ elevation: 5 }, walkTo(4));
      await unchanged({}, walkTo(4, { elevation: 20 }));
      await unchanged({}, walkTo(4), { options: { isUndo: true } });
      createScene();
      addRegion("bridge", hill, [10, 12], { raise: true, lower: true }, { system: { placement: "bottom" } });
      await unchanged({}, walkTo(4));
      assert.deepEqual(await move({ elevation: 10, x: 400 }, walkTo(5)), [[5, undefined, undefined]]);
    });

    test("teleporting and jumping only look at the destination", async () => {
      createScene();
      addRegion("hill", hill, [0, 10], { raise: true });
      for (const action of ["blink", "jump"]) {
        assert.equal((await move({}, walkTo(8, { action }))).length, 1, action);
        assert.deepEqual(await move({}, walkTo(4, { action })), [[4, 0, action], [4, 10, "displace"]]);
      }
    });

    test("steps, plain updates and new tokens", async () => {
      createScene();
      addRegion("low", [300, 0, 600, 100], [0, 5], { raise: true, lower: true });
      addRegion("high", [500, 0, 600, 100], [5, 10], { raise: true, lower: true });
      assert.deepEqual((await move({}, walkTo(5))).filter(w => w[2] === "displace"), [[3, 5, "displace"], [5, 10, "displace"]]);
      assert.deepEqual(await move({ x: 500, elevation: 10 }, walkTo(4)), [[4, 10, "walk"], [4, 5, "displace"]]);
      assert.deepEqual(await move({ x: 200 }, null, { changes: { x: 300 } }), [[3, 0, "walk"], [3, 5, "displace"]]);
      assert.equal(await move({}, null, { changes: { name: "x" } }), undefined);
      const token = new foundry.documents.TokenDocument({ x: 500 });
      callHook("preCreateToken", token, {}, {});
      assert.equal(token._source.elevation, 10);
    });

    test("works without a grid", async () => {
      createScene();
      canvas.scene.grid.isGridless = true;
      addRegion("hill", hill, [0, 10], { raise: true });
      const path = await move({}, walkTo(4));
      assert.deepEqual(path.map(w => w.slice(1)), [[0, "walk"], [10, "displace"], [10, "walk"]]);
      assert.ok((path[0][0] >= 2.5) && (path[0][0] <= 2.76));
    });
  });
});
