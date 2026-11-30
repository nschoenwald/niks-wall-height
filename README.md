# Nik's Wall Height

![Foundry v14](https://img.shields.io/badge/Foundry-v14-orange)
[![Latest Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-wall-height/latest/module.zip?label=latest%20downloads)](https://github.com/nschoenwald/niks-wall-height/releases/latest)
[![Total Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-wall-height/module.zip?label=total%20downloads)](https://github.com/nschoenwald/niks-wall-height/releases)

**Nik's Wall Height** gives walls a bottom and a top elevation. Anything above or below a wall ignores it: a token
flying over a hedge, a lantern hanging above a low wall, a giant looking over a fence.

Foundry V14's Scene Levels split a scene into floors, but within a level every wall reaches from the floor to the
ceiling. This module adds the missing part: walls that are only as tall as you say.

---

## Compatibility

- **Foundry VTT**: V14
- **System**: System-agnostic
- **Optional**: [libWrapper](https://github.com/ruipin/fvtt-lib-wrapper) is used when active
- **Works with**: Monk's Wall Enhancement, Monk's Little Details and Simple Cover 5e (see [Other Modules](#working-with-other-modules))
- **Languages**: English, German and French, see [Languages](#languages).

---

## Features

### Wall Height in the Wall Configuration

Open a wall's configuration. A **Wall Height** section below the Levels selection has two fields, in the scene's grid
units:

- **Bottom**: the wall starts at this elevation. Empty means it reaches all the way down.
- **Top**: the wall ends at this elevation. Empty means it reaches all the way up.

A wall with both fields empty behaves exactly as in core Foundry. The height is an absolute elevation, the same scale
as token elevation, and applies on every level the wall belongs to. A top below the bottom is ignored.

Examples:

| Wall | Bottom | Top |
|---|---|---|
| Low wall, hedge, fence (1.5 m / 5 ft) | empty | 1.5 / 5 |
| Wall of a raised platform at elevation 10 | empty | 10 |
| Overhang or balcony floor edge from 10 to 12 | 10 | 12 |

Below the fields, the sheet shows the elevation range of the wall's levels (a wall without levels is on every level).
It warns while you type when:

- **Top is below Bottom**: the height is ignored and the wall blocks at every elevation.
- **Bottom or Top lies outside the wall's levels**: a wall never reaches into a level it isn't assigned to, so the
  value only matters for tokens and sources whose elevation is outside their own level's range (token elevation isn't
  tied to the level, so a token can fly above its level's top). To make a wall reach into another level, assign it to
  that level too.
- **The whole range lies outside the wall's levels**: the wall then blocks nothing at elevations within those levels.

Saving is never prevented.

### Wall Palette: New Walls and Several Walls at Once

The **Wall Height** section also appears in Foundry's wall palette (the palette button in the Walls controls).

- **New walls**: With a drawing tool active, the Bottom and Top in the palette are the height for the walls you draw
  next. The height stays when you switch between wall types (Wall, Terrain, Window…). **Reset** clears it. The
  height is stored per browser, like the rest of the palette.
- **Several walls at once**: With the **Select** tool, select walls and open the palette. Fields where the selected
  walls differ show *Multiple Values*. Change Bottom or Top and click **Apply**: only the fields you changed are applied
  to every selected wall. Clearing a field and applying removes that limit.
- **Clone Settings** copies the height the selected walls share to the height for new walls.

### What the Height Affects

The wall height applies to everything that walls restrict: sight, light, darkness, sound and movement.

- **Vision**: A token sees past a wall when its eyes are above the top or below the bottom. Foundry places a token's
  eyes at half the token's height (its elevation plus half its depth), so a medium token standing on the ground does
  not see over a 1.5 m wall, but a token standing on a crate does.
- **Seeing other tokens**: Whether a token can see another token is checked along the line from the viewer's eyes to
  the target, at the height where that line crosses each wall. A token standing on a ledge, a tall creature or a
  flier behind a wall can be seen from below when the line passes over the wall's top, even though the wall blocks
  the viewer's sight of the ground behind it. Example: a medium token on the ground 30 ft from a 10 ft cliff sees a
  medium token on top of the cliff while that one stands within about 10 ft of the edge. The target still has to be
  lit or within darkvision range as usual. The world setting **See Tokens over Walls** (on by default) turns this off;
  a wall taller than the viewer's eyes then hides every token behind it.
- **Lights, darkness and sounds**: A light, darkness source or sound above the top or below the bottom of a wall
  shines or is heard past it.
- **Movement**: A token can move past a wall when its whole body, from its feet to its head, is above the top or
  below the bottom at the point where it crosses the wall. A token standing exactly on top of a wall passes it.
  Movement that climbs or descends is checked at the elevation where it crosses the wall.

The visible area of the map (and the fog of war) stays flat: a token sees the ground behind a wall only when its eyes
are above or below the wall. Tokens behind the wall can still be seen, as described above.

Changing a wall's height updates vision, lighting, sound and planned movement right away.

### Height Labels

On the Walls layer, walls with a height show their range at their midpoint (`≤ 5 ft`, `≥ 10 ft`, `10–12 ft`). The
labels can be turned off with the client setting **Show Wall Height Labels**.

To keep curves and round towers made of many short walls readable, walls shorter than one grid space don't show a
label. Their label still appears while the wall is hovered or selected, or while all objects are highlighted (hold
**Alt**). The client setting **Minimum Wall Length for Labels** changes the length in grid spaces; 0 labels every
wall.

---

## Notes

- Works within Foundry's native Scene Levels: a wall still only exists on the levels it is assigned to, and floors and
  ceilings (level surfaces) are handled by core as before.
- Other modules that compute vision through Foundry's polygon backend (for example vision and detection mode modules)
  get the wall heights automatically.

### Working with Other Modules

**Monk's Wall Enhancement**

- **Freehand walls** and walls created by **double-click splitting** get the same height as the drawn or split wall.
- **Convert To Walls** (Drawings controls) gives the new walls the height for new walls from the wall palette, like
  walls you draw.
- **Wall Scene** (Scene Configuration) walls the scene edge without a height, so the edge always blocks.
- **One-way doors**: a token, light or sound above or below a one-way door ignores it, like any other wall.
- **Drag points together** and **Join wall points** keep the height of the moved walls, and the labels follow.
- With **Toggle Walls Display**, height labels show together with the walls outside the Walls layer.

**Simple Cover 5e**

- Works without changes. Cover and line of sight from Simple Cover respect wall heights.
- Simple Cover draws its lines between the middle heights of the attacker and the target (half the token's height
  above its elevation, less when prone). A wall only gives cover if a line crosses it below its Top. Example: two
  Medium creatures (5 ft) on the ground draw their lines at 2.5 ft, so a wall up to 3 ft gives cover, a wall up to
  2 ft doesn't.
- Lines that rise or fall between creatures at different elevations are checked at the height where they cross the
  wall, so a creature on a balcony can shoot over a low parapet.

---

## Languages

🇬🇧 English · 🇩🇪 Deutsch · 🇫🇷 Français (thanks Kameleau)

Translations into other languages by native speakers are welcome as an issue or pull request.

---

## Modules by Nik

### 🧩 Nik's Tweaks
* **[Nik's Foundry Tweaks](https://github.com/nschoenwald/niks-foundry-tweaks)** – System-independent quality-of-life tweaks and the shared settings dashboard of Nik's Tweaks modules.

### 🎲 D&D 5e Specific
* **[Nik's DnD5e Tweaks](https://github.com/nschoenwald/niks-dnd5e-tweaks)** – Consolidated collection of quality-of-life enhancements and combat automation tweaks for DnD5e.
* **[Nik's Give & Take](https://github.com/nschoenwald/niks-give-and-take)** – Players hand items and money to other characters and the party, and take them from the party's stash.

### ⚔️ Combat & Token Tools
* **[Nik's Action HUD](https://github.com/nschoenwald/niks-action-hud)** – Sleek, modern canvas-docked Action HUD for quick access to attacks, spells, inventory, and utility rolls.
* **[Nik's Effects Panel](https://github.com/nschoenwald/niks-effects-panel)** – Floating panel next to the sidebar that shows the selected token's active effects, to check, disable or remove them without opening the character sheet.
* **[Nik's Token Tags](https://github.com/nschoenwald/niks-token-tags)** – Automatically numbers duplicate combatant NPCs (A, B, C…) with color-coded letter overlays.
* **[Nik's Shared NPC Initiative](https://github.com/nschoenwald/niks-shared-npc-initiative)** – Groups NPCs of the same type in combat so they share a single initiative roll.
* **[Nik's Movement Control](https://github.com/nschoenwald/niks-movement-control)** – GM controls to toggle player movement and automatically restrict/allow movement on combat start and end.
* **[Nik's Token Motion](https://github.com/nschoenwald/niks-token-motion)** – Tokens hop square by square like miniatures, lift and set down like chess pieces, or glide smoothly, and long moves no longer crawl across the map.
* **[Nik's Tiny Change Logs](https://github.com/nschoenwald/niks-tiny-changelogs)** – Compact, single-line chat messages logging token HP and Temp HP changes.

### 🎨 Visuals & Display
* **[Nik's Dynamic Roll Area](https://github.com/nschoenwald/niks-dynamic-roll-area)** – Dynamically restricts Dice So Nice 3D dice rolling area to exclude the sidebar / chat log across all screen resolutions and window sizes.

### ⚙️ Utilities & System Management
* **[Nik's Settings Locks](https://github.com/nschoenwald/niks-settings-locks)** – Soft-lock and hard-lock client settings and keybindings across all connected players.
* **[Nik's Compendium Search Tweaks](https://github.com/nschoenwald/niks-compendium-search-tweaks)** – Configure which compendium packs are included or excluded from native sidebar search.
* **[Nik's Copy Environment](https://github.com/nschoenwald/niks-copy-environment)** – Copy the list of systems, modules, and versions, and export/import game and player settings.
* **[Nik's Show & Tell](https://github.com/nschoenwald/niks-show-and-tell)** – Share popout images to chat and paste image files directly into chat messages.
* **[Nik's Zoom / Pan Options](https://github.com/nschoenwald/niks-zoom-pan-options)** – Touchpad and scroll wheel pan/zoom controls and canvas navigation enhancements.
* **[Nik's Scene Transformations](https://github.com/nschoenwald/niks-scene-transformations)** – Rotate scenes or add playable space around them, with tokens, walls, lights, tiles and regions moved along so everything stays in place.
* **[Nik's Wall Height](https://github.com/nschoenwald/niks-wall-height)** – Give walls a bottom and top elevation, so tokens, lights and sounds above or below a wall ignore it.
* **[Nik's Scene Defaults](https://github.com/nschoenwald/niks-scene-defaults)** – Set your own defaults for new scenes (grid, vision, fog, lighting, background and more), so you don't have to change them on every scene.
