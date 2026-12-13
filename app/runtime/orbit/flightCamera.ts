import type { Coordinates } from "~/types/appTypes";
import { pitchForOffset, project, type Camera } from "./projection";

export const ASCENT_MS = 2250;
export const CLEAR_FOG_MS = 460;
const radians = Math.PI / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(a: number, b: number, value: number) {
    const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

// The index is the only game input to the descent. These shots have no
// connection to the panorama, its country, the answer or any player's pin.
const approaches = [
    { lng: 52, lat: 32 },
    { lng: 136, lat: 35 },
    { lng: 78, lat: 25 },
    { lng: -80, lat: 28 },
    { lng: -49, lat: -23 },
];

// Travel farther in the extra two seconds, then accelerate into the final
// bank. A linear stretch would slow the passage through the clouds.
export const descent = (time: number) => time * (0.52 + 0.48 * time ** 2);

export function diveCamera(width: number, height: number, round: number, time: number): Camera {
    const focus = approaches[(round - 1) % approaches.length] ?? approaches[0]!;
    const t = descent(time);
    const pivot = ease(0.18, 0.835, t);
    const rotation = ease(-0.074, 0.905, time);
    const vertical = width < height;
    const startRadius = Math.min(height * 0.72, width * 0.73);
    const radius = startRadius * Math.exp(t * 0.4 + 4.65 * t ** 3);
    const horizon = mix(0.29, -0.95, pivot ** 2);
    return {
        width,
        height,
        radius,
        cx: width * (0.43 + 0.07 * pivot),
        cy: mix(radius + height * horizon, height * 0.48, ease(0.34, 0.82, t)),
        lng: radians * (focus.lng - (vertical ? 148 : 166) * (1 - rotation)),
        lat: radians * (focus.lat - mix(24, 0, pivot) + 12 * Math.sin(Math.PI * rotation)),
        roll: mix(0.32, -0.36, rotation) + 0.31 * pivot,
    };
}

// Keep the answer anchored during the pullback. Back off further for large
// spreads, and pitch toward the equator so polar answers are never flipped.
export function orbitCamera(width: number, height: number, target: Coordinates, spread: number, t: number): Camera {
    const small = Math.min(width, height);
    const settled = Math.min(height * 1.26, width * 1.26, Math.max(small * 0.426, (small * 0.258) / Math.max(0.001, spread)));
    const lift = ease(0, 0.66, t);
    const radius = settled * Math.exp(3.57 * (1 - lift) ** 2 + 0.16 * (1 - t));
    const tilt = ease(0.1, 0.74, t);
    // Leave room for sky above the horizon even on a tall phone.
    const pitch = pitchForOffset(Math.max(0, 1 - (height * 0.355) / settled)) * tilt;
    const camera: Camera = {
        width,
        height,
        radius,
        cx: 0,
        cy: 0,
        lng: radians * (target.lng + 7.8 * (1 - tilt) ** 2),
        lat: Math.max(-86 * radians, target.lat * radians - pitch),
        roll: mix(-0.28, 0.105, tilt),
    };
    const center = project(camera, target);
    camera.cx = width * 0.5 - center.x;
    camera.cy = height * (0.51 + 0.065 * tilt) - center.y;
    return camera;
}
