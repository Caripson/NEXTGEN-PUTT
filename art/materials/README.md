# Material sources

## Pigment and sky maps

NEXTGEN PUTT uses original, locally packaged material maps created with the built-in OpenAI ImageGen tool. This folder contains the final prompts. Each name below links to the text used to generate that material. The [shipped WebP files](../../src/render/maps/) are the source assets for the game. A clean checkout builds without any generation service, private files or keys. These materials and the project models, shaders and captures are provided under the [GNU GPL version 3 only](../../LICENSE).

| Prompt | What it supplies | WebP width · quality |
| --- | --- | --- |
| [teak](teak.txt) | Grain on pier planks, rails, decking and timber | 1024 · 84 |
| [sugi](sugi.txt) | Wiped lacquer on Japanese cedar in Kyoto | 1536 · 88 |
| [turf](turf.txt) | Fibres on playing surfaces | 896 · 82 |
| [karst](karst.txt) | Limestone and rock grain | 1024 · 79 |
| [schist](schist.txt) | Mortared stone and dark masonry | 1024 · 79 |
| [strata](strata.txt) | Weathered sandstone strata | 1024 · 79 |
| [facade](facade.txt) | City windows and panels | 1024 · 79 |
| [canopy](canopy.txt) | Foliage detail on volumetric tree crowns | 896 · 78 |
| [clouds](clouds.txt) | Daylight cloud layer | 2172 · 87 |
| [afterglow](afterglow.txt) | Warm and twilight clouds | 2172 · 88 |
| [bougainvillea](bougainvillea.txt), [spruce](spruce.txt), [spray](spray.txt), [marram](marram.txt) | Flowers, conifer tips, bamboo and dune grass | 800 · 81 |
| [sakura](sakura.txt) | Blossom clusters | 768 · 78 |
| [jungle](jungle.txt) | Trees and irregular foliage on the islands | 768 · 81 |
| [frond](frond.txt) | Palm leaflets | 416 · 81 |

The cloud and afterglow images above remain as historical source art. The game now uses [photographic HDR skies](../skies/README.md).

The [material library](../../src/render/surfaces/library.ts) loads the maps needed by the selected environment and the current hole. Pigment and relief are sampled in the [surface shader](../../src/render/surfaces/finish.ts) and [track shader](../../src/render/surfaces/ground.ts). [Foliage](../../src/render/foliage.ts) uses curved surfaces, projected leaf shadows and wind driven by the shot clock. The [sky and water shaders](../../src/render/surfaces/climate.ts) compute the sun, colour, waves and reflection. Shorelines, boats, buildings, cliffs, lanes, obstacles and the dimpled ball are geometry in the running scene.

## Replacing a map

Repeat the relevant prompt with original material, preserving the alpha channel for plant cuts. Image generation is stochastic. The committed maps are canonical for reproducible builds. The project used libwebp's `cwebp` with method 6, the sizes and qualities above and alpha quality 80 for cutouts. For example, from the project root with a local input called `frond.png`, run the following command.

```sh
cwebp -m 6 -resize 416 0 -q 81 -alpha_q 80 frond.png -o src/render/maps/frond.webp
```

Keep source paths stable or update the material manifest. Preview a material at tee height, in motion, from above, and against the sun. Test a reduced graphics setting and inspect memory use after location changes.

## Capturing the game

The [72 piece previews](../../src/ui/previews/), [gallery](../../src/ui/gallery/), [landscape picker](../../src/ui/landscapes/) and [welcome pictures](../../src/welcome/pictures/) are actual offline renders of the game geometry with the project renderer. The game itself draws the interactive scene live. On a machine with libwebp installed use the following commands after `npm ci`.

```sh
npx playwright install chromium webkit
npm run previews
npm run postcards
```

`npm run previews` uses a single WebGL context, fits each visible silhouette and checks that every catalogue item produces pixels. `npm run postcards` checks the contrast of each capture before writing and uses Chromium with SwiftShader by default. Choose `ENGINE=webkit` to use WebKit. Restrict generation with e.g. `ONLY=tylosand,krabi npm run postcards` or `VARIANT=location npm run postcards`. These tools run locally. Neither tool is part of the production page. Pixel values can vary with GPU, browser and font renderer.

## Terrain data

[erosion.png](../../src/render/maps/erosion.png) is a 384 × 384 linear data texture under the [GNU GPL version 3 only](../../LICENSE). Run `npm run art:erosion` on Node 22 to regenerate it. The [TypeScript generator](../../tools/erosion.ts) creates two crossing fault families on a periodic lattice, adds six octaves of smaller fractures and stores height in red and its two finite differences in green and blue. No photographs, credentials or encoder downloads are required. The checked-in PNG is used directly in a build.

[The mountain mesh](../../src/render/massif.ts) holds altitude, local exposure and a material key, independent of the detail setting. The [surface code](../../src/render/surfaces/mountains.ts) uses the derivatives and the slope of each face to break up snow and the vegetation line. Changes to a backdrop leave simulation and shot conditions untouched.
