# Presets

The **Load preset…** menu in the page header lists *Default* (built in) and every file in this
folder that is named in `index.json`. Picking one asks first, then replaces every setting.

## Add a preset

1. Copy one of the files here to a new file, for example `deck-box.json`. Or set the tray up in the
   generator and export it: the download holds a `preset.json` with exactly these settings.
2. Change `name` (shown in the menu), `description` (shown before loading) and `settings`.
3. Add the file name to `index.json`. The menu shows the presets in that order, after *Default*.
4. Run `npm test`: it checks every preset (see below).

```json
{
  "name": "Deck box",
  "description": "One 60-card deck per pocket: 2 layers of 3 pockets, double-sleeved cards.",
  "settings": {
    "layers": 2,
    "stack": 45
  }
}
```

`settings` only lists what differs from the defaults; everything else keeps its default value.
A preset sets everything, including the card size: list the card size too if it differs from the
default (double-sleeved standard cards, 67 × 92 × 0.7 mm). Card size presets for reference:

| Cards | `cardW` | `cardL` | `cardT` |
|---|---|---|---|
| Standard unsleeved | 63 | 88 | 0.31 |
| Standard single-sleeved | 66 | 91 | 0.55 |
| Standard double-sleeved | 67 | 92 | 0.7 |
| Japanese size | 59 | 86 | 0.31 |

Cards per pocket ≈ `stack` ÷ `cardT`. Mind the printer bed: one layer is as wide as all its pockets
together, about 23 cm at 3 pockets of standard cards. More pockets need a large bed (the
*Prerelease* preset, 5 pockets, is about 35 cm wide); say so in the description.

## Checks

`npm test` (`tests/check.mjs`) loads every preset in `index.json` and fails when a file is missing,
a key is unknown, a value has the wrong type or is outside its range, or the tray would not work
(a red error in the page). In the page itself a broken value is clamped or dropped, and a file
that cannot be read is left out of the menu (with a warning in the browser console).

## All settings

Keys, labels and ranges as in `js/settings.js` (the tests check that every key is listed here).

| Key | Setting | Range | Default |
|---|---|---|---|
| **Cards & pockets** | | | |
| `cardW` | Card width | 40 … 100 mm | 67 |
| `cardL` | Card length | 60 … 130 mm | 92 |
| `clr` | Clearance per side | 0 … 5 mm | 1 |
| `cardT` | Card thickness (with sleeves) | 0.2 … 1.2 mm | 0.7 |
| `stack` | Pocket height | 8 … 80 mm | 20 |
| `n` | Pockets per layer | 1 … 8 | 3 |
| **Layers & alignment** | | | |
| `layers` | Layers | 1 … 8 | 3 |
| `setback` | Step forward per layer | 10 … 140 mm | 57 |
| `pivot` | Pivot offset from centre (±) | -70 … 70 mm | 0 |
| `gap` | Gap between layers | 0 … 3 mm | 0.1 |
| **Curves** | | | |
| `scoop` | Finger scoop depth | 0 … 45 mm | 45 |
| `scoopW` | Finger scoop width | 20 … 200 % | 99 |
| `divR` | Divider front radius | 0 … 45 mm | 30 |
| `endRb` | Back corner radius (outside) | 0 … 40 mm | 5 |
| `backRi` | Back corner radius (inside) | 0 … 40 mm | 1 |
| `endRf` | Front corner radius | 0 … 40 mm | 10 |
| **Top edge** | | | |
| `edgeD` | Edge depth from back | 3 … 140 mm | 30 |
| `edgeT` | Edge thickness | 0.4 … 6 mm | 2 |
| `edgeS` | Edge scoop depth | 0 … 45 mm | 0 |
| `edgeW` | Edge scoop width | 20 … 200 % | 80 |
| **Lid** | | | |
| `lidT` | Lid plate thickness | 0.4 … 6 mm | 2 |
| `lidGap` | Lid clearance | 0 … 3 mm | 0.1 |
| `lidLink` | Lid gap around links | 0.3 … 6 mm | 2 |
| `nubH` | Click nub height (into the hole) | 0.2 … 1.5 mm | 0.5 |
| **Walls & hardware** | | | |
| `minW` | Minimum wall thickness | 0.4 … 3 mm | 0.8 |
| `wall` | Divider thickness | 0.4 … 4 mm | 2 |
| `floor` | Floor thickness | 0.4 … 5 mm | 2 |
| `back` | Back wall thickness | 0.4 … 5 mm | 2 |
| `endT` | End plate thickness | 3 … 15 mm | 6 |
| `pin` | Pin hole diameter | 1.5 … 8 mm | 3 |
| `barW` | Link width | 5 … 16 mm | 10 |
| `barT` | Link thickness | 2 … 6 mm | 3 |
| `round` | Edge rounding | 0 … 3 mm | 1 |
| **Options** | | | |
| `land` | Cards lie sideways (landscape) | `true` / `false` | `false` |
| `both` | Links on both sides | `true` / `false` | `true` |
| `edge` | Top edge plate at the back of each layer | `true` / `false` | `true` |
| `edgeSm` | Top edge scoop depth matches the floor scoop | `true` / `false` | `true` |
| `edgeWm` | Top edge scoop width matches the floor scoop | `true` / `false` | `true` |
| `lid` | Add a lid for the folded tray | `true` / `false` | `true` |
| `lidStyle` | Lid style: `"sleeve"` or `"clip"` | text | `"sleeve"` |
| `lidFlex` | Click nubs on the lid (experimental) | `true` / `false` | `false` |
