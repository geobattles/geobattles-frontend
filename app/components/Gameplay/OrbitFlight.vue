<script setup lang="ts">
import { ASCENT_MS, CLEAR_FOG_MS, descent, diveCamera, ease, orbitCamera } from "~/runtime/orbit/flightCamera";
import { paintGuesses, plotGuesses } from "~/runtime/orbit/flightPins";
import { ROUND_COUNTDOWN_MS } from "~/runtime/roundClock";
import { formatGuessDistance, revealOrder } from "~/utils/resultUtils";

const props = defineProps<{ remaining?: () => number; duration?: number; ascent?: number; landing?: number | null }>();
const emit = defineEmits<{ cancel: [] }>();
const host = useTemplateRef("host");
const markers = useTemplateRef("markers");
const { $gameRuntime, $feedback } = useNuxtApp();
const { flight } = $gameRuntime;
const { revealedAnswers, lobbySettings } = useLobbyState();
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
    let width = 0,
        height = 0;
    let budget = 1_850_000;
    let previous = 0;
    let missed = 0;
    const remaining = () => (start !== undefined ? ASCENT_MS - (performance.now() - start) : props.remaining!());
    const stopAudio = $feedback.flight(plot ? "rise" : "dive", remaining());
    const cancel = () => emit("cancel");

    function draw(now: number) {
        if (!flight.ready.value) return cancel();
        const t = Math.max(0, Math.min(1, 1 - remaining() / duration));
        const clearing = props.landing == null ? 0 : Math.max(0, Math.min(1, (now - props.landing) / CLEAR_FOG_MS));
        const approach = plot ? 1 - ease(-0.07, 0.61, t) : descent(t) + clearing;
        // Bound fill cost if the panorama and the flight are competing for GPU time.
        if (previous && now - previous > 46 && ++missed === 3 && budget > 550_000) {
            budget = Math.max(500_000, budget * 0.5);
            missed = 0;
            width = 0;
        }
        previous = now;
        const w = element.clientWidth;
        const h = element.clientHeight;
        if (w && h) {
            if (width !== w || height !== h) {
                width = w;
                height = h;
                scene.resize({ width, height, top: 0, bottom: height }, budget);
                if (ctx) {
                    const dpr = Math.min(2, devicePixelRatio || 1);
                    ctx.canvas.width = Math.round(width * dpr);
                    ctx.canvas.height = Math.round(height * dpr);
                    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                }
            }
            const camera = plot ? orbitCamera(width, height, plot.target, plot.spread, t) : diveCamera(width, height, round, t);
            // Time the existing shooting star to cross just before the bank.
            scene.draw(camera, (duration * t) / 1000 + (plot ? 0 : 6.6), false, approach);
            if (plot && ctx) paintGuesses(ctx, camera, plot, t);
            if (plot) element.style.opacity = String(1 - ease(0.865, 1, t));
        }
        if (plot ? t < 1 : clearing < 1) frame = requestAnimationFrame(draw);
    }
    const hide = () => {
        if (document.hidden) cancel();
    };
    motion.addEventListener("change", cancel);
    document.addEventListener("visibilitychange", hide);
    teardown = () => {
        if (frame !== undefined) cancelAnimationFrame(frame);
        document.removeEventListener("visibilitychange", hide);
        motion.removeEventListener("change", cancel);
        stopAudio();
        layer.detach();
    };
    draw(performance.now());
});
onBeforeUnmount(() => teardown?.());
</script>

<template>
    <div ref="host" class="orbit-flight" :class="{ ascent: ascent !== undefined }" aria-hidden="true">
        <canvas v-if="ascent !== undefined" ref="markers" class="orbital-pins" />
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
    background: #c9deed;
}
.orbital-pins {
    z-index: 1;
}
</style>
