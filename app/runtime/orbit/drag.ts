import type { MotionQuery } from "../display";
import type { Camera, Frame } from "./projection";

// Only the canvas captures a pointer. Pins, links and the dock keep their
// native tap behavior even when a swipe finishes on top of them.
export function createOrbitDrag(schedule: () => void, motion: MotionQuery) {
    let pointer: { id: number; x: number; y: number; time: number; moved: boolean } | undefined;
    let lat = 0;
    let lng = 0;
    let speed = 0;
    let returnAt = 0;
    let wake: number | undefined;
    let radius = 1;
    let roll = 0;
    let center = 0;

    function reset() {
        window.clearTimeout(wake);
        pointer = undefined;
        lat = lng = speed = returnAt = 0;
    }

    function start(event: PointerEvent) {
        if (!event.isPrimary || event.button !== 0 || pointer) return;
        (event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId);
        window.clearTimeout(wake);
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, moved: false };
        speed = 0;
    }

    function move(event: PointerEvent) {
        if (pointer?.id !== event.pointerId) return;
        const dx = event.clientX - pointer.x;
        const dy = event.clientY - pointer.y;
        if (!pointer.moved && Math.hypot(dx, dy) < 4) return;
        pointer.moved = true;
        // Undo the horizon tilt so a point on the ground tracks the finger.
        const east = dx * Math.cos(roll) - dy * Math.sin(roll);
        const down = dx * Math.sin(roll) + dy * Math.cos(roll);
        const turn = (-0.84 * east) / (radius * Math.max(0.4, Math.cos(center + lat)));
        lng += turn;
        const limit = Math.PI / 2;
        lat = Math.max(-limit, Math.min(limit, center + lat + down / radius)) - center;
        speed = 0.6 * speed + (0.4 * turn * 1000) / Math.max(8, event.timeStamp - pointer.time);
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.time = event.timeStamp;
        schedule();
    }

    function end(event: PointerEvent) {
        if (pointer?.id !== event.pointerId) return;
        // A tap on open space brings the pins back immediately.
        const delay = pointer.moved && event.type === "pointerup" ? 2000 : 0;
        if (!delay || motion.matches || event.timeStamp - pointer.time > 80) speed = 0;
        pointer = undefined;
        returnAt = delay ? performance.now() + delay : 0;
        // Reduced motion has no idle render loop to wake up the quiz.
        if (delay) wake = window.setTimeout(schedule, delay + 16);
        schedule();
    }

    function apply(camera: Camera, frame: Frame, latitude: number, now: number, delta: number) {
        radius = camera.radius * (frame.width / camera.width);
        roll = camera.roll;
        center = (latitude * Math.PI) / 180;
        if (!pointer && (lng || lat)) {
            if (now < returnAt && !motion.matches) {
                speed *= Math.exp(-delta / 0.2);
                lng += Math.max(-3, Math.min(3, speed)) * delta;
            } else if (now >= returnAt) {
                // Return by the shortest arc, including after several full spins.
                const decay = Math.exp(-delta * Math.min(12, (now - returnAt) / 30));
                lng = Math.atan2(Math.sin(lng), Math.cos(lng)) * decay;
                lat *= decay;
                if (motion.matches || Math.abs(lng) + Math.abs(lat) < 0.0001) reset();
            }
        }
        camera.lng += lng;
        camera.lat += lat;
    }

    return {
        start,
        move,
        end,
        reset,
        apply,
        get active() {
            return !!pointer?.moved || !!lng || !!lat;
        },
    };
}
