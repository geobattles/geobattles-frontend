#!/usr/bin/env node
/** Derive gameplay camera bounds from the existing public country outlines.
 * No network, backend checkout, sampling geometry or answer coordinates.
 * Run: node tools/generate-country-viewports.mjs [--check]
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { countryRings } from "../app/runtime/orbit/countryRings.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = "app/assets/region-map.json";
const output = resolve(root, "app/assets/country-viewports.json");
const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--check")) throw new Error("Usage: node tools/generate-country-viewports.mjs [--check]");
const bytes = readFileSync(resolve(root, source));
const map = JSON.parse(bytes.toString());
if (map.version !== 1 || map.projection !== "equirectangular" || map.width !== 1024 || map.height !== 512) throw new Error("Unsupported country-map projection");
if (!Array.isArray(map.countries) || !map.countries.length) throw new Error("Missing countries");
const round = (value) => Number(value.toFixed(6));
const longitude = (x) => round((((x / map.width) * 360) % 360) - 180);

// A bounds midpoint may be offshore (or across an ocean for overseas
// territories). Pick an interior point on the principal landmass instead.
// The region generator emits absolute M/L/Z rings with even-odd fill.
function flightCenter(paths, code) {
    const rings = countryRings(paths);
    const area = (ring) => {
        let sum = 0;
        let previous = ring.at(-1);
        for (const point of ring) {
            sum += point[0] * previous[1] - previous[0] * point[1];
            previous = point;
        }
        return Math.abs(sum);
    };
    const areas = rings.map(area);
    const main = rings[areas.indexOf(Math.max(...areas))];
    const ys = main.map((point) => point[1]);
    const top = Math.min(...ys);
    const height = Math.max(...ys) - top;
    let best = 0;
    let center;
    // Sample horizontal chords, favoring broad land near the middle. Include
    // interior rings so a chord never spans a lake or another country.
    for (let i = 1; i < 32; i++) {
        const t = i / 32;
        const y = top + height * t;
        const hits = [];
        for (const ring of rings) {
            let [ax, ay] = ring.at(-1);
            for (const [bx, by] of ring) {
                const crosses = (ay <= y && y < by) || (by <= y && y < ay);
                if (crosses) hits.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
                ax = bx;
                ay = by;
            }
        }
        if (hits.length % 2 !== 0) throw new Error(`${code}: malformed outline`);
        hits.sort((a, b) => a - b);
        for (let j = 0; j < hits.length; j += 2) {
            const score = (hits[j + 1] - hits[j]) * t * (1 - t);
            if (score <= best) continue;
            best = score;
            center = { lat: round(90 - (y / map.height) * 180), lng: longitude((hits[j] + hits[j + 1]) / 2) };
        }
    }
    if (!center || !Number.isFinite(center.lat) || !Number.isFinite(center.lng)) throw new Error(`${code}: missing flight center`);
    return center;
}

const countries = {};
const flightCenters = {};
for (const { code, bounds, paths } of [...map.countries].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))) {
    if (typeof code !== "string" || !/^[A-Z]{2}$/.test(code) || Object.hasOwn(countries, code)) throw new Error("Invalid or duplicate country code");
    if (!bounds || ![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)) throw new Error(`${code}: invalid bounds`);
    const { x, y, width, height } = bounds;
    if (x < 0 || x >= map.width || y < 0 || width <= 0 || width >= map.width || height <= 0 || y + height > map.height) throw new Error(`${code}: out-of-range bounds`);
    // x + width may exceed the world width: east < west preserves that crossing.
    countries[code] = {
        north: round(90 - (y / map.height) * 180),
        south: round(90 - ((y + height) / map.height) * 180),
        west: longitude(x),
        east: longitude(x + width),
    };
    flightCenters[code] = flightCenter(paths, code);
}
const data = {
    version: 1,
    source,
    sourceSha256: createHash("sha256").update(bytes).digest("hex"),
    projection: { name: map.projection, width: map.width, height: map.height },
    countries,
    flightCenters,
};
// Only bounds and one flight center per country ship with gameplay.
const text = `${JSON.stringify(data, null, 4)}\n`;
if (args.includes("--check")) {
    if (readFileSync(output, "utf8") !== text) throw new Error("Country viewports are stale; regenerate them");
    console.log(`Country viewports verified: ${Object.keys(countries).length} countries`);
} else {
    writeFileSync(output, text);
    console.log(`Generated ${Object.keys(countries).length} country viewports`);
}
