<template>
    <dialog ref="sheet" class="expedition-journey" :class="{ 'journey-overlay': compact }" :aria-labelledby="titleId" @cancel.prevent="emit('close')">
        <header class="journey-header">
            <div>
                <h2 :id="titleId"><UiIcon name="map" />{{ stops.length > 1 ? "Expedition Journey" : "Answer Map" }}</h2>
                <p v-if="description">{{ description }}</p>
            </div>
            <button v-if="compact" ref="closeButton" class="journey-control" type="button" aria-label="Close journey map" @click="emit('close')"><UiIcon name="close" /></button>
        </header>
        <div class="journey-canvas">
            <div v-show="canShowMap" id="endgame-map-slot" class="journey-map-host" aria-label="Expedition locations" @pointerdown.capture="skip" @wheel.passive="skip"></div>
            <GameplayRoundGuessReveal v-if="active && canShowMap && view !== 'journey' && (!compact || open)" compact journey />
            <GameplayRoundCompareLaunch v-if="view !== 'journey'" class="journey-compare" :round="view" :active="active && (!compact || open)" />
            <div v-if="!canShowMap" class="journey-fallback">
                <UiIcon name="compass" />
                <p>{{ stops.length ? "Expedition locations" : "Expedition complete" }}</p>
                <span v-if="!stops.length">Round locations unavailable</span>
            </div>
            <div v-if="canShowMap" class="journey-map-controls" aria-label="Map camera">
                <button type="button" class="journey-control" aria-label="Zoom journey map in" @click="zoom(1)"><UiIcon name="plus" /></button>
                <button type="button" class="journey-control" aria-label="Zoom journey map out" @click="zoom(-1)"><UiIcon name="minus" /></button>
                <button type="button" class="journey-control" aria-label="Fit journey map" @click="google.refreshMapLayout()"><UiIcon name="target" /></button>
            </div>
            <GameplayMapRecovery v-if="active && stops.length" class="journey-recovery" />
        </div>
        <div v-if="stops.length > 1" class="journey-picker" role="group" aria-label="Choose round to review">
            <button type="button" :aria-pressed="view === 'journey'" @click="selected = null">All rounds</button>
            <button v-for="stop in stops" :key="stop.round" type="button" :aria-pressed="view === stop.round" @click="selected = stop.round">Round {{ stop.round }}</button>
        </div>
        <div ref="connectionTarget" class="journey-connection" />
    </dialog>
</template>

<script setup lang="ts">
import { expeditionStops, formatGuessDistance, hasGuess, roundResultPoints } from "~/utils/resultUtils";

const props = defineProps<{ active: boolean; compact: boolean; open: boolean; round?: number | null }>();
const emit = defineEmits<{ close: []; connectionTarget: [element: HTMLElement | null] }>();
const titleId = useId();
const sheet = useTemplateRef("sheet");
const closeButton = useTemplateRef("closeButton");
const connectionTarget = useTemplateRef("connectionTarget");
const { lobbySettings, revealedAnswers } = useLobbyState();
const player = usePlayerInfo();
const battle = useBattleRoyaleStore();
const { skip } = useNuxtApp().$gameRuntime.battleRoyale.reveal;
watch(
    () => props.open,
    (open) => {
        if (!open && props.active) skip();
    }
);
const game = useGameMode();
const google = useGoogleStore();
const selected = ref<number | null>(null);
const matchKey = computed(() => JSON.stringify([lobbySettings.value?.ID, lobbySettings.value?.gameId]));
const stops = computed(() => expeditionStops(revealedAnswers.value, lobbySettings.value?.currentRound ?? 0));
const view = computed(() =>
    stops.value.some(({ round }) => round === selected.value) ? selected.value! : stops.value.length > 1 ? "journey" : (stops.value[0]?.round ?? "journey")
);
const canShowMap = computed(() => stops.value.length > 0 && google.mapStatus === "ready");
const description = computed(() => {
    if (!stops.value.length) return "";
    if (view.value === "journey") return `${stops.value.length} completed rounds`;
    const score = lobbySettings.value?.endResults[view.value]?.[player.value.ID ?? ""];
    if (!score) return `Round ${view.value}`;
    return `Round ${view.value} · ${hasGuess(score) ? formatGuessDistance(score) : "No guess"} · ${roundResultPoints(score).toLocaleString()} pts`;
});
const reviewKey = computed(() => JSON.stringify([matchKey.value, view.value, stops.value]));
watch(matchKey, () => (selected.value = null));
// The standings can point the map at the round they show.
watch(
    () => props.round,
    (round) => (selected.value = round ?? null)
);
watch(
    () => props.active,
    (active) => {
        if (!active) selected.value = null;
    }
);
watch(
    [() => props.active, reviewKey],
    () => {
        if (props.active && stops.value.length && game.currentMode === "BattleRoyale") battle.reviewFinishedMap(view.value);
    },
    { immediate: true, flush: "post" }
);
const zoom = (delta: number) => {
    skip();
    if (google.isMapInitialized) google.setMapZoom((google.getMap.getZoom() ?? 2) + delta);
};

let wasModal = false;
const sync = () => {
    const dialog = sheet.value;
    if (!dialog) return;
    const modal = props.active && props.compact && props.open;
    const shown = props.active && (!props.compact || modal);
    if (dialog.open && (!shown || wasModal !== modal)) dialog.close();
    wasModal = modal;
    emit("connectionTarget", modal ? connectionTarget.value : null);
    if (!shown || dialog.open) return;
    if (modal) {
        dialog.showModal();
        closeButton.value?.focus({ preventScroll: true });
    } else {
        const focused = document.activeElement;
        dialog.show();
        if (focused instanceof HTMLElement && focused !== document.body) focused.focus({ preventScroll: true });
    }
};
watch(() => [props.active, props.compact, props.open], sync, { flush: "post" });
onMounted(sync);
onBeforeUnmount(() => {
    emit("connectionTarget", null);
    sheet.value?.close();
});
</script>

<style scoped>
.expedition-journey[open] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
}
.expedition-journey {
    position: static;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--gb-menu-border);
    border-radius: var(--finish-radius);
    background: var(--gb-menu-panel);
    box-shadow: 0 10px 32px #01081154;
    color: var(--gb-text);
}
.journey-connection {
    position: absolute;
    width: 0;
    height: 0;
}
.expedition-journey::backdrop {
    background: var(--gb-bg);
}
.expedition-journey.journey-overlay {
    position: fixed;
    inset: var(--gb-screen-top, 0px) 0 auto;
    height: var(--gb-viewport-height);
    padding: var(--gb-safe-top) var(--gb-safe-right) var(--gb-safe-bottom) var(--gb-safe-left);
    border: 0;
    border-radius: 0;
    background: var(--gb-surface);
}
.journey-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 3.35rem;
    gap: 0.44rem;
    padding: 0.48rem var(--finish-padding);
    border-bottom: 1px solid var(--gb-menu-border);
}
.journey-header h2 {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: clamp(1rem, 1.6vw, 1.25rem);
    letter-spacing: -0.035em;
}
.journey-header h2 .ui-icon {
    color: var(--gb-accent);
}
.journey-header p {
    margin-top: 0.13rem;
    color: var(--gb-muted);
    font-size: 0.76rem;
    font-variant-numeric: tabular-nums;
}
.journey-canvas {
    position: relative;
    min-height: 0;
    background:
        linear-gradient(180deg, #030b154d, #030b15cc),
        url("/images/orbit-night.webp") 63% 50% / cover no-repeat;
}
.journey-map-host,
.journey-map-host > :deep(.game-map-host) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    color-scheme: light;
}
.journey-fallback {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.32rem;
    padding: 0.45rem;
    text-align: center;
    text-shadow: 0 1px 8px var(--gb-bg);
}
.journey-fallback .ui-icon {
    color: var(--gb-accent);
    font-size: clamp(1.6rem, 4dvh, 3rem);
}
.journey-fallback p {
    font: 830 clamp(1rem, 2vw, 1.55rem) / 1.12 var(--gb-font-display);
    letter-spacing: -0.035em;
}
.journey-fallback span {
    color: var(--gb-muted);
    font-size: 0.83rem;
}
.journey-map-controls {
    position: absolute;
    inset: 0.42rem 0.45rem auto auto;
    display: grid;
    gap: 0.28rem;
}
.journey-compare {
    position: absolute;
    inset: 0.42rem auto auto 0.45rem;
}
.journey-control {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 50%;
    background: var(--gb-menu-panel);
    color: var(--gb-text);
}
.journey-control:hover,
.journey-picker button:hover {
    background: var(--gb-raised);
    border-color: var(--gb-text);
}
.journey-picker {
    display: flex;
    gap: 0.4rem;
    min-width: 0;
    padding: 0.46rem var(--finish-padding);
    overflow-x: auto;
    scrollbar-width: thin;
}
.journey-picker button {
    flex: none;
    min-height: 38px;
    padding-inline: 0.86rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: transparent;
    color: var(--gb-text);
    font-size: 0.76rem;
    font-weight: 720;
}
.journey-overlay .journey-picker button {
    min-height: 44px;
}
.journey-picker button[aria-pressed="true"] {
    border-color: var(--gb-accent);
    background: #bcfb6415;
    color: var(--gb-accent);
}
.journey-canvas :deep(.journey-recovery) {
    inset-block-end: 2.15rem;
    max-height: calc(100% - 2.85rem);
}
.journey-picker button:focus-visible {
    outline-offset: -3px;
}
@media (orientation: landscape) and (max-height: 635px) {
    .journey-map-controls {
        display: flex;
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .journey-overlay[open] {
        grid-template-columns: auto minmax(0, 1fr) auto;
        grid-template-rows: auto minmax(0, 1fr);
        grid-template-areas: "title picker close" "map map map";
        gap: 0.25rem;
        padding-block-start: max(0.25rem, var(--gb-safe-top));
    }
    .journey-header {
        display: contents;
    }
    .journey-header > div {
        grid-area: title;
        align-self: center;
        padding-inline-start: 0.5rem;
    }
    .journey-header > button {
        grid-area: close;
        margin-inline-end: 0.25rem;
    }
    .journey-picker {
        grid-area: picker;
        padding: 0;
        justify-content: safe center;
    }
    .journey-picker button {
        padding-inline: 0.6rem;
    }
    .journey-canvas {
        grid-area: map;
    }
}
</style>
