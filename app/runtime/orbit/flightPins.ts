import type { Coordinates } from "~/types/appTypes";
import { arcPoint } from "../geodesic";
import { project, type Camera } from "./projection";
import { ease } from "./flightCamera";

type Pin = { location: Coordinates; color: string; label: string; distance: string; own: boolean };
export function plotGuesses(target: Coordinates, guesses: Pin[]) {
    let spread = 0;
    const tracks = guesses.map((pin, index) => {
        const a = pin.location;
        const rad = Math.PI / 180;
        const separation = Math.acos(
            Math.max(
                -1,
                Math.min(1, Math.sin(a.lat * rad) * Math.sin(target.lat * rad) + Math.cos(a.lat * rad) * Math.cos(target.lat * rad) * Math.cos((a.lng - target.lng) * rad))
            )
        );
        spread = Math.max(spread, separation);
        const points = Array.from({ length: 41 }, (_, i) => arcPoint(target, a, i / 40));
        const delay = 0.29 + (0.09 * index) / Math.max(1, guesses.length - 1);
        return { ...pin, points, delay };
    });
    // Reserve room for the local player and closest guesses first. The
    // individual delays still trace the paths from farthest to nearest.
    tracks.reverse().sort((a, b) => Number(b.own) - Number(a.own));
    return { target, tracks, spread };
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
    for (const track of plot.tracks) {
        const amount = ease(track.delay, track.delay + 0.215, t);
        if (!amount) continue;
        const end = project(camera, track.location);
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
        if (end.visible) beacon(end.x, end.y, 6.6 * scale, track.color);
        const opacity = ease(0.84, 1, amount);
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
        for (const side of [first, -first]) {
            const y = anchor.y + side * (h / 2 + Math.max(space, 21) + (1 - opacity) * 10) - h / 2;
            if (y < 62 || y + h > height - 10 || (Math.abs(y + h / 2 - at.y) < h / 2 + 19 && x < at.x + 14 && x + w > at.x - 14)) continue;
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
    for (let i = 0; i < 2; i++) {
        const phase = ((t - 0.24) * 2.3 + i * 0.5) % 1;
        ctx.beginPath();
        ctx.arc(at.x, at.y, (14 + 46 * phase) * scale, 0, Math.PI * 2);
        ctx.lineWidth = 2 * scale;
        ctx.strokeStyle = "rgba(255,208,109," + (1 - phase) * 0.95 + ")";
        ctx.stroke();
    }
    beacon(at.x, at.y, 12 * scale, "#ffcf68");
    beacon(at.x, at.y, 5 * scale, "#fff");
    ctx.restore();
}
