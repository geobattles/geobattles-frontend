import type { Coordinates } from "~/types/appTypes";
import type { RegionGeometry } from "~/types/regions";
import { countryRings } from "./countryRings";
import { ease } from "./flightCamera";
import { project, type Camera } from "./projection";

export function flightOutline(map: RegionGeometry, code: string) {
    const shape = map.countries.find((country) => country.code === code);
    if (!shape) return;
    return countryRings(shape.paths).map((ring) => {
        const points: Coordinates[] = [];
        let [x, y] = ring.at(-1)!;
        for (const [endX, endY] of ring) {
            // Subdivide long, straight borders so they curve around the globe.
            const steps = Math.ceil(Math.hypot(endX - x, endY - y) / 5);
            for (let i = 0; i < steps; i++) {
                const lng = ((x + ((endX - x) * i) / steps) * 360) / map.width - 180;
                const lat = 90 - ((y + ((endY - y) * i) / steps) * 180) / map.height;
                points.push({ lat, lng });
            }
            x = endX;
            y = endY;
        }
        return points;
    });
}

// Only the public border lights up. Fade it before the horizon takes over.
export function paintOutline(ctx: CanvasRenderingContext2D, camera: Camera, outline: Coordinates[][], t: number) {
    if (t <= 0.47) return;
    ctx.clearRect(0, 0, camera.width, camera.height);
    if (t >= 0.78) return;
    ctx.save();
    ctx.globalAlpha = ease(0.47, 0.59, t) * (1 - ease(0.67, 0.78, t));
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const ring of outline) {
        let penDown = false;
        for (let i = 0; i <= ring.length; i++) {
            const point = project(camera, ring[i % ring.length]!);
            if (point.visible) {
                if (penDown) ctx.lineTo(point.x, point.y);
                else ctx.moveTo(point.x, point.y);
            }
            penDown = point.visible;
        }
    }
    ctx.strokeStyle = "#041e38aa";
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.shadowColor = "#33dafa";
    ctx.shadowBlur = 9;
    ctx.strokeStyle = "#a3f6ff";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
}
