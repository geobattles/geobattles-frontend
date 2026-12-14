import type { Coordinates } from "~/types/appTypes";

export interface OrbitPin extends Coordinates {
    country: string;
    city: string;
    hint: string;
}

export interface Stop {
    answer: 0 | 1 | 2;
    lights: keyof typeof lightTiles;
    pins: [OrbitPin, OrbitPin, OrbitPin];
}

// Northwest corner and geographic extent of each night-light tile in degrees.
const regional = { width: 72, height: 52, compact: true };
export const lightTiles = {
    europe: { ...regional, west: -24, north: 66 },
    "south-asia": { ...regional, west: 46, north: 52 },
    "east-asia": { ...regional, west: 90, north: 62 },
    caribbean: { ...regional, west: -120, north: 52 },
    andes: { ...regional, west: -90, north: -10 },
    alps: { west: 9, north: 51, width: 12, height: 9, compact: false },
};

export interface Frame {
    width: number;
    height: number;
    top: number;
    bottom: number;
}

const radians = Math.PI / 180;
const distance = 3; // Camera distance from the center, in Earth radii.
export const horizonDot = 1 / distance;
const focal = Math.sqrt(distance * distance - 1);

export function pitchForOffset(ratio: number) {
    return Math.asin((distance * ratio) / Math.hypot(focal, ratio)) - Math.atan(ratio / focal);
}

export function viewFor(frame: Frame, stop: Stop, drift: number) {
    const { width, height, top, bottom } = frame;
    const [west, middle, east] = stop.pins;
    const span = east.lng - west.lng;
    const lat = ((west.lat + middle.lat + east.lat) * radians) / 3;
    const lng = ((west.lng + east.lng) * radians) / 2;
    const clearance = bottom - top;
    const aim = top + clearance * 0.54 + Math.min(height * 0.023, 18);
    const scale = (width < 700 ? 0.45 : 0.48) / (Math.cos(lat) * span * radians);
    const radius = Math.min(width * scale, height * 2.48);
    const roll = Math.min(0.25, Math.max(0.02, (clearance / width) * 0.67), height / 3800);
    const offset = radius - Math.min(radius * 0.68, clearance * 0.425);
    // Invert the pinhole projection so the middle latitude stays below the
    // horizon, between the actual heading and the launcher on every screen.
    const pitch = pitchForOffset(offset / radius);
    const camera = {
        width,
        height,
        cx: width / 2 + offset * Math.sin(roll),
        cy: aim + offset * Math.cos(roll),
        radius,
        roll,
        lat: lat - pitch,
        lng: lng + span * radians * 0.085 * drift,
    };

    // Frame the entire group, including answer labels. Moving the camera
    // instead of clamping individual pins keeps the geographic match exact.
    const points = stop.pins.map((pin) => project(camera, pin));
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    // On short landscape screens the two outer labels sit beside the pins.
    const sideLabels = width > height && (height <= 400 || (width >= 700 && height <= 720));
    const edge = sideLabels ? 109 : Math.min(50, width * 0.154);
    const above = Math.min(102, Math.max(60, height * 0.11));
    const below = Math.min(62, Math.max(38, height * 0.063));
    camera.cx += Math.max(edge - Math.min(...xs), Math.min(0, width - edge - Math.max(...xs)));
    camera.cy += Math.max(top + above - Math.min(...ys), Math.min(0, bottom - below - Math.max(...ys)));
    return camera;
}

export type Camera = ReturnType<typeof viewFor>;

// Match the <picture> source order. Each frame records the CSS viewport and
// measured prompt bottom / launcher top used to render its Italy poster.
export const openings = [
    { media: "(orientation: landscape) and (max-height: 560px)", src: "/globe/opening-short.webp", width: 844, height: 390, top: 103, bottom: 320 },
    { media: "(max-width: 700px) and (orientation: portrait), (max-aspect-ratio: 3/5)", src: "/globe/opening-phone.webp", width: 390, height: 844, top: 185, bottom: 708 },
    { media: "(max-aspect-ratio: 1/1)", src: "/globe/opening-tablet.webp", width: 820, height: 1080, top: 240, bottom: 947 },
    { media: "(max-aspect-ratio: 7/5)", src: "/globe/opening-square.webp", width: 1250, height: 1030, top: 260, bottom: 899 },
    { media: "all", src: "/globe/opening-wide.webp", width: 1536, height: 900, top: 256, bottom: 768 },
];

export function openingCamera(poster: Stop) {
    return viewFor(openings.find(({ media }) => window.matchMedia(media).matches)!, poster, 0);
}

// Only flights between countries pull away from the surface. The opening
// camera settles directly into the user's measured viewport.
export function moveCamera(from: Camera, to: Camera, progress: number, mode: "direct" | "flight"): Camera {
    const t = progress * progress * (3 - 2 * progress);
    const lift = mode === "flight" ? 4 * t * (1 - t) : 0;
    const mix = (a: number, b: number) => a + (b - a) * t;
    const pull = (a: number, b: number, target: number) => mix(a, b) * (1 - lift) + target * lift;
    const delta = to.lng - from.lng;
    return {
        width: mix(from.width, to.width),
        height: mix(from.height, to.height),
        lng: from.lng + Math.atan2(Math.sin(delta), Math.cos(delta)) * t,
        lat: mix(from.lat, to.lat),
        radius: pull(from.radius, to.radius, Math.min(to.height * 0.37, to.width * 0.47)),
        roll: mix(from.roll, to.roll),
        cx: pull(from.cx, to.cx, to.width * 0.5),
        cy: pull(from.cy, to.cy, to.height * (to.width < to.height ? 0.52 : 0.69)),
    };
}

// Inverse of the fragment shader's ray/sphere intersection. DOM positions
// use CSS pixels, with positive y pointing down.
export function project(camera: Camera, pin: Coordinates) {
    const lat = pin.lat * radians;
    const delta = pin.lng * radians - camera.lng;
    const east = Math.cos(lat) * Math.sin(delta);
    const north = Math.sin(lat) * Math.cos(camera.lat) - Math.cos(lat) * Math.cos(delta) * Math.sin(camera.lat);
    const front = Math.sin(lat) * Math.sin(camera.lat) + Math.cos(lat) * Math.cos(delta) * Math.cos(camera.lat);
    const scale = (focal * camera.radius) / (distance - front);
    const cos = Math.cos(camera.roll);
    const sin = Math.sin(camera.roll);
    return {
        visible: front > horizonDot,
        x: camera.cx + scale * (east * cos - north * sin),
        y: camera.cy - scale * (east * sin + north * cos),
    };
}
