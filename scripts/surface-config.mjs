// Options in the sheet of core's Define Surface region behavior. Saved as flags of the behavior by the sheet's own
// submit.

import { MOD_ID } from "./constants.mjs";

const { createCheckboxInput, createFormGroup } = foundry.applications.fields;
/** The options, and the option each one depends on. */
const OPTIONS = { solid: null, solidMove: "solid", raise: null, lower: null };

function onRenderRegionBehaviorConfig(app, element) {
  if ((app.document.type !== "defineSurface") || element.querySelector(`fieldset.${MOD_ID}`)) return;
  const inputs = {};
  const fieldset = document.createElement("fieldset");
  fieldset.classList.add(MOD_ID);
  const legend = document.createElement("legend");
  legend.innerText = game.i18n.localize("NWH.SurfaceConfig.Legend");
  fieldset.append(legend);
  for (const key of Object.keys(OPTIONS)) {
    inputs[key] = createCheckboxInput({
      id: `${app.id}-${MOD_ID}-${key}`,
      name: `flags.${MOD_ID}.${key}`,
      value: app.document.flags[MOD_ID]?.[key] ?? false
    });
    fieldset.append(createFormGroup({
      label: game.i18n.localize(`NWH.SurfaceConfig.${key}.Label`),
      hint: game.i18n.localize(`NWH.SurfaceConfig.${key}.Hint`),
      rootId: app.id,
      input: inputs[key]
    }));
  }
  const updateDisabled = () => {
    for (const [key, parent] of Object.entries(OPTIONS)) {
      inputs[key].disabled = !app.isEditable || (!!parent && !inputs[parent].checked);
    }
  };
  fieldset.addEventListener("change", updateDisabled);
  updateDisabled();
  const anchor = Array.from(element.querySelectorAll(".standard-form > fieldset")).at(-1);
  if (anchor) anchor.after(fieldset);
  else (element.querySelector(".standard-form") ?? element).append(fieldset);
}

export function registerSurfaceConfig() {
  Hooks.on("renderRegionBehaviorConfig", onRenderRegionBehaviorConfig);
}
