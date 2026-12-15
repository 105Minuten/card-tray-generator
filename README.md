# Card sort tray generator

A browser-based generator for a foldable, stair-shaped card sorting tray, designed for standard-size TCG cards and usable for any card size. Set the pocket size, number of layers and pockets, curves and hardware, check the tray in an orbitable 3D view with fold and lid animations, and export print-ready STL files.

**▶ Try it:** [https://105minuten.github.io/card-tray-generator/](https://105minuten.github.io/card-tray-generator/)

<!-- Screenshots live in docs/ (default settings). -->
![Open tray with links](docs/tray-open.png)
![Folded tray with the sleeve lid](docs/tray-lid.png)

## Features

- **Tray:** pocket size from card presets (standard size unsleeved, single-sleeved, double-sleeved, Japanese size) plus clearance; pockets per layer; number of layers; step forward per layer; pivot offset; gap between layers.
- **Fold mechanism:** parallelogram links. Every layer has three pivot holes A (back), B (middle) and C (front); links run from hole j on one layer to hole j-1 on the next. All layers are identical parts and the tray is the same height open and folded. Link length and hole spacing are worked out from the step and layer height. All three holes are always cut, so layers can be added later.
- **Shape:** separate front and back corner radii (the end-plate outline is the outer limit of every part), separate inside back radius, finger scoops (can be wider than the pocket), divider front radius, a top edge plate with its own or matched scoop, and global edge rounding.
- **Limits:** sliders turn red where the mechanism or the print would fail: link ends off the end plate, links colliding, walls thinner than the minimum wall thickness, corners breaking through.
- **Cards:** an estimate of cards per pocket and per tray from the card thickness.
- **Lid** for the folded tray, in two styles:
  - *Sleeve* (default): front plate, a top plate with finger notches at every inner divider, a bottom strip over the scoop openings, and side panels with a triangle parallel to the links. Slides on from the front and holds by friction.
  - *Clip-on*: front and top plate with side panels cut around the links. It slides on parallel to the links and holds by friction.
  - *Click nubs* (experimental, off by default): small domed nubs that snap into the free pin holes, with adjustable height (how far they reach into the hole); on the sleeve lid the nub sits on a spring tongue in the side triangle.
- **Viewer:** orbit and zoom, fold animation, lid animation, show/hide the lid, "stand on edges" (tilts the open tray onto its back-bottom edges), reset view.
- **Presets:** the *Load preset…* menu in the header starts from a complete setup (*Default*, *Prerelease*, *Dragon Shield sleeve boxes*, …). Presets are small JSON files in [`presets/`](presets/README.md), easy to add without touching the code. *From file…* loads a `preset.json` or the `README.txt` of an earlier download, so an old tray can be changed later.
- **Export:** a zip with `layer.stl`, `link_long.stl`, `link_short.stl`, `lid.stl` and a README with print counts, pin sizes, the assembly order and all parameters, and `preset.json` with the settings (load it again with *From file…*, or add it to `presets/`).

Settings are remembered in your browser (localStorage).

## Run it locally

It is a static page with plain JavaScript modules and no build step. three.js 0.160 is loaded from jsDelivr. Browsers don't load module files from `file://`, so serve the folder:

```sh
npx serve .        # or: python3 -m http.server
```

then open the address it prints (for example `http://localhost:3000`). In VS Code the *Live Server* extension does the same.

## Project layout

```
index.html          page markup, import map for three.js
css/style.css       styles
js/main.js          entry point: wires everything together
js/settings.js      parameter table (sliders, ranges, defaults), card size presets, checks for saved settings and presets
js/core/            geometry and checks: pure functions, no DOM, no three.js
  mechanism.js        derived sizes (derive), links, part counts
  polygon.js          2D polygon helpers (arcs, offsets, fillets)
  solid.js            rounded solids and stacked slices as triangle lists
  body.js             one layer: floor, back wall, edge plate, dividers
  lid-sleeve.js       sleeve lid outlines
  lid-clip.js         clip-on lid outlines (raster side panel)
  check.js            validity checks (red sliders and warnings)
js/meshes.js        three.js geometries for every printed part
js/ui/              the page: settings panel, 3D view, fold/lid controls, info box, export, preset menu
presets/            setup presets for the header menu, one JSON file each (see presets/README.md)
tests/check.mjs     headless checks
tests/snapshot.mjs  geometry regression test (tests/snapshot.json)
package.json        test dependency only (three.js); the page needs no install
```

## Publish with GitHub Pages

1. Push this repository to GitHub.
2. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`.
3. After a minute the generator is live at `https://<your-github-name>.github.io/<repo-name>/`. Put that link at the top of this README.
3. After a minute the generator is live at `https://<your-github-name>.github.io/<repo-name>/`.
## Tests

```sh
node tests/check.mjs      # quick checks, no install needed
npm install               # once: three.js for the snapshot test
node tests/snapshot.mjs   # every printed part for 85 setups vs. tests/snapshot.json
```

`check.mjs` imports the pure modules from `js/core` and checks that the default settings are valid, the sleeve lid parts are watertight, saved settings are cleaned up on loading, and every preset in `presets/` is valid and makes a working tray. `snapshot.mjs` builds every mesh and compares its hash with the stored snapshot, so a refactor that changes any geometry is caught. After an intended geometry change, check it in the browser and run `node tests/snapshot.mjs --update`. `npm test` runs both. Needs Node 18 or newer; `package.json` is only for the tests, the page itself needs no install. On GitHub, `.github/workflows/test.yml` runs `npm test` on every push and pull request.

## Printing notes

- Each STL contains overlapping solids; Bambu Studio, Orca Slicer, PrusaSlicer and Cura merge them when slicing.
- Print a test layer, one short link and the lid first: pin fit, lid clearance and the stiffness of the clip depend on your printer and filament.
- Pins: the default 3 mm holes take M3 screws, which cut their own thread. For smooth pins (filament, rod) make the holes a little larger than the pin. The README in the export lists the count and length.

## Inspiration

The folding stair tray idea comes from these printable models:

- [Foldable card sorting tray (405 cards)](https://www.printables.com/model/1032850-mtg-card-foldable-tray-sorting-tray-405-cards) by SnowPig on Printables, licensed CC BY 4.0 (itself a remix of the Catan tray below)
- [Catan Card Tray](https://www.thingiverse.com/thing:4303881) by marvin_42 on Thingiverse, licensed CC BY

## Licence

[Creative Commons Attribution-NonCommercial 4.0 (CC BY-NC 4.0)](https://creativecommons.org/licenses/by-nc/4.0/), see [LICENSE](LICENSE). You may use, change and share the generator and the parts it exports, with credit, but not for commercial purposes (for example selling the printed trays or the files).

Dragon Shield is a trademark of Arcane Tinmen ApS. The name is only used to say which boxes a preset fits; this project is not affiliated with or endorsed by Arcane Tinmen.
