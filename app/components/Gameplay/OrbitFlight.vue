<script setup lang="ts">
import { ASCENT_MS, PULLBACK_MS, STREET_REVEAL_MS, TILE_WINDOW_MS, ascentApproach, fitOrbit, descent, diveCamera, ease, orbitCamera } from "~/runtime/orbit/flightCamera";
import { flightOutline, paintOutline } from "~/runtime/orbit/flightOutline";
import { paintGuesses, plotGuesses } from "~/runtime/orbit/flightPins";
import { matchingLights } from "~/runtime/orbit/flightBounds";
import { ROUND_COUNTDOWN_MS } from "~/runtime/roundClock";
import { getCountryFlightCenter } from "~/utils/countryViewport";
import { formatGuessDistance, revealOrder } from "~/utils/resultUtils";

const props = defineProps<{ remaining?: () => number; duration?: number; ascent?: number; landing?: number | null; standings?: boolean }>();
const emit = defineEmits<{ cancel: [] }>();
const host = useTemplateRef("host");
const markers = useTemplateRef("markers");
const { $gameRuntime, $feedback } = useNuxtApp();
const { flight } = $gameRuntime;
const { revealedAnswers, lobbySettings } = useLobbyState();
const { fetchGeometry } = useRegionGeometry();
const country = props.ascent === undefined ? getCountryFlightCenter(lobbySettings.value?.conf.ccList) : undefined;
const results = useResultsStore();
const player = usePlayerInfo();
const { getPlayerColorByID, getPlayerNameFromID } = usePlayerLookup();
const round = lobbySettings.value?.currentRound ?? 1;

function confirmedPlot() {
    const target = revealedAnswers.value[round];
    if (!target) return;
    const pins = revealOrder(results.bestResults).map(([id, result]) => ({
        location: result.location,
        color: getPlayerColorByID(id),
        own: id === player.value.ID,
        label: id === player.value.ID ? "You" : getPlayerNameFromID(id),
        distance: formatGuessDistance(result),
    }));
    return plotGuesses(target, pins);
}

let teardown: (() => void) | undefined;
onMounted(() => {
    const element = host.value!;
    const start = props.ascent;
    const duration = start === undefined ? (props.duration ?? ROUND_COUNTDOWN_MS) : ASCENT_MS;
    const plot = start !== undefined ? confirmedPlot() : undefined;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || document.hidden || (!plot && !props.remaining)) return emit("cancel");
    const layer = flight.attach(element);
    if (!layer) return emit("cancel");
    const { scene } = layer;
    const ctx = markers.value?.getContext("2d");
    if (plot && !ctx) {
        layer.detach();
        return emit("cancel");
    }
    let frame: number | undefined;
    let width = element.clientWidth;
    let height = element.clientHeight;
    let resizeNeeded = true;
    const observer = new ResizeObserver(([entry]) => {
        if (!entry) return;
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        if (width === w && height === h) return;
        width = w;
        height = h;
        resizeNeeded = true;
    });
    observer.observe(element);
    let budget = 1_850_000;
    let fitted: ReturnType<typeof fitOrbit> | undefined;
    let previous = 0;
    let missed = 0;
    const remaining = () => (start !== undefined ? ASCENT_MS - (performance.now() - start) : props.remaining!());
    let detailed = false;
    let settled = false;
    let outline: ReturnType<typeof flightOutline>;
    if (country && ctx) {
        // Late or missing artwork must never delay the server's countdown.
        void fetchGeometry()
            .then((map) => {
                if (teardown && remaining() > duration * 0.53) outline = flightOutline(map, country.code);
            })
            .catch(() => {});
    }
    const region = country ? matchingLights([country]) : plot?.bounds.region;
    if (region) {
        // Never block the reveal or change framing once the camera settles.
        void scene.loadLights(region).then(
            () => {
                if (teardown && plot && remaining() > ASCENT_MS - TILE_WINDOW_MS) {
                    detailed = true;
                    fitted = undefined;
                }
            },
            () => {}
        );
    }
    const stopAudio = $feedback.flight(plot ? "rise" : "dive", remaining());
    if (plot && remaining() > ASCENT_MS - 350) $feedback.play("launch");
    const cancel = () => emit("cancel");

    function draw(now: number) {
        if (!flight.ready.value) return cancel();
        const t = Math.max(0, Math.min(1, 1 - remaining() / duration));
        const pullback = (t * ASCENT_MS) / PULLBACK_MS;
        const clearing = props.landing == null ? 0 : Math.max(0, Math.min(1, (now - props.landing) / STREET_REVEAL_MS));
        const approach = plot ? ascentApproach(plot.bounds, pullback) : descent(t) + clearing;
        // Bound fill cost if the panorama and the flight are competing for GPU time.
        if (!settled && previous) missed = now - previous > 46 ? missed + 1 : Math.max(0, missed - 1);
        if (missed >= 3 && budget > 550_000) {
            budget = Math.max(500_000, budget * 0.5);
            missed = 0;
            resizeNeeded = true;
        }
        previous = now;
        if (width && height) {
            if (resizeNeeded) {
                resizeNeeded = false;
                settled = false;
                if (fitted && (fitted.width !== width || fitted.height !== height)) fitted = undefined;
                // Cap fill on high-DPI phones during motion. The still
                // results frame and the separate pin layer stay sharp.
                const movingBudget = Math.min(width, height) <= 560 ? Math.min(budget, 1_120_000) : budget;
                scene.resize({ width, height, top: 0, bottom: height }, movingBudget);
                if (ctx) {
                    const dpr = Math.min(2, devicePixelRatio || 1);
                    const w = Math.round(width * dpr);
                    const h = Math.round(height * dpr);
                    if (ctx.canvas.width !== w) ctx.canvas.width = w;
                    if (ctx.canvas.height !== h) ctx.canvas.height = h;
                    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                }
            }
            if (plot && !fitted) fitted = fitOrbit(width, height, plot.bounds, detailed);
            const camera = plot && fitted ? orbitCamera(fitted, plot.bounds, pullback) : diveCamera(width, height, round, t, country, props.standings);
            // Spend extra pixels on one still frame instead of every moving frame.
            // The lighter 2D layer keeps pulsing while the globe holds its pose.
            if (!settled) {
                settled = !!plot && pullback >= 1;
                if (settled) scene.resize({ width, height, top: 0, bottom: height }, 3_600_000);
                scene.draw(camera, (duration * t) / 1000 + (plot ? 0 : 6.6), settled, approach, round);
            }
            if (plot && ctx) paintGuesses(ctx, camera, plot, pullback);
            if (outline && ctx) {
                paintOutline(ctx, camera, outline, t);
                if (t >= 0.78) outline = undefined;
            }
            if (plot && t > 0.92) element.style.opacity = String(1 - ease(0.92, 1, t));
        }
        if (plot ? t < 1 : clearing < 1) frame = requestAnimationFrame(draw);
    }
    const hide = () => {
        if (document.hidden) cancel();
    };
    motion.addEventListener("change", cancel);
    document.addEventListener("visibilitychange", hide);
    teardown = () => {
        observer.disconnect();
        if (frame !== undefined) cancelAnimationFrame(frame);
        document.removeEventListener("visibilitychange", hide);
        motion.removeEventListener("change", cancel);
        stopAudio();
        if (region && flight.ready.value) scene.releaseLights();
        layer.detach();
    };
    draw(performance.now());
});
onBeforeUnmount(() => {
    teardown?.();
    teardown = undefined;
});
</script>

<template>
    <div ref="host" class="orbit-flight" :class="{ ascent: ascent !== undefined }" aria-hidden="true">
        <canvas v-if="ascent !== undefined || country" ref="markers" class="orbital-pins" />
    </div>
</template>

<style scoped>
.orbit-flight,
.orbit-flight :deep(canvas) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
}
.orbit-flight {
    overflow: hidden;
    isolation: isolate;
    background: #030b15;
}
.orbital-pins {
    z-index: 1;
}
@media (prefers-reduced-motion: no-preference) {
    .orbit-flight.ascent::after {
        content: "";
        position: absolute;
        inset: 0;
        pointer-events: none;
        box-shadow: inset 0 0 14vmin #96e5ff85;
        animation: release 0.48s ease-out both;
    }
    @keyframes release {
        to {
            opacity: 0;
        }
    }
}
</style>
