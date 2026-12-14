import type { Coordinates } from "~/types/appTypes";
import { localLimitKm, regionalLimit, type FlightBounds } from "./flightBounds";
import { project, type Camera } from "./projection";

export const PULLBACK_MS = 2250;
export const TILE_WINDOW_MS = 800;
export const ASCENT_MS = PULLBACK_MS + 1550;
export const STREET_REVEAL_MS = 460;
const radians = Math.PI / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(a: number, b: number, value: number) {
    const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

// World and multi-country rounds use only the round number. A single-country
// flight may use its public outline center, never the panorama or any guess.
const approaches = [
    { lng: 52, lat: 32 },
    { lng: 136, lat: 35 },
    { lng: 78, lat: 25 },
    { lng: -80, lat: 28 },
    { lng: -49, lat: -23 },
];

// Travel farther in the extra two seconds, then accelerate into the final
// bank. A linear stretch would slow the passage through the lights.
export const descent = (time: number) => time * (0.52 + 0.48 * time ** 2);

export function diveCamera(width: number, height: number, round: number, time: number, country?: Coordinates & { span: number }, standings = false): Camera {
    const focus = country ?? approaches[(round - 1) % approaches.length] ?? approaches[0]!;
    const t = descent(time);
    const pivot = ease(0.18, 0.835, t);
    // Arrive while the land is still visible. Hold the country just below the
    // countdown, then level out as the light trails take over.
    const lock = country ? ease(0.35, 0.67, time) : 0;
    const rotation = ease(-0.074, country ? 0.67 : 0.905, time);
    const vertical = width < height;
    const startRadius = Math.min(height * 0.72, width * 0.73);
    // Let smaller countries fill more of the view before the horizon appears.
    const approach = country ? 0.46 * lock + 0.79 * (1 - ease(5, 24, country.span)) * ease(0.54, 0.72, time) : 0;
    const radius = startRadius * Math.exp(t * 0.4 + 4.65 * t ** 3 + approach);
    const horizon = mix(0.29, -0.95, pivot ** 2);
    const cy = mix(radius + height * horizon, height * 0.48, ease(0.34, 0.82, t));
    // On later rounds the leaderboard sits below the dial in portrait,
    // and to its left in landscape. Recenter under cover of the horizon.
    const landing = ease(0.67, 0.91, time);
    const landingX = mix(standings && !vertical ? 0.68 : 0.5, 0.5, landing);
    const landingY = height * mix(standings && vertical ? 0.52 : 0.69, 0.5, landing);
    return {
        width,
        height,
        radius,
        cx: width * mix(0.43 + 0.07 * pivot, landingX, lock),
        cy: mix(cy, landingY, lock),
        lng: radians * (focus.lng - (vertical ? 148 : 166) * (1 - rotation)),
        lat: radians * (focus.lat + (1 - lock) * (12 * Math.sin(Math.PI * rotation) - mix(24, 0, pivot))),
        roll: mix(0.32, -0.36, rotation) + 0.31 * pivot,
    };
}

// The cap radius includes the answer and every guess.
const closeUp = (bounds: FlightBounds) => 1 - ease(8, 150, bounds.radiusKm);

// Reverse the same horizon and streaks, stopping at 1 on launch so the
// street reveal never opens over the recap. Give close-ups a little more
// time to resolve the tile while still clearing the way for the pins.
export function ascentApproach(bounds: FlightBounds, time: number) {
    return 1 - ease(0, 0.63 + 0.09 * closeUp(bounds), time);
}

function zoomLimits(small: number, bounds: FlightBounds) {
    const near = closeUp(bounds);
    const world = mix(Math.min(1.48 * small, 900), Math.min(3 * small, 1850), near);
    const regional = mix(Math.min(2.85 * small, 2100), Math.min(7.5 * small, 5400), near);
    const local = bounds.region === "alps" ? 1 - ease(5, localLimitKm, bounds.radiusKm) : 0;
    return { world, detailed: mix(regional, Math.min(20 * small, 16000), local) };
}

// Solve the screen-space bounds only on mount and resize. Keep the wide
// shot for intercontinental guesses, even if a subset is tightly packed.
export function fitOrbit(width: number, height: number, bounds: FlightBounds, detailed: boolean) {
    const { locations, lng, lat, spread } = bounds;
    const small = Math.min(width, height);
    const close = 1 - ease(9 * radians, regionalLimit, spread);
    const camera: Camera = {
        width,
        height,
        lng,
        lat: Math.max(-Math.PI / 2, lat - close * mix(5, 24, ease(5, 150, bounds.radiusKm)) * radians),
        roll: 0.105,
        radius: 1,
        cx: 0,
        cy: 0,
    };
    const pins = locations.map((location) => project(camera, location)).filter((pin) => pin.visible);
    const xs = pins.map((pin) => pin.x);
    const ys = pins.map((pin) => pin.y);
    const left = Math.min(...xs),
        right = Math.max(...xs);
    const top = Math.min(...ys),
        bottom = Math.max(...ys);
    const inset = Math.min(width * 0.17, 100);
    const above = Math.min(height * 0.32, 90 + height * 0.09);
    const below = Math.min(height * 0.21, 86);
    const limit = Math.min((width - 2 * inset) / Math.max(0.001, right - left), (height - above - below) / Math.max(0.001, bottom - top));
    const wide = small * 0.43;
    // A close crop can only resolve as much detail as the loaded imagery.
    const limits = zoomLimits(small, bounds);
    const ceiling = detailed ? limits.detailed : limits.world;
    const radius = mix(wide, Math.max(wide, Math.min(ceiling, limit)), close);
    // Keep the entire limb available for distant paths. On short screens
    // reserve the header and let labels flip to the inside of the globe.
    const safeTop = Math.min(76, height * 0.24);
    const lower = height - 24;
    camera.radius = Math.min(radius, (lower - safeTop) / Math.max(0.001, bottom - top), (width - 40) / Math.max(0.001, right - left));
    const cx = width / 2 - (close * camera.radius * (left + right)) / 2;
    const cy = mix(height * 0.55, (height + above - below - camera.radius * (top + bottom)) / 2, close);
    camera.cx = Math.max(20 - left * camera.radius, Math.min(cx, width - 20 - right * camera.radius));
    camera.cy = Math.max(safeTop - top * camera.radius, Math.min(cy, lower - bottom * camera.radius));
    const launchRadius = bounds.region ? mix(wide, Math.max(wide, Math.min(limits.detailed, limit)), close) : camera.radius;
    return { ...camera, launchRadius };
}

export function orbitCamera(frame: ReturnType<typeof fitOrbit>, bounds: FlightBounds, time: number): Camera {
    const target = bounds.locations[0]!;
    const t = Math.min(1, time);
    const lift = ease(0, 0.66, t);
    const tilt = ease(0.08, 0.68, t);
    const start = target.lng * radians + 0.136;
    const delta = frame.lng - start;
    // Both resolutions start on the same path while the tile is in flight.
    const pan = bounds.region ? ease(TILE_WINDOW_MS / PULLBACK_MS, 0.68, t) : tilt;
    const radius = mix(frame.launchRadius, frame.radius, pan);
    const camera = {
        ...frame,
        radius: radius * Math.exp(mix(3.57, 1.55, closeUp(bounds)) * (1 - lift) ** 2 + 0.16 * (1 - t) ** 2),
        lng: start + Math.atan2(Math.sin(delta), Math.cos(delta)) * tilt,
        lat: mix(target.lat * radians, frame.lat, tilt),
        roll: mix(-0.28, frame.roll, tilt),
        cx: 0,
        cy: 0,
    };
    // Ease the answer from the center of the street into its final position
    // without swinging it off screen while the Earth is still magnified.
    const origin = project(camera, target);
    const end = project(frame, target);
    camera.cx = mix(frame.width / 2, end.x, pan) - origin.x;
    camera.cy = mix(frame.height * 0.51, end.y, pan) - origin.y;
    return camera;
}
