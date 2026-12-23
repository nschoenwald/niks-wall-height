import assert from "node:assert/strict";
import test from "node:test";
import { getEyeElevation } from "../scripts/eyes.mjs";
import { getWallHeight, mayEnterRange, mayLeaveRange, passesWall } from "../scripts/heights.mjs";

const wall = (bottom, top) => ({ documentName: "Wall", flags: { "niks-wall-height": { bottom, top } } });

test("wall heights are read from the flags", () => {
  assert.deepEqual(getWallHeight(wall(null, 10)), { bottom: -Infinity, top: 10 });
  assert.equal(getWallHeight(wall(null, null)), null);
  assert.equal(getWallHeight(wall(10, 5)), null, "inverted ranges are ignored");
  assert.equal(getWallHeight({ documentName: "AmbientLight", flags: {} }), null);
});

test("a point is blocked from the bottom (inclusive) to the top (exclusive)", () => {
  const height = { bottom: 5, top: 10 };
  assert.deepEqual([4.9, 5, 9.9, 10].map(z => passesWall(height, z)), [true, false, false, true]);
});

test("a body passes a wall it only touches", () => {
  const height = { bottom: 5, top: 10 };
  assert.equal(passesWall(height, 2.5, 2.5), true, "5 ft token under a wall starting at 5 ft");
  assert.equal(passesWall(height, 2.6, 2.5), false);
  assert.equal(passesWall(height, 12.5, 2.5), true, "standing on top");
  assert.equal(passesWall(height, 12.4, 2.5), false);
});

test("fractional elevations don't suffer from rounding", () => {
  for (const distance of [1, 1.5, 2, 5]) {
    for (const depth of [0.5, 1, 2, 3]) {
      const half = (depth * distance) / 2;
      for (let i = 1; i <= 1000; i++) {
        const z = i / 10;
        assert.ok(passesWall({ bottom: -Infinity, top: z }, z + half, half), `on top of ${z}`);
        assert.ok(passesWall({ bottom: z + (2 * half), top: Infinity }, z + half, half), `below ${z + (2 * half)}`);
      }
    }
  }
});

test("lines that can leave or enter a wall's range", () => {
  const height = { bottom: 5, top: 10 };
  assert.equal(mayLeaveRange(height, 7, 12), true);
  assert.equal(mayLeaveRange(height, 7, 9), false);
  assert.equal(mayLeaveRange(height, 12, 20), false, "the wall didn't block to begin with");
  assert.equal(mayEnterRange(height, 12, 7), true);
  assert.equal(mayEnterRange(height, 12, 2), true, "through the whole range");
  assert.equal(mayEnterRange(height, 12, 11), false);
  assert.equal(mayEnterRange(height, 2, 4), false);
  assert.equal(mayEnterRange(height, 2, 12), true);
});

test("eye height", () => {
  assert.equal(getEyeElevation(2.5, 2.5, 5, 50), 2.5);
  assert.equal(getEyeElevation(2.5, 2.5, 5, 90), 4.5);
  assert.equal(getEyeElevation(5, 2.5, 5, 90), 5, "already moved by another module");
});
