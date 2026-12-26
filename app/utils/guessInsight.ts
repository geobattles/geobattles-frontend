import type { Coordinates } from "~/types/appTypes";

const compass = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] as const;

/** Initial great-circle bearing in degrees, clockwise from north. */
export function bearingBetween(from: Coordinates, to: Coordinates): number {
    const rad = Math.PI / 180;
    const a = from.lat * rad;
    const b = to.lat * rad;
    const delta = (to.lng - from.lng) * rad;
    const angle = Math.atan2(Math.sin(delta) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(delta)) / rad;
    return (angle + 360) % 360;
}
export const compassName = (bearing: number) => compass[Math.round(bearing / 45) % 8]!;

// Rings at 10, 100, 1,000 and 10,000 km. A log scale keeps a 300 m pin and a
// guess on the wrong continent readable in one small plot.
export const RADAR_RINGS = [10, 100, 1000, 10000];
export const radarRadius = (metres: number) => Math.min(1, Math.log10(1 + metres / 1000) / Math.log10(20001));
export const radarPoint = (metres: number, bearing: number) => {
    const angle = ((bearing - 90) * Math.PI) / 180;
    const radius = radarRadius(metres);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
};
