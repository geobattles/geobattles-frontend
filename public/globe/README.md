# Local geography attribution

## Homepage Earth

The [homepage renderer](../../app/runtime/orbit/renderer.ts) uses local WebP adaptations of NASA imagery. The atmosphere, illumination and cloud motion are stylized. The scene does not report current weather or local time. See [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

- **Relief** — [Blue Marble Next Generation with topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/), July 2004. Reto Stöckli, NASA Earth Observatory. [Source JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/july/world.topo.200407.3x5400x2700.jpg) SHA-256 `85a24885616097b5e06532b7d8e30fa5d749a782e70ea55971dd8539a0899206`.
- **Lights** — [Earth at Night, Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Joshua Stevens, NASA Earth Observatory, using Suomi NPP VIIRS data from Miguel Román, NASA Goddard Space Flight Center. [Source JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg) SHA-256 `230aac448ae68c358be433dd518888cccb3a85ccf66f7b44326441c324ad6725`.
- **Clouds** — [The Blue Marble cloud composite](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/). Reto Stöckli, NASA Goddard Space Flight Center, with enhancements by Robert Simmon. [Source JPEG mirror](https://raw.githubusercontent.com/voltura/voltura-worlds/main/assets/orbit/earth-clouds.jpg) SHA-256 `daddaad84d7a33bbbc86cdda3f591099f57cee8607b7bcf3b67eb7e4f7a1c793`.

For global layers, preserve the full 2:1 frame with north at the top and use high-quality canvas smoothing. The numeric suffix gives the width in pixels. The renderer uploads a single red channel for each layer.

- Downsample the night source to 8192 × 4096 with high-quality bicubic interpolation. From that version, resize to 4096 × 2048, copy red into green and blue, and export `night-4096.webp` at quality 0.93.
- For `relief-4096.webp`, resize the topographic image to 4096 × 2048. Compute a blurred copy by scaling down to 512 × 256 and back. In byte values, let `L = (R + G) / 2` and `B` be the same average on the blurred copy. The grayscale value is `clamp((R + 0.3G - 7) / 15, 0, 1) × (74 + 0.38L + 1.6(L - B))`, clamped to a byte. Export at quality 0.78. This emphasizes ridges and suppresses oceans. It is an artistic mask, not a measure of elevation.
- Resize the cloud composite to 1536 × 768 and export `clouds-1536.webp` at quality 0.62.

### Regional city lights

The `lights-*.webp` textures use the 500 m grayscale edition of [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/), credited above. The source JPEGs are [A1](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_A1_gray.jpg), [B1](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_B1_gray.jpg), [C1](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_C1_gray.jpg), [D1](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_D1_gray.jpg) and [B2](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_B2_gray.jpg).

1. Each 21600 × 21600 source covers 90° × 90° at 240 pixels per degree. Columns A–D begin at longitudes −180°, −90°, 0° and 90°. Rows 1 and 2 start at latitudes 90° and 0°.
2. For the five broad regional tiles, take 72° east and 52° south from each northwest corner in [lightTiles](../../app/runtime/orbit/projection.ts). Crop each intersecting source separately. Resize each piece with Lanczos3 to 56 pixels per degree for desktop or 36 for compact screens.
3. Join pieces west to east on black RGB. Export `lights-<region>.webp` at 4032 × 2912 and `lights-<region>-small.webp` at 2592 × 1872. Both use WebP quality 90 and effort 5 (sharp 0.34.5, offline preparation only). Europe and North Africa share a tile.

For `lights-alps.webp`, preserve all 240 pixels per degree across 9°–21° E and 42°–51° N. Crop C1 (SHA-256 `95c448f32e5c42bd4017d1c0394a56a93b77abb449cc1666573495df00f89a58`) at left 2160, top 9360, width 2880 and height 2160. Encode directly with the same WebP settings. Phones and desktops use this single size for close results. This tile takes the place of the regional layer in GPU memory.

### Opening views and sky

The [sky shader](../../app/runtime/orbit/earth.glsl) draws Saturn and its rings. `pillars.webp` is original, stylized nebula artwork built from fractal noise, warped silhouettes and simulated emission. These sky features have artistic positions.

Each `opening-*.webp` is a still from the same WebGL renderer. To regenerate, use the CSS dimensions from [openings](../../app/runtime/orbit/projection.ts) with reduced motion enabled. Use the Spain, Italy and Romania group from [practice](../../app/runtime/orbit/practice.ts). Wait for that group or select it as the initial view locally. Capture the unobscured canvas at time zero with terrain, clouds, regional lights and nebula loaded. Encode WebP at quality 0.88. Use device scale factors of 2 for phone, 1.3 for tablet, 1.5 for short landscape and 1 for the other two. The UI, pin buttons and page shading stay separate.

## Region picker

`natural-earth-land.svg` is derived from Natural Earth's public-domain 1:110m land polygons.

- Project/authors: Natural Earth; Tom Patterson, Nathaniel Vaughn Kelso and contributors.
- Source: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson
- License/terms: https://www.naturalearthdata.com/about/terms-of-use/
- Source SHA-256: `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`
- Adaptation: 1024 × 512 equirectangular SVG. Polygon outlines simplified with a 0.22-pixel Douglas–Peucker tolerance and coordinates rounded to one decimal place. Local ocean/land styling; no political boundaries in the backdrop.
- The region picker uses these land paths as a locally bundled backdrop. No geography CDN or map API is called at runtime.
- Regenerate from a local copy of the documented GeoJSON with `node tools/generate-land-map.mjs /absolute/path/to/ne_110m_land.geojson`. The generator verifies the source SHA-256 before writing, preserves all source polygons and avoids manual copying of long SVG path data. To refresh the picker asset, run `node tools/generate-region-map.mjs` with a matching-release backend clone at `../geo-backend` relative to the frontend root. The region generator accepts only optional `--check`, not a backend path argument. See [region generation](../../docs/region-settings.md#local-artwork). Normal frontend installation/build uses committed assets and does not require that sibling checkout. Region generation fails on malformed/truncated backdrop paths rather than silently omitting land.

Preserve the source, author, public-domain terms and hash when redistributing or regenerating this asset.
