import type { Coordinates } from "~/types/appTypes";
import { arcPoint } from "../geodesic";
import { project, type Camera } from "./projection";
import { flightBounds } from "./flightBounds";
import { ease } from "./flightCamera";

type Pin = { location: Coordinates; color: string; label: string; distance: string; own: boolean };
export function plotGuesses(target: Coordinates, guesses: Pin[]) {
    const tracks = guesses.map((pin, index) => {
        const points = Array.from({ length: 41 }, (_, i) => arcPoint(target, pin.location, i / 40));
        const delay = 0.29 + (0.09 * index) / Math.max(1, guesses.length - 1);
        return { ...pin, points, delay };
    });
    // Reserve room for the local player and closest guesses first. The
    // individual delays still trace the paths from farthest to nearest.
    tracks.reverse().sort((a, b) => Number(b.own) - Number(a.own));
    return { target, tracks, bounds: flightBounds(target, guesses) };
}
export type FlightPlot = ReturnType<typeof plotGuesses>;

export function paintGuesses(ctx: CanvasRenderingContext2D, camera: Camera, plot: FlightPlot, t: number) {
    const { width, height } = camera;
    const scale = Math.min(1.3, Math.max(0.92, Math.min(width, height) / 660));
    const at = project(camera, plot.target);
    ctx.clearRect(0, 0, width, height);
    if (t <= 0.24) return;
    ctx.save();
    ctx.globalAlpha = ease(0.24, 0.39, t);
    ctx.lineJoin = ctx.lineCap = "round";
    function beacon(x: number, y: number, radius: number, color: string) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.shadowBlur = 12 * scale;
        ctx.shadowColor = color;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "#07172c";
        ctx.stroke();
    }
    const labels: { x: number; y: number; w: number; h: number }[] = [];
    // Project every sampled point, not just the endpoints. Stop at the
    // horizon when a guess is on the other side of the Earth.
    const ends = plot.tracks.map((track) => project(camera, track.location));
    const markers: { track: Pin; anchor: typeof at; opacity: number; onTarget: boolean; visible: boolean }[] = [];
    for (const [index, track] of plot.tracks.entries()) {
        const amount = ease(track.delay, track.delay + 0.215, t);
        if (!amount) continue;
        const end = ends[index]!;
        const length = Math.hypot(end.x - at.x, end.y - at.y);
        const lift = Math.min(height * 0.113, length * 0.31);
        let head = at;
        ctx.beginPath();
        ctx.moveTo(at.x, at.y);
        for (let k = 1; k <= Math.round(amount * 40); k++) {
            const point = project(camera, track.points[k]!);
            if (!point.visible) break;
            point.y -= Math.sin((k / 40) * Math.PI) * lift;
            ctx.lineTo(point.x, point.y);
            head = point;
        }
        ctx.lineWidth = scale * 2.2;
        ctx.strokeStyle = track.color;
        ctx.shadowColor = track.color;
        ctx.shadowBlur = 9;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 0.85;
        ctx.strokeStyle = "#ffffff99";
        ctx.stroke();
        if (amount < 1) beacon(head.x, head.y, 3.8 * scale, "#fff");
        if (amount < 0.84) continue;
        // A far-side guess gets a distance at the horizon, never a false pin.
        const anchor = end.visible ? end : head;
        markers.push({ track, anchor, opacity: ease(0.84, 1, amount), onTarget: length < 15 * scale, visible: end.visible });
    }
    for (let i = 0; i < 2; i++) {
        const phase = ((t - 0.24) * 2.3 + i * 0.5) % 1;
        ctx.beginPath();
        ctx.arc(at.x, at.y, (14 + 46 * phase) * scale, 0, Math.PI * 2);
        ctx.lineWidth = 2 * scale;
        ctx.strokeStyle = "rgba(255,208,109," + (1 - phase) * 0.95 + ")";
        ctx.stroke();
    }

    // Finish every arc before painting labels so paths cannot cross the text.
    const overlaps: string[] = [];
    for (const { track, anchor, opacity, onTarget, visible } of markers) {
        if (visible && onTarget) overlaps.push(track.color);
        else if (visible) beacon(anchor.x, anchor.y, 6.6 * scale, track.color);
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.font = "750 " + 14 * scale + 'px "GeoBattles Montserrat", sans-serif';
        ctx.textBaseline = "middle";
        const detail = track.distance;
        const name = ctx.measureText(track.label).width;
        const space = 14 * scale;
        const w = Math.ceil(Math.min(name, 104 * scale) + ctx.measureText(detail).width + 2.75 * space);
        const h = Math.ceil(35 * scale);
        // Keep labels clear of the target and one another. The recap map
        // and standings provide all distances even in tightly packed rooms.
        const x = Math.max(8, Math.min(anchor.x - w / 2, width - w - 8));
        const first = anchor.y > at.y ? 1 : -1;
        for (const slot of [first, -first, 2 * first, -2 * first, 3 * first, -3 * first]) {
            const gap = Math.max(space, 21) + (Math.abs(slot) - 1) * (h + 5);
            const y = anchor.y + Math.sign(slot) * (h / 2 + gap + (1 - opacity) * 10) - h / 2;
            if (y < 72 || y + h > height - 10 || (Math.abs(y + h / 2 - at.y) < h / 2 + 19 * scale && x < at.x + 19 * scale && x + w > at.x - 19 * scale)) continue;
            if (ends.some((pin) => pin.visible && pin.x > x - 11 && pin.x < x + w + 11 && pin.y > y - 11 && pin.y < y + h + 11)) continue;
            if (labels.some((box) => x < box.x + box.w + 4 && x + w + 4 > box.x && y < box.y + box.h + 4 && y + h + 4 > box.y)) continue;
            labels.push({ x, y, w, h });
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2);
            else ctx.rect(x, y, w, h);
            ctx.fillStyle = "#03101dec";
            ctx.fill();
            ctx.strokeStyle = track.color;
            ctx.lineWidth = 1.3;
            ctx.stroke();
            ctx.fillStyle = "#fff";
            ctx.fillText(track.label, x + space, y + h * 0.51, 104 * scale);
            ctx.textAlign = "right";
            ctx.fillStyle = "#d6ebff";
            ctx.fillText(detail, x + w - space, y + h * 0.51);
            break;
        }
        ctx.restore();
    }
    beacon(at.x, at.y, 12 * scale, "#ffcf68");
    beacon(at.x, at.y, 5 * scale, "#fff");
    // At city scale the gold beacon can completely cover a player's pin.
    // Share its rim instead of moving a guess away from its real location.
    const slice = (2 * Math.PI) / Math.max(1, overlaps.length);
    for (const [index, color] of overlaps.entries()) {
        const start = index * slice - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(at.x, at.y, 15 * scale, start, start + slice);
        ctx.lineCap = "butt";
        ctx.strokeStyle = "#07172c";
        ctx.lineWidth = 6 * scale;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3.5 * scale;
        ctx.stroke();
    }
    ctx.restore();
}
