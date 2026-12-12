import { flight, project, viewFor, type Frame, type Stop } from "./projection";
import { createEarth } from "./renderer";

interface PlayerOptions {
    canvas: HTMLCanvasElement;
    dock: HTMLElement;
    prompt: HTMLElement;
    anchors: HTMLElement[];
    stop: Stop;
    paused: boolean;
    locked: boolean;
    ready: () => void;
    landed: () => void;
    fallback: () => void;
}

export function startOrbit(options: PlayerOptions) {
    const { canvas, anchors, dock, prompt } = options;
    const renderer = createEarth(canvas);
    if (!renderer) return null;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame: Frame;
    let budget = 3_700_000;
    let previous = 0;
    let handle = 0;
    let disposed = false;
    let loaded = false;
    let presented = false;
    let elapsed = 0;
    let initial = motion.matches || options.paused ? 1 : 0;
    let drift = 0;
    let slowFrames = 0;
    let trip: { stop: Stop; drift: number; progress: number } | null = null;

    const still = () => options.paused || motion.matches;
    const schedule = () => {
        if (loaded && !handle && !disposed && !document.hidden) handle = requestAnimationFrame(render);
    };
    const resize = () => {
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;
        // Both landmarks share the landing page as offset parent. Ignore
        // temporary transforms from the entrance animations.
        frame = { width, height, top: prompt.offsetTop + prompt.offsetHeight, bottom: dock.offsetTop };
        renderer.resize(frame, budget);
        schedule();
    };
    const resetClock = () => {
        cancelAnimationFrame(handle);
        handle = 0;
        previous = 0;
        schedule();
    };
    const resizeObserver = new ResizeObserver(resize);
    const dispose = () => {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(handle);
        resizeObserver.disconnect();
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
        if (previous && delta < 1 / 32) {
            schedule();
            return;
        }
        previous = now;
        const frozen = still();
        if (!frozen) elapsed += delta;
        // Adapt only after sustained misses, never for a few isolated stalls.
        // Keep all text and hit targets at native resolution.
        slowFrames = delta > 0.056 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
        const pixels = canvas.width * canvas.height;
        if (slowFrames >= 12 && pixels > 800_000) {
            budget = Math.max(780_000, pixels * 0.72);
            slowFrames = 0;
            renderer.resize(frame, budget);
        }

        if (!options.locked && !frozen && !trip) {
            initial = Math.min(1, initial + delta / 2.25);
            drift += delta * 0.24;
        }
        const turn = Math.sin(drift);
        let camera = viewFor(frame, options.stop, turn);
        if (trip) {
            trip.progress = frozen ? 1 : Math.min(1, trip.progress + delta / 1.65);
            camera = flight(frame, viewFor(frame, trip.stop, trip.drift), camera, trip.progress);
            if (trip.progress === 1) {
                trip = null;
                options.landed();
            }
        } else if (initial < 1) {
            // Ease into the approach, keeping the globe visible from frame one.
            const approach = (1 - initial) ** 3;
            camera.lng -= approach * 0.15;
            camera.radius *= 1 - approach * 0.18;
            camera.cy -= approach * 0.16 * camera.radius;
        }
        renderer.draw(camera, elapsed);
        if (!trip) {
            options.stop.pins.forEach((pin, index) => {
                const { x, y } = project(camera, pin);
                anchors[index]!.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
            });
        }
        if (!presented) {
            presented = true;
            options.ready();
            // Secondary layers can fail independently of the quiz.
            void renderer.loadClouds().then(schedule, () => {});
            void renderer.loadTerrain().then(schedule, () => {});
        }
        if (!frozen) schedule();
        else previous = 0;
    };

    canvas.addEventListener("webglcontextlost", fallback);
    motion.addEventListener("change", resetClock);
    document.addEventListener("visibilitychange", resetClock);
    resize();
    for (const element of [canvas, prompt, dock]) resizeObserver.observe(element);
    renderer
        .loadNight()
        .then(() => {
            loaded = true;
            schedule();
        })
        .catch(fallback);

    return {
        update(stop: Stop, paused: boolean, locked: boolean) {
            if (stop !== options.stop) {
                trip = { stop: options.stop, drift: Math.sin(drift), progress: 0 };
                drift = 0;
                initial = 1;
            }
            Object.assign(options, { stop, paused, locked });
            schedule();
        },
        dispose,
    };
}
