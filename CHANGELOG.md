# Changelog

All notable changes to this project will be documented in this file.

## 14.6.0

### Added
- **Solid Regions**: Regions with Foundry's Define Surface behavior can now have solid sides. Hills, platforms and buildings then block sight, light and sound from the side as well, without drawing walls around them, and follow the region when it is moved or reshaped. Blocking movement is a separate option.
- **Ground Elevation**: Tokens standing on the ground can be raised onto a region's surface when they enter it, and lowered again when they leave. Flying and burrowing tokens are left alone. New tokens placed in such a region start on its surface.
- All four options are off by default. Find them in the configuration of a region's Define Surface behavior.

## 14.5.0

### Added
- **Eye Height**: A new world setting raises the eyes of all tokens, from the middle of the token (as before) up to its full height. At 90%, a 5 ft tall creature can look over a 3 ft wall. Cover isn't affected.
- **Walls Hide Tokens from Above**: With this new world setting, a wall also hides creatures behind it from a token above it when the line between the two runs into the wall. Off by default.
- The wall configuration warns when Bottom and Top are the same.

### Fixed
- **Magical Darkness**: On maps with wall heights, tokens inside magical darkness could see creatures of another size or elevation outside of it when used with Nik's Vision 5e.
- **Regions**: Regions restricted by walls now update when a wall's height changes, and use their own elevation, so an area high up is no longer cut off by low walls.
- **Movement**: A token exactly as tall as the opening below a wall can now pass under it. Tokens standing exactly on top of a wall are no longer blocked at some fractional elevations.
- Clicking the Bottom and Top labels in the wall palette now selects their field for new walls.

### Improved
- **Performance**: Seeing tokens over walls takes far less work, most noticeably on maps with many walls.

### Changed
- Requires Foundry 14.371 or newer.

## 14.4.1

- Verified with Foundry 14.371. Nothing else changes.

## 14.4.0

- The module is now available in French, reviewed by Kameleau. Thank you!

## 14.3.0

### Added
- **Seeing Tokens on Ledges**: A token can now see a token standing on a ledge, a tall creature or a flier behind a wall that is taller than its own eyes, as long as the line between the two passes over the top of the wall. Before, such a wall hid everything behind it unless the viewer's eyes were above it. The ground behind the wall stays hidden. The new world setting **See Tokens over Walls** (on by default) turns this off.

### Improved
- **Simple Cover 5e**: Checked to work together; no changes needed. Cover and line of sight from Simple Cover respect wall heights. See the README for how low walls affect cover.

### Changed
- **Performance**: Height labels are no longer created for players, who can't see them, and wall refreshes do less work.

## 14.2.1
### Removed
- Removed the French, Spanish, Italian, Brazilian Portuguese, Japanese, Polish and Czech translations. They were machine-translated and never checked by a native speaker. Players who use Foundry in one of these languages now see this module in English. Translations by native speakers are welcome as an issue or pull request.

## 14.2.0

- The module is now available in German, French, Spanish, Italian, Brazilian Portuguese, Japanese, Polish and Czech.

## 14.1.0

### Added
- **Monk's Wall Enhancement**: Walls made with Convert To Walls get the height for new walls from the wall palette, like walls you draw. Freehand walls, split walls and one-way doors work with wall heights.
- **Monk's Little Details**: Checked to work together; no changes needed.

### Improved
- **Reliability with Other Modules**: Wall heights now always apply, even when another module changes which walls block vision or movement and libWrapper isn't installed.

## 14.0.0

### Added
- **Wall Height**: Walls get a Bottom and Top elevation in their configuration. Tokens, lights, darkness sources and sounds above or below a wall ignore it for vision, light, sound and movement.
- **Level Range Warning**: The wall configuration shows the elevation range of the wall's levels and warns when the height lies outside it or Top is below Bottom.
- **Wall Palette**: Set the height for new walls in the wall palette; it stays when switching wall types. With the Select tool, the palette changes the height of all selected walls at once.
- **Seeing Over Walls**: Whether a token can see another token takes both elevations into account, so a tall or flying creature behind a low wall can be spotted.
- **Height Labels**: Walls with a height show their range on the Walls layer. Walls shorter than one grid space only show it when hovered, selected or highlighted (the length can be changed). Labels can be turned off in the module settings.
