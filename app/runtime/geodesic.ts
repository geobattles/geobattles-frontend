import type { Coordinates } from "../types/appTypes";

// The moving tip follows the same great circle as the final geodesic, even
// across the date line. Linear longitude would sweep the long way around.
export function arcPoint(from: Coordinates, to: Coordinates, fraction: number): Coordinates {
    if (fraction <= 0) return from;
    if (fraction >= 1) return to;
    const rad = Math.PI / 180;
    const a = from.lat * rad;
    const b = to.lat * rad;
    const delta = (to.lng - from.lng) * rad;
    const east = Math.cos(b) * Math.sin(delta);
    const north = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(delta);
    const bearing = Math.atan2(east, north);
    const distance = Math.atan2(Math.hypot(east, north), Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(delta)) * fraction;
    const sine = Math.sin(a) * Math.cos(distance) + Math.cos(a) * Math.sin(distance) * Math.cos(bearing);
    const lat = Math.asin(Math.max(-1, Math.min(1, sine))) / rad;
    const angle = Math.atan2(Math.sin(bearing) * Math.sin(distance) * Math.cos(a), Math.cos(distance) - Math.sin(a) * sine);
    return { lat, lng: ((from.lng + angle / rad + 540) % 360) - 180 };
}

export function projectedArc(guess: Coordinates, answer: Coordinates, project: (p: Coordinates) => { x: number; y: number }, world: number) {
    let previous = 0;
    return Array.from({ length: 65 }, (_, index) => {
        const { x, y } = project(arcPoint(guess, answer, index / 64));
        const move = index === 0 || Math.abs(previous - x) > world / 2;
        previous = x;
        return `${move ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    }).join("");
}
