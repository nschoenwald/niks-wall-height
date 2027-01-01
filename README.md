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

- **Foundry VTT**: V14, build 14.371 or newer
- **System**: System-agnostic
- **Optional**: [libWrapper](https://github.com/ruipin/fvtt-lib-wrapper) is used when active
- **Works with**: [Nik's Wall Enhancement](https://github.com/nschoenwald/niks-wall-enhancement), Monk's Wall Enhancement, Monk's Little Details and Simple Cover 5e (see [Other Modules](#working-with-other-modules))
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
- **Bottom and Top are the same**: the wall blocks no sight, light or sound, and only stops tokens whose body crosses
  that elevation.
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

The wall height applies to everything that walls restrict: sight, light, darkness, sound, movement and regions.

- **Vision**: A token sees past a wall when its eyes are above the top or below the bottom. Foundry places a token's
  eyes at half the token's height (its elevation plus half its depth), so a medium token standing on the ground does
  not see over a 1.5 m wall, but a token standing on a crate does. The world setting **Eye Height** raises the eyes,
  from 50% (the default) up to 100% of the token's height. At 90%, a 5 ft tall creature sees from 4.5 ft and looks
  over a 3 ft wall. It has no effect on tokens whose eyes another module has already moved, such as Midi QOL.
- **Seeing other tokens**: Whether a token can see another token is checked along the line from the viewer's eyes to
  the target, at the height where that line crosses each wall. A token standing on a ledge, a tall creature or a
  flier behind a wall can be seen from below when the line passes over the wall's top, even though the wall blocks
  the viewer's sight of the ground behind it. Example: a medium token on the ground 30 ft from a 10 ft cliff sees a
  medium token on top of the cliff while that one stands within about 10 ft of the edge. The target still has to be
  lit or within darkvision range as usual. The world setting **See Tokens over Walls** (on by default) turns this off;
  a wall taller than the viewer's eyes then hides every token behind it.
- **Hiding from above**: By default a wall hides nothing from a token whose eyes are above it. With the world setting
  **Walls Hide Tokens from Above** (off by default), the line between the two counts here as well: a flier no longer
  sees a creature hugging the far side of a high wall, just as that creature doesn't see the flier. This also applies
  to doors and map notes. The ground behind the wall stays visible.
- **Lights, darkness and sounds**: A light, darkness source or sound above the top or below the bottom of a wall
  shines or is heard past it.
- **Movement**: A token can move past a wall when its whole body, from its feet to its head, is above the top or
  below the bottom at the point where it crosses the wall. A token standing exactly on top of a wall passes it, and so
  does a token exactly as tall as the opening below the wall.
  Movement that climbs or descends is checked at the elevation where it crosses the wall.
- **Regions**: The area of a region restricted by walls ignores walls that are above or below the region's own
  elevation. A region that reaches the ground is checked at the ground.

The visible area of the map (and the fog of war) stays flat: a token sees the ground behind a wall only when its eyes
are above or below the wall. Tokens behind the wall can still be seen, as described above.

Changing a wall's height updates vision, lighting, sound, planned movement and restricted regions right away.

### Solid Regions

Foundry's region behavior **Define Surface** adds a horizontal surface at a region's bottom or top. Such a surface has
no sides: two creatures on the ground see each other straight through a hill. Open the behavior's configuration and use
the section **Solid Region and Ground (Nik's Wall Height)**:

- **Solid Sides**: The region also blocks along its outline, from its Bottom to its Top. It blocks light, sight and
  sound as far as the behavior restricts them. The sides follow the region when you move or reshape it.
- **Sides Block Movement**: Tokens can't walk into the region from the side. Off by default, so they can walk up a hill.

Solid sides always hide creatures behind them from tokens above, independent of the setting **Walls Hide Tokens from
Above**. They have no effect on regions attached to a token or restricted by walls.

### Ground Elevation

Two more options in the same section:

- **Raise Entering Tokens**: A token standing on the ground is raised onto the surface when it enters the region. This
  costs no movement. New tokens placed in the region start on its surface, too.
- **Lower Leaving Tokens**: A token standing on the surface is lowered to the ground below when it leaves the region.

The region's own elevation decides who is raised: only tokens between its Bottom and Top.

| Region | Bottom | Top | Placement | Options |
|---|---|---|---|---|
| Hill, 10 ft high | 0 | 10 | Top | Solid Sides, Raise, Lower |
| Cliff or platform to climb | 0 | 10 | Top | Solid Sides, Sides Block Movement |
| Bridge at 10 ft, with space underneath | 10 | 10 | Bottom | none needed |

- Flying, burrowing and hovering tokens (any token not standing on the ground or a surface) keep their elevation. So do
  movements for which you choose an elevation yourself.
- The center of the token decides whether it is inside. Stairs work with several regions, each on top of the last.
- While dragging, the ruler still shows the old elevation. The token changes it as it moves.
- Other behaviors of the region, such as difficult terrain, only affect tokens within its elevation range. A token on
  top usually isn't.
- **D&D 5e falling**: Leave **Lower Leaving Tokens** off for cliffs, so the system can mark a token walking off the edge
  as falling. Once a scene has a surface that restricts movement, the system only knows those surfaces as ground. Add a
  region with a surface at ground level, too.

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

**[Nik's Wall Enhancement](https://github.com/nschoenwald/niks-wall-enhancement)**

- **Freehand walls** and **converted drawings** get the height for new walls from the wall palette, like walls you draw.
- **Split** walls keep their height in both parts. Walls you **drag together**, **join** or move with the arrow keys
  keep theirs, too.
- **Wall Scene** walls the scene edge without a height, so the edge always blocks.

**Monk's Wall Enhancement**

- **Freehand walls** and walls created by **double-click splitting** get the same height as the drawn or split wall.
- **Convert To Walls** (Drawings controls) gives the new walls the height for new walls from the wall palette, like
  walls you draw.
- **Wall Scene** (Scene Configuration) walls the scene edge without a height, so the edge always blocks.
- **One-way doors**: a token, light or sound above or below a one-way door ignores it, like any other wall.
- **Drag points together** and **Join wall points** keep the height of the moved walls, and the labels follow.
- With **Toggle Walls Display**, height labels show together with the walls outside the Walls layer.

**Simple Cover 5e**

- Works without changes. Cover and line of sight from Simple Cover respect wall heights. The **Eye Height** setting
  doesn't change them.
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

All modules by Nik, with what they do: **[nschoenwald.github.io](https://nschoenwald.github.io/)**
