import type { createEarth } from "./renderer";
import { diveCamera } from "./flightCamera";
import type { MotionQuery } from "../display";

type Earth = NonNullable<ReturnType<typeof createEarth>>;

// One GPU surface per active room. Compile and upload while waiting for
// players so a slow network can never hold up the server's countdown.
export function createFlight(motion: MotionQuery) {
    const ready = shallowRef(false);
    const visibleRoom = shallowRef<string | null>(null);
    let earth: Earth | null = null;
    let canvas: HTMLCanvasElement | undefined;
    let pending = false;
    let generation = 0;

    function dispose() {
        generation++;
        pending = ready.value = false;
        earth?.dispose();
        earth = null;
        canvas?.remove();
        canvas = undefined;
    }
    async function prepare() {
        if (pending || ready.value || motion.matches) return;
        const epoch = generation;
        pending = true;
        try {
            const [{ createEarth }, { default: shader }] = await Promise.all([import("./renderer"), import("./flight.glsl?raw")]);
            if (epoch !== generation) return;
            canvas = document.createElement("canvas");
            const scene = createEarth(canvas, shader);
            if (!scene) return;
            earth = scene;
            canvas.addEventListener(
                "webglcontextlost",
                () => {
                    if (epoch === generation) dispose();
                },
                { once: true }
            );
            await Promise.all([scene.loadNight(), scene.loadTerrain(), scene.loadClouds()]);
            if (epoch !== generation) return;
            scene.resize({ width: 64, height: 36, top: 0, bottom: 36 }, 4096);
            scene.draw(diveCamera(64, 36, 1, 0.7), 0, true, 0.64, 1);
            ready.value = true;
            void scene.loadPillars().catch(() => {});
        } catch {
            if (epoch === generation) dispose();
        } finally {
            if (epoch === generation) pending = false;
        }
    }

    function attach(host: HTMLElement) {
        if (!earth || !canvas || !ready.value) return;
        const surface = canvas;
        const scene = earth;
        host.append(surface);
        return {
            scene,
            detach() {
                if (surface.parentElement !== host) return;
                surface.remove();
                // Street View needs the GPU during play. Retain the textures
                // for the return flight but release the large drawing buffer.
                surface.width = surface.height = 1;
            },
        };
    }
    return { ready, visibleRoom, prepare, attach, dispose };
}
