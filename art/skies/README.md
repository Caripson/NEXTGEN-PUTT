# HDR skybox

The game uses three equirectangular high dynamic range skies by Greg Zaal, sky edits by Jarod Guest. [Poly Haven releases these assets under CC0](https://polyhaven.com/license). All six encoded files are included in [the maps folder](../../src/render/maps). A clean build does not download the original HDR files.

| Studio | Image source | Natural placement |
| --- | --- | --- |
| Summer clouds | [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Northern Europe, Madeira, Kyoto, cenote |
| Sunbeams | [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky) | Krabi, Vík |
| Evening haze | [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky) | Wadi Rum, Giza, Singapore |

Only the visible upper hemisphere is stored. The ground, water and scenery are rendered as geometry. [The offline encoder](../../tools/radiance.ts) verifies the RGBE sources with SHA-256, decodes them to floating point and normalizes to the measured median luminance of the scene. The transfer uses a square root below 0.25, 40 codes per stop from 0.25 to 4, then 4 codes per stop up to +17.75 EV. Lossless WebP preserves the resulting bytes. These files are data textures, so previewing a raw WebP as a conventional sRGB image will give the wrong colours.

[The shader](../../src/render/surfaces/panorama.ts) restores scene radiance before exposure. It aligns the brightest part of the panorama with the calculated sun and keeps the horizon fixed. The surface shaders sample the same map for glass, wet reflections and the lower-cost ocean. The other ocean path renders a reflected view of the actual sky. Haze, rain, sunset, moon and aurora remain dynamic. Use **Studio → Light & wind → HDRI sky** to override local defaults. The course contains just a preset identifier. URLs and other strings are rejected by the importer.

Low and medium use 2048 × 512 texels. High uses 4096 × 1024. The visible map occupies roughly 5.3 or 21.3 MiB on the GPU with mipmaps. On a sky change the previous GPU texture is released. The lighting editor keeps the previous decoded source for comparison.

## Reproducing the textures

This optional step needs curl, libwebp's `cwebp` and the project dependencies. It runs from the project root and stores the original HDRs in the ignored work folder.

```sh
mkdir -p .artifacts/hdr
for name in kloofendal_48d_partly_cloudy_puresky kloppenheim_06_puresky qwantani_sunset_puresky
do
  for size in 2k 4k
  do
    file="${name}_${size}.hdr"
    curl -fLsS "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/$size/$file" -o ".artifacts/hdr/$file"
  done
done
npx tsx tools/radiance.ts .artifacts/hdr
```

The generator reports each source's sun coordinate and highest relative exposure. When introducing another capture, update the measured alignment in [skybox.ts](../../src/render/surfaces/skybox.ts), credit its authors and inspect the scene under a complete rotation.
