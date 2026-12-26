import { createOrbitDrag } from "./drag";
import { moveCamera, openingCamera, project, viewFor, type Camera, type Frame, type Stop } from "./projection";
import { createEarth } from "./renderer";
import { posterStop } from "./practice";
import type { MotionQuery } from "../display";

interface PlayerOptions {
    canvas: HTMLCanvasElement;
    dock: HTMLElement;
    prompt: HTMLElement;
    anchors: HTMLElement[];
    stop: Stop;
    locked: boolean;
    motion: MotionQuery;
    ready: () => void;
    landed: () => void;
    fallback: () => void;
}

// The still and the canvas fill the same CSS container. Keep the buttons on
// their geographic targets even while the opening view adjusts to its size.
export function placePins(anchors: HTMLElement[], stop: Stop, camera: Camera, bounds?: Frame) {
    stop.pins.forEach((pin, index) => {
        const { x, y, visible } = project(camera, pin);
        const anchor = anchors[index]!;
        if (bounds) {
            const px = (x / camera.width) * bounds.width;
            const py = (y / camera.height) * bounds.height;
            const above = Math.min(102, Math.max(58, bounds.height * 0.11));
            anchor.toggleAttribute("hidden", !visible || px < 24 || px > bounds.width - 24 || py < bounds.top + above || py > bounds.bottom - 34);
        } else if (anchor.hidden) anchor.hidden = false;
        anchor.style.transform = `translate3d(${((100 * x) / camera.width).toFixed(4)}cqw,${((100 * y) / camera.height).toFixed(4)}cqh,0)`;
    });
}

export function startOrbit(options: PlayerOptions) {
    const { canvas, anchors, dock, prompt, motion } = options;
    const renderer = createEarth(canvas);
    if (!renderer) return null;
    let frame: Frame;
    let budget = 5_200_000;
    let previous = 0;
    let handle = 0;
    let disposed = false;
    let covered = !!document.querySelector("dialog[open]");
    let loaded = false;
    let presented = false;
    let elapsed = 0;
    let opening: Camera | undefined;
    let lastCamera: Camera | undefined;
    let settle = 0;
    let textureTimeout: number | undefined;
    let drift = 0;
    let slowFrames = 0;
    let trip: { from: Camera; progress: number } | null = null;

    const schedule = () => {
        if (loaded && !handle && !disposed && !document.hidden && !covered) handle = requestAnimationFrame(render);
    };
    const drag = createOrbitDrag(schedule, motion);
    const resize = () => {
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;
        if (frame && (width !== frame.width || height !== frame.height)) opening = undefined;
        // Both landmarks share the landing page as offset parent. Ignore
        // temporary transforms from the entrance animations.
        frame = { width, height, top: prompt.offsetTop + prompt.offsetHeight, bottom: dock.offsetTop };
        schedule();
    };
    const resetClock = () => {
        cancelAnimationFrame(handle);
        handle = 0;
        previous = 0;
        schedule();
    };
    // Pause the sky behind modal backdrops. Recheck all dialogs because
    // the account flow can switch between two in a single update.
    const dialogs = new MutationObserver(() => {
        const open = !!document.querySelector("dialog[open]");
        if (open !== covered) {
            covered = open;
            resetClock();
        }
    });
    dialogs.observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true });
    const resizeObserver = new ResizeObserver(resize);
    const dispose = () => {
        if (disposed) return;
        disposed = true;
        drag.reset();
        window.clearTimeout(textureTimeout);
        cancelAnimationFrame(handle);
        resizeObserver.disconnect();
        dialogs.disconnect();
        motion.removeEventListener("change", resetClock);
        document.removeEventListener("visibilitychange", resetClock);
        canvas.removeEventListener("webglcontextlost", fallback);
        renderer.dispose();
    };
    const fallback = () => {
        if (disposed) return;
        dispose();
        options.fallback();
    };

    const render = (now: number) => {
        handle = 0;
        if (disposed || document.hidden || !frame) return;
        const delta = previous ? Math.min((now - previous) / 1000, 0.1) : 0;
        // Reserve the low idle cadence for drift. Let the initial camera
        // move, country changes and touch gestures follow the display.
        const moving = !!trip || drag.active || (!!opening && !options.locked);
        if (previous && !moving && delta < 1 / 32) {
            schedule();
            return;
        }
        previous = now;
        const frozen = motion.matches;
        if (!frozen) elapsed += delta;
        // Adapt only after sustained misses, never for a few isolated stalls.
        // Keep all text and hit targets at native resolution.
        slowFrames = delta > 0.056 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
        const pixels = canvas.width * canvas.height;
        if (!frozen && slowFrames >= 12 && pixels > 800_000) {
            budget = Math.max(780_000, pixels * 0.72);
            slowFrames = 0;
        }
        // A still frame can render at up to 4K even after a slow animation.
        // The renderer retains the lower cap on phones and skips unchanged sizes.
        renderer.resize(frame, frozen ? 8_294_400 : budget);

        if (!presented && options.stop.pins === posterStop.pins) opening = openingCamera(posterStop);
        if (frozen) opening = undefined;
        if (!options.locked && !frozen && !trip && !opening && !drag.active) drift += delta * 0.24;
        const turn = Math.sin(drift);
        let camera = viewFor(frame, options.stop, turn);
        if (trip) {
            trip.progress = frozen ? 1 : Math.min(1, trip.progress + delta / 1.65);
            camera = moveCamera(trip.from, camera, trip.progress, "flight");
            if (trip.progress === 1) {
                trip = null;
                options.landed();
            }
        } else if (opening) {
            if (!frozen && !options.locked && !drag.active && elapsed > 0.2) settle = Math.min(1, settle + delta / 0.95);
            camera = moveCamera(opening, camera, settle, "direct");
            if (settle === 1) opening = undefined;
        }
        if (!trip) drag.apply(camera, frame, options.stop.pins[1].lat, now, delta);
        lastCamera = camera;
        renderer.draw(camera, elapsed, frozen || !presented);
        if (!trip) placePins(anchors, options.stop, camera, drag.active ? frame : undefined);
        if (!presented) {
            presented = true;
            options.ready();
        }
        if (!frozen) schedule();
        else previous = 0;
    };

    canvas.addEventListener("webglcontextlost", fallback);
    motion.addEventListener("change", resetClock);
    document.addEventListener("visibilitychange", resetClock);
    resize();
    for (const element of [canvas, prompt, dock]) resizeObserver.observe(element);
    // Keep the poster visible until the detailed first frame can replace it.
    // A slow optional texture must not hold up the interactive globe.
    // Keep practice playable on the poster if the required map stalls.
    textureTimeout = window.setTimeout(fallback, 8_000);
    const night = renderer.loadNight();
    const layers = [renderer.loadLights(options.stop.lights), renderer.loadClouds(), renderer.loadTerrain(), renderer.loadPillars()];
    const details = Promise.allSettled(layers.map((layer) => layer.then(schedule)));
    night.then(() => {
        if (disposed) return;
        window.clearTimeout(textureTimeout);
        const reveal = () => {
            if (loaded || disposed) return;
            window.clearTimeout(textureTimeout);
            loaded = true;
            schedule();
        };
        textureTimeout = window.setTimeout(reveal, 850);
        void details.then(reveal);
    }, fallback);

    return {
        drag,
        update(stop: Stop, locked: boolean) {
            if (stop !== options.stop) {
                if (stop.lights !== options.stop.lights) void renderer.loadLights(stop.lights).then(schedule, () => {});
                drag.reset();
                trip = { from: lastCamera ?? viewFor(frame, options.stop, Math.sin(drift)), progress: 0 };
                drift = 0;
                opening = undefined;
            }
            Object.assign(options, { stop, locked });
            schedule();
        },
        dispose,
    };
}
