# Notes for working on this repo

Static site, no build step: `index.html` (markup + import map for three.js 0.160 from jsDelivr), `css/style.css`, and plain ES modules in `js/`. Served from the repo root by GitHub Pages; locally it must be served over http (modules don't load from `file://`). Keep it build-free.

## Layout and rules
- `js/settings.js`: parameter table `GROUPS` (slider id, label, min, max, step, value, unit, match/matchLabel, noShade), `PRESETS`, `FLAGS` (checkbox/select defaults), `LID_STYLES`, `defaults()`, `sliderValue(p, id)` (honours "match floor scoop"), `fromSaved(saved)` (clamps/type-checks stored settings, drops unknown keys), `presetProblems(settings)`, `presetSettings(p)` (what differs from the defaults), `presetFromText(text)` (preset.json, a settings object, or an exported README.txt's Parameters block). The ids are the keys of `p` and of saved settings (`localStorage` key `cardtray.v2`): don't rename them.
- `js/core/`: pure functions, **no DOM and no three.js imports** (tests import them in Node). The 2D triangulator is passed in as `tri2d`.
- `js/meshes.js`: the only geometry code that uses three.js (`tierGeos`, `barGeo`, `lidGeos`, `yz`).
- `presets/`: setup presets for the header menu, `{ name, description, settings }` with only the keys that differ from the defaults; `index.json` lists them in menu order; `presets/README.md` has the table of every setting key (the tests check it lists them all, so add new sliders/flags there). *Default* is built in (`js/ui/presets.js`). Loaded with `fromSaved`; `presetProblems` reports unknown keys and out-of-range values.
- `js/ui/`: the page. `store.js` owns the shared settings object `p` (mutated in place, never reassigned; `applyPreset` replaces all settings and saves). `viewer.js` owns `view` (fold, lidT, standOnEdges, showLid, needsFit, current model `{ g, layerGeos, linkGeos: {short, long}, layers, links, lid: {group, data, geos}, dispose }`, documented there).

## Coordinates and units
- Millimetres. Geometry is built Z-up: **x** = across the pockets (width), **y** = depth (front is +y, back wall at y=0), **z** = up. `cam.up` is (0,0,1).
- Many 2D profiles are in the **(y,z)** side plane and extruded along x with `yz(x0)` (maps (u,v,w) → (x0+w, u, v)).
- Layer k=0 is the **top** layer. The **bottom layer is anchored** at the origin; folding moves the upper layers. `root` is offset so the open tray is centred on the grid.

## Mechanism (see `derive()`)
- Pitch `T = floor + stack + gap`, hole spacing `s = setback/2`, link length `L = hypot(s,T)`, holes at `hy = [c-s, c, c+s]` with `c = D/2 + pivot`, at height `hz = H/2`.
- Link angle ψ goes from ψ0=atan2(T,s) (open) to π-ψ0 (folded). Layer offset per tier: `(s + L cosψ, -L sinψ)`.
- `barList(N)`: links as `[startTier, startHole, spans]`; long links span 2 layers (3 holes).

## Code map
- `core/mechanism.js`: `fmt1`, `derive` (short names `pw pd D H W T s L psi0 rb rf hy hz N`, plus `linkLayer` = link thickness + 0.5 mm play and `linkOut` = endT + linkLayer; documented there), `barList`, `inPlate`, `partCounts`.
- `core/polygon.js`: `rCap` rounding clamp, `arc`, `circ` (CW hole by default, `dir=1` for CCW), `area2`, `segDist`, `inPoly`, `thin`, `rrRing`/`stadRing` (offset rings), `fillet2`/`decol2`/`offMask`/`offPoly` (free-edge polygons: only free edges get rounded/offset so joints stay flush).
- `core/solid.js`: `loftWalls`/`capTris`, `rsolidPos` (plate with rounded cap edges; ring must keep the same vertex count for every offset d; outer ring is normalised to CCW, holes must be CW), `stackPos` (stacked horizontal slices, no twisting).
- `core/body.js`: `roundings`, `scoopFn`, `cornerMin`, `backInner`, `shellPts` (floor + back wall + edge plate profile), `noseFil`/`frontCut`, `floorLevels`/`edgeLevels`, `divPoly`, `bodyParts` (shared layout, also used by the sleeve lid).
- `core/lid-sleeve.js`: `sleeveData`. `core/lid-clip.js`: `lidData` (includes the side `panel`, found on a raster: field → distance transform `edt2` → `marching` squares → polygons; `nubs` = free holes the panel covers, empty unless `p.lidFlex` (click nubs, off by default), `nubsLeftOut`). Lid data is complete when returned: mesh code must not write into it.
- `core/check.js`: `check` (hard = red, soft = note), `lidNotes(p, ld)` (soft notes about the built lid). `cornerMin` in body.js is cached because the slider shading calls `check` ~2,900 times per update.
- `ui/controls.js` (panel built from `GROUPS`, `BOUND` checkbox mapping, `syncAll`), `ui/viewer.js` (scene, `rebuild`, `place` = fold/lid pose and stand-on-edges tilt, `fit`, `startRendering`), `ui/fold-controls.js` (sliders, play buttons, `animate`), `ui/status.js` (`showStats`, `shadeSliders` paints red slider ranges by sampling each slider), `ui/export.js` (STL writer, store-only zip, README text, preset.json, download), `ui/dom.js` (`$`, `toast`), `ui/presets.js` (`loadPresets` fetches presets/index.json and the files), `main.js` (wiring, preset menu + confirm dialog).

## Gotchas learned the hard way
- three.js `ExtrudeGeometry` bevel with `bevelOffset` breaks with holes and tight corners — use `rsolid`.
- Remove exactly collinear outline points before extruding (`decol2`, `straighten`), otherwise triangulation drops them and leaves T-junction seams.
- Offsetting a polygon by more than its smallest convex corner radius folds it over; corner radii are tied to the rounding radius for that reason.
- Folding links stay inside the end-plate outline; anything in the link layer (lid side panels) must keep `barW/2 + gap` from the folded links and must not cross them along its slide path.
- Export is a plain `<a download>` of a store-only zip built in the page. Dialogs are built in the page (no `alert`/`confirm`), which keeps it working inside sandboxed iframes too.
- Hosted on GitHub Pages straight from the repo root (`index.html` and the `css/`, `js/` folders); `.nojekyll` stops Jekyll processing.
- Old saved settings may hold keys like `lidArm`/`endR`/`lidLip` or out-of-range values; `fromSaved` drops/clamps them on load.
- Number inputs: an empty entry falls back to the minimum, but a typed 0 must stay 0 (the pivot range is −70…70).

## Testing
- `node tests/check.mjs` imports `js/core` and `js/settings.js` directly (no three.js needed): defaults must be valid, sleeve lid parts watertight, saved settings cleaned up, every preset valid (known keys, in range, no hard errors) and every setting key listed in presets/README.md.
- `node tests/snapshot.mjs` builds every mesh for 85 setups (fixed-seed random ones included) and compares hashes with `tests/snapshot.json`. A new slider id goes into `LATER` in snapshot.mjs, so the random setups stay the same. Needs `npm install` once (three.js 0.160 as a dev dependency, for the tests only; `package.json` is not used by the page). A refactor must keep it passing; after an intended geometry change, check it in the browser, then run with `--update` and commit the new snapshot with the change.
- `npm test` runs both.
- GitHub Actions (`.github/workflows/test.yml`) runs `npm test` on every push and pull request.
- Node is not on PATH on the maintainer's machine; VS Code's Electron works: `ELECTRON_RUN_AS_NODE=1 "<VS Code>/Code.exe" tests/check.mjs`.
