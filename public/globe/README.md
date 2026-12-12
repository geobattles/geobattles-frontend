# Local geography attribution

## Homepage Earth

The [homepage renderer](../../app/runtime/orbit/renderer.ts) uses local WebP adaptations of three equirectangular images. The atmosphere, illumination and cloud motion are stylized. The scene does not report current weather or local time. See [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

- **Relief** — [Blue Marble Next Generation with topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/), July 2004. Reto Stöckli, NASA Earth Observatory. [Source JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/july/world.topo.200407.3x5400x2700.jpg) SHA-256 `85a24885616097b5e06532b7d8e30fa5d749a782e70ea55971dd8539a0899206`.
- **Lights** — [Earth at Night, Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Joshua Stevens, NASA Earth Observatory, using Suomi NPP VIIRS data from Miguel Román, NASA Goddard Space Flight Center. [Source JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg) SHA-256 `230aac448ae68c358be433dd518888cccb3a85ccf66f7b44326441c324ad6725`.
- **Clouds** — [The Blue Marble cloud composite](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/). Reto Stöckli, NASA Goddard Space Flight Center, with enhancements by Robert Simmon. [Source JPEG mirror](https://raw.githubusercontent.com/voltura/voltura-worlds/main/assets/orbit/earth-clouds.jpg) SHA-256 `daddaad84d7a33bbbc86cdda3f591099f57cee8607b7bcf3b67eb7e4f7a1c793`.

Preserve the full 2:1 frame with north at the top and use high-quality canvas smoothing. The suffix gives the width in pixels. The renderer uploads a single red channel for each layer.

- Downsample the night source to 8192 × 4096 with high-quality bicubic interpolation. From that version, resize to each target width, copy red into green and blue, and export `night-8192.webp` and `night-4096.webp` at quality 0.93.
- For `relief-4096.webp`, resize the topographic image to 4096 × 2048. Compute a blurred copy by scaling down to 512 × 256 and back. In byte values, let `L = (R + G) / 2` and `B` be the same average on the blurred copy. The grayscale value is `clamp((R + 0.3G - 7) / 15, 0, 1) × (74 + 0.38L + 1.6(L - B))`, clamped to a byte. Export at quality 0.78. This emphasizes ridges and suppresses oceans. It is an artistic mask, not a measure of elevation.
- Resize the cloud composite to 1536 × 768 and export `clouds-1536.webp` at quality 0.62.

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
