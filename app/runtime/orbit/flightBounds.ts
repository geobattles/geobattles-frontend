import type { Coordinates } from "~/types/appTypes";
import { horizonDot, lightTiles, type Stop } from "./projection";

export const regionalLimit = (20 * Math.PI) / 180;
export const localLimitKm = 70;
const regions = (Object.keys(lightTiles) as Stop["lights"][]).filter((region) => region !== "alps");

// Keep beacons and their immediate surroundings inside the feathered edges.
export function matchingLights(locations: Coordinates[], local = false): Stop["lights"] | undefined {
    function covers(region: Stop["lights"]) {
        const { west, north, width, height } = lightTiles[region];
        const pad = region === "alps" ? 0.22 : 0.09;
        return locations.every(({ lat, lng }) => Math.abs((lng - west) / width - 0.5) <= 0.5 - pad && Math.abs((north - lat) / height - 0.5) <= 0.5 - pad);
    }
    return local && covers("alps") ? "alps" : regions.find(covers);
}

type Vector = [number, number, number];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const subtract = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

function direction(point: Coordinates): Vector {
    const lat = (point.lat * Math.PI) / 180;
    const lng = (point.lng * Math.PI) / 180;
    return [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)];
}

// The smallest spherical cap enclosing a group touches one, two or three
// points. Try those centers once per reveal, in 3D so longitude wraps naturally.
export function flightBounds(target: Coordinates, guesses: { location: Coordinates; own: boolean }[]) {
    const locations = [target, ...guesses.map((guess) => guess.location)];
    const points = locations.map(direction);
    const own = guesses.findIndex((guess) => guess.own) + 1;
    let best = points[0]!;
    let count = 0;
    let margin = -1;
    let includesPlayer = false;

    function consider(x: number, y: number, z: number) {
        const length = Math.hypot(x, y, z);
        if (length < 1e-10) return;
        const center: Vector = [x / length, y / length, z / length];
        if (dot(center, points[0]!) <= horizonDot) return;
        let visible = 0;
        let nearestEdge = 1;
        for (const point of points) {
            const front = dot(center, point);
            if (front <= horizonDot) continue;
            visible++;
            nearestEdge = Math.min(nearestEdge, front);
        }
        // Always show the answer. When a single view is impossible, favor
        // more players, then our own guess, then distance from the horizon.
        const player = dot(center, points[own]!) > horizonDot;
        if (visible < count || (visible === count && (player !== includesPlayer ? !player : nearestEdge <= margin))) return;
        best = center;
        count = visible;
        margin = nearestEdge;
        includesPlayer = player;
    }

    for (const [i, a] of points.entries()) {
        consider(...a);
        for (let j = 0; j < i; j++) {
            const b = points[j]!;
            consider(a[0] + b[0], a[1] + b[1], a[2] + b[2]);
            const u = subtract(b, a);
            for (let k = 0; k < j; k++) {
                const v = subtract(points[k]!, a);
                const x = u[1] * v[2] - u[2] * v[1];
                const y = u[2] * v[0] - u[0] * v[2];
                const z = u[0] * v[1] - u[1] * v[0];
                consider(x, y, z);
                consider(-x, -y, -z);
            }
        }
    }
    // Even a single hidden outlier rules out a regional close-up.
    const spread = count === points.length && guesses.length ? Math.acos(margin) : Math.PI;
    const radiusKm = spread * 6371;
    return {
        locations,
        lat: Math.asin(best[2]),
        lng: Math.atan2(best[1], best[0]),
        spread,
        radiusKm,
        region: spread < regionalLimit ? matchingLights(locations, radiusKm < localLimitKm) : undefined,
    };
}
export type FlightBounds = ReturnType<typeof flightBounds>;
