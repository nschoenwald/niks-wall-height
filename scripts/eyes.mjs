// World setting for the height of a token's eyes, as a percentage of the token's height.
//
// Core sees from the middle of the token. Only the elevation of the vision source is changed, not
// TokenDocument#getVisionOrigin: cover modules (Simple Cover 5e) draw their lines from that, and raising it would
// take away cover behind low walls.

import { MOD_ID } from "./constants.mjs";
import { wrapMethod } from "./wrap.mjs";

const SETTING = "eyeHeight";
const CORE_PERCENT = 50;

/** Cached, because vision sources are initialized on every animation frame of a moving token. */
let percent = CORE_PERCENT;

/**
 * The elevation of the eyes.
 * @param {number} elevation   The elevation core (or another module) sees from
 * @param {number} middle      The elevation of the token's middle
 * @param {number} bodyHeight  The token's height in grid units
 * @param {number} eyePercent  The setting
 * @returns {number}
 */
export function getEyeElevation(elevation, middle, bodyHeight, eyePercent) {
  // Already moved by something else, for example Midi QOL's vision test height
  if (Math.abs(elevation - middle) > 1e-6) return elevation;
  return middle + (bodyHeight * ((eyePercent - CORE_PERCENT) / 100));
}

function getVisionSourceData(wrapped, ...args) {
  const data = wrapped(...args);
  if (percent === CORE_PERCENT) return data;
  const doc = this.document;
  const bodyHeight = doc.depth * (doc.parent?.grid?.distance ?? 0);
  data.elevation = getEyeElevation(data.elevation, doc.getMovementOrigin().elevation, bodyHeight, percent);
  return data;
}

export function registerEyeSetting() {
  game.settings.register(MOD_ID, SETTING, {
    name: "NWH.Settings.eyeHeight.Name",
    hint: "NWH.Settings.eyeHeight.Hint",
    scope: "world",
    config: true,
    type: new foundry.data.fields.NumberField({ required: true, nullable: false, min: CORE_PERCENT, max: 100, step: 5,
      initial: CORE_PERCENT }),
    onChange: value => {
      percent = value;
      if (!canvas.ready) return;
      // Not a perception flag: that re-initializes the sources with their old data
      for (const token of canvas.tokens.placeables) token.initializeVisionSource();
    }
  });
  percent = game.settings.get(MOD_ID, SETTING);
}

export function registerEyePatches() {
  wrapMethod("foundry.canvas.placeables.Token.prototype._getVisionSourceData", getVisionSourceData);
}
