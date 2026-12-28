<template>
    <div
        ref="surface"
        class="guess-map-panel"
        :class="{
            'last-pin': lives === 1,
            'is-compact-map': compact,
            'is-landscape-map': landscape,
            'is-map-modal': fullscreen,
            'map-expanded': mode === 'expanded',
            'map-closed': mode === 'closed',
        }"
        :role="fullscreen ? 'dialog' : undefined"
        :aria-modal="fullscreen || undefined"
        :aria-label="fullscreen ? 'Choose your guess on the map' : undefined"
    >
        <div class="guess-map-frame" :inert="mode === 'closed'" :aria-hidden="mode === 'closed' || undefined">
            <header class="guess-map-header">
                <button v-if="fullscreen" ref="closeMap" type="button" class="hud-button close-map" aria-label="Close map" title="Close map" @click="emit('close')">
                    <UiIcon name="close" />
                </button>
                <h2 v-if="!fullscreen" class="guess-map-title"><UiIcon name="map" />Guess</h2>
                <div v-if="fullscreen" ref="mobileTimerHost" class="map-floating-timer" />
                <div v-if="fullscreen" ref="scoresHost" class="guess-map-scores" />
                <span v-if="!fullscreen" class="guess-count" :data-testid="mode === 'closed' ? undefined : 'guesses-left'">
                    <UiIcon name="pin" />
                    <span>{{ lives }} {{ lives === 1 ? "guess left" : "guesses left" }}</span>
                </span>
                <div v-if="!compact" class="guess-panel-actions">
                    <button
                        type="button"
                        class="hud-button"
                        :aria-label="mode === 'expanded' ? 'Shrink map' : 'Expand map'"
                        :title="mode === 'expanded' ? 'Shrink map' : 'Expand map'"
                        :aria-expanded="mode === 'expanded'"
                        aria-controls="gameplay-map-slot"
                        @click="emit('expand')"
                    >
                        <UiIcon :name="mode === 'expanded' ? 'shrink' : 'fullscreen'" />
                    </button>
                    <button ref="hideMap" type="button" class="hud-button" aria-label="Hide map" title="Hide map" @click="emit('close')"><UiIcon name="minus" /></button>
                </div>
            </header>
            <div class="guess-map-workspace">
                <div id="gameplay-map-slot" class="guess-map-slot" :data-active-guess-map="mapVisible || undefined"><GameplayMapGoogleMap /></div>
                <div v-if="!compact" v-show="mode === 'expanded'" ref="desktopTimerHost" class="guess-map-timer-host" />
                <div class="guess-map-controls" aria-label="Map camera" @click.stop @pointerdown.stop>
                    <div class="map-zoom">
                        <button type="button" class="hud-button" aria-label="Zoom map in" title="Zoom in" :disabled="!mapReady" @click="zoom(1)"><UiIcon name="plus" /></button>
                        <button type="button" class="hud-button" aria-label="Zoom map out" title="Zoom out" :disabled="!mapReady" @click="zoom(-1)"><UiIcon name="minus" /></button>
                    </div>
                    <button
                        type="button"
                        class="hud-button map-reset"
                        aria-label="Reset map view"
                        title="Reset map view"
                        :disabled="!mapReady || owner.isRestoring.value"
                        @click="resetMap"
                    >
                        <UiIcon name="target" />
                    </button>
                </div>
            </div>
            <footer class="guess-map-actions" @click.stop @pointerdown.stop>
                <p
                    v-if="!fullscreen || error"
                    :id="hintId"
                    class="guess-hint"
                    :class="{ 'pin-ready': hasDraft, 'sr-only': !fullscreen || !error, 'inline-guess-error': fullscreen && error }"
                    aria-live="polite"
                >
                    {{ fullscreen && error ? error : hint }}
                </p>
                <div class="map-action-row">
                    <span v-if="fullscreen" class="map-guesses-pill" :data-testid="mode === 'closed' ? undefined : 'guesses-left'">
                        <span v-if="dotCount > 0 && dotCount <= 5" class="map-guess-dots" aria-hidden="true">
                            <i v-for="dot in dotCount" :key="dot" :class="{ 'has-guess': dot <= lives }" />
                        </span>
                        <UiIcon name="pin" />
                        <span class="sr-only">{{ lives }} {{ lives === 1 ? "guess left" : "guesses left" }}</span>
                        <span aria-hidden="true"
                            ><strong>{{ lives }}</strong
                            ><span v-if="attempts > 0">/{{ attempts }}</span></span
                        >
                    </span>
                    <button
                        type="button"
                        class="confirm-guess"
                        :disabled="submitDisabled"
                        :aria-busy="isGuessPending"
                        :aria-label="isGuessPending ? 'Confirming guess' : 'Confirm Guess'"
                        :aria-describedby="!fullscreen || error ? hintId : undefined"
                        @click="game.submitGuess()"
                    >
                        <span v-if="isGuessPending" class="spinner" aria-hidden="true" />
                        <UiIcon v-else-if="!submitDisabled && fullscreen" name="check" />
                        <span>{{ isGuessPending ? "Sending…" : submitDisabled ? hint : "Confirm guess" }}</span>
                        <UiIcon v-if="!submitDisabled && !fullscreen" class="confirm-arrow" name="arrow" />
                    </button>
                </div>
            </footer>
        </div>
        <GameplayLiveMobileGuessDock
            v-if="compact && mode === 'closed'"
            ref="mobileDock"
            :playing="playing"
            :lives="lives"
            :attempts="attempts"
            :has-draft="hasDraft"
            :pending="isGuessPending"
            :place-disabled="!playing || !seconds || !lives || isGuessPending"
            :submit-disabled="submitDisabled"
            :can-return-to-start="canReturnToStart"
            @open="emit('open')"
            @confirm="game.submitGuess()"
            @return-to-start="emit('returnToStart')"
        />
        <button
            v-else-if="mode === 'closed'"
            ref="mapLauncher"
            class="map-launcher"
            type="button"
            aria-label="Open map"
            :aria-describedby="launcherCountId"
            :aria-expanded="false"
            aria-controls="gameplay-map-slot"
            @click="emit('open')"
        >
            <span class="launcher-icon"><UiIcon name="map" /></span>
            <span class="launcher-copy"
                ><strong>Map</strong><span :id="launcherCountId" data-testid="guesses-left">{{ lives }} {{ lives === 1 ? "guess left" : "guesses left" }}</span></span
            >
            <UiIcon v-if="hasDraft" class="launcher-pin" name="pin" />
            <UiIcon name="chevron-up" class="launcher-expand" />
        </button>
        <div v-if="!fullscreen" class="guess-feedback" :class="{ 'is-visible': error }">
            <p v-if="error" class="guess-error" role="alert"><UiIcon name="info" />{{ error }}</p>
        </div>
    </div>
</template>

<script setup lang="ts">
import { getCountryViewport } from "~/utils/countryViewport";

const props = defineProps<{
    mode: "closed" | "compact" | "expanded";
    fullscreen: boolean;
    compact: boolean;
    landscape: boolean;
    playing: boolean;
    seconds: number;
    lives: number;
    canReturnToStart?: boolean;
}>();
const emit = defineEmits<{ open: []; close: []; expand: []; returnToStart: [] }>();
const game = useGameMode();
const google = useGoogleStore();
const socket = useWebSocketStore();
const request = useRequestState();
const { lobbySettings } = useLobbyState();
const { isGuessPending } = useBattleRoyaleState();
const owner = useNuxtApp().$gameRuntime.battleRoyale;
const hintId = useId();
const launcherCountId = useId();
const surface = useTemplateRef("surface");
const scoresHost = useTemplateRef("scoresHost");
const desktopTimerHost = useTemplateRef("desktopTimerHost");
const mobileTimerHost = useTemplateRef("mobileTimerHost");
const timerHost = computed(() => (props.fullscreen ? mobileTimerHost.value : desktopTimerHost.value));
const mapLauncher = useTemplateRef("mapLauncher");
const mobileDock = useTemplateRef<{ focusMap: () => void }>("mobileDock");
const closeMap = useTemplateRef("closeMap");
const hideMap = useTemplateRef("hideMap");
defineExpose({
    surface,
    scoresHost,
    timerHost,
    focusLauncher: () => {
        if (mobileDock.value) mobileDock.value.focusMap();
        else mapLauncher.value?.focus({ preventScroll: true });
    },
    focusClose: () => (closeMap.value ?? hideMap.value)?.focus({ preventScroll: true }),
});
const mapReady = computed(() => google.isMapInitialized && google.mapStatus === "ready");
const mapVisible = computed(() => props.playing && props.mode !== "closed");
// Opening the visibility-hidden panel does not necessarily trigger ResizeObserver.
watch(
    mapVisible,
    (visible) => {
        if (visible) google.refreshMapLayout();
    },
    { flush: "post" }
);
const connected = computed(() => socket.isConnected && socket.isOnline);
const hasDraft = computed(() => !!owner.draftMarker.value);
const attempts = computed(() => lobbySettings.value?.conf.numAttempt ?? props.lives);
const dotCount = computed(() => Math.max(props.lives, attempts.value));
const error = computed(() => (props.playing && request.requestError?.command === "submit_location" ? request.requestError.message : ""));
const submitDisabled = computed(() => !props.playing || !mapReady.value || !props.seconds || !connected.value || game.modeLogic.isSubmitDisabled || isGuessPending.value);
const hint = computed(() => {
    if (!connected.value) return "Waiting for connection";
    if (!props.lives) return "No guesses left";
    if (!mapReady.value || owner.isRestoring.value) return "Preparing the map…";
    if (!props.seconds) return "Round ending";
    if (isGuessPending.value) return "Waiting for confirmation";
    return hasDraft.value ? "Pin selected" : props.fullscreen ? "Tap map to place pin" : "Choose a spot on the map";
});
const zoom = (direction: number) => {
    if (mapReady.value) google.setMapZoom((google.getMap.getZoom() ?? 2) + direction);
};
const resetMap = () => {
    if (mapReady.value && !owner.isRestoring.value) google.resetGameplayViewport(getCountryViewport(lobbySettings.value?.conf.ccList));
};
</script>

<style scoped>
.guess-map-panel {
    --map-width: clamp(21rem, 35vw, 36rem);
    --map-height: clamp(11.25rem, 32dvh, 19rem);
    position: absolute;
    z-index: 5;
    inset: auto auto var(--hud-bottom) var(--hud-left);
    inline-size: min(var(--map-width), calc(100% - var(--hud-left) - var(--hud-right)));
    min-inline-size: 0;
    pointer-events: none;
}
.guess-map-panel.map-expanded {
    --map-width: min(57vw, 57rem);
    --map-height: clamp(11.5rem, calc(var(--gameplay-height) - var(--hud-header) - var(--hud-bottom) - 13rem), 32rem);
}
.guess-map-frame {
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    padding: 0.38rem 0.75rem 0.75rem;
    gap: 0.625rem;
    border: 1px solid var(--hud-border);
    border-radius: 1.25rem;
    background: var(--hud-glass);
    box-shadow: var(--hud-shadow);
    pointer-events: auto;
}
.map-closed .guess-map-frame {
    position: absolute;
    inset: auto 0 0;
    visibility: hidden;
    opacity: 0;
    pointer-events: none;
}
.guess-map-header {
    display: flex;
    align-items: center;
    gap: clamp(0.34rem, 0.85vw, 0.75rem);
    min-inline-size: 0;
}
.guess-map-title {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 0.42rem;
    padding-inline-start: 0.25rem;
    color: var(--gb-text);
    font-size: 1.025rem;
    font-weight: 810;
    letter-spacing: -0.035em;
}
.guess-map-title .ui-icon {
    color: var(--round-accent);
}
.guess-map-header .guess-count {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-inline-start: auto;
    color: var(--gb-muted);
    font-size: clamp(0.74rem, 1.15vw, 0.87rem);
    font-weight: 680;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.guess-count .ui-icon {
    color: var(--round-accent);
}
.guess-panel-actions {
    display: flex;
    gap: 0.24rem;
}
.guess-panel-actions .hud-button:not(:hover) {
    background: transparent;
    border-color: transparent;
    color: var(--gb-muted);
}
.guess-map-workspace {
    position: relative;
    min-block-size: var(--map-height);
    overflow: hidden;
    border: 1px solid var(--hud-border);
    border-radius: 0.9rem;
    background: var(--gb-raised);
}
.guess-map-slot {
    position: absolute;
    inset: 0;
}
.map-expanded .guess-map-workspace {
    container-type: inline-size;
}
.map-expanded .guess-map-slot {
    isolation: isolate;
}
.guess-map-timer-host {
    --map-timer-inset: 0.75rem;
    --map-timer-clearance: 0.75rem;
    position: absolute;
    z-index: 1;
    inset: var(--map-timer-inset) 0 var(--map-timer-clearance);
    display: flex;
    justify-content: center;
    align-items: start;
    pointer-events: none;
}
.guess-map-timer-host :deep(.round-timer) {
    block-size: min(var(--timer-diameter), 65%);
    inline-size: auto;
    max-inline-size: 65%;
    aspect-ratio: 1;
}
.guess-map-slot :deep(.game-map-host) {
    inline-size: 100%;
    block-size: 100%;
    background: var(--gb-raised);
    color-scheme: light;
}
.guess-map-controls {
    position: absolute;
    z-index: 2;
    inset-block-start: 0.5rem;
    inset-inline-end: 0.5rem;
    display: flex;
    flex-direction: column;
    align-items: end;
    gap: 0.38rem;
    pointer-events: auto;
}
.guess-map-controls .hud-button {
    background-color: var(--hud-glass);
    box-shadow: 0 3px 12px #01081170;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
}
.map-zoom {
    display: flex;
    flex-direction: column;
}
.map-zoom > :first-child {
    border-end-start-radius: 0;
    border-end-end-radius: 0;
}
.map-zoom > :last-child {
    border-start-start-radius: 0;
    border-start-end-radius: 0;
    margin-block-start: -1px;
}
.guess-map-actions {
    display: grid;
    gap: 0.36rem;
}
.map-action-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
}
.confirm-guess {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 0.52rem;
    min-inline-size: 0;
    min-block-size: 3.125rem;
    padding: 0.5rem 0.85rem;
    border: 1px solid var(--gb-scenic-action-border);
    border-radius: 999px;
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
    font: 820 clamp(0.95rem, 1.25vw, 1.05rem) / 1.15 var(--gb-font-display);
    letter-spacing: -0.025em;
}
.confirm-guess:disabled {
    border-color: var(--gb-menu-border);
    background: var(--gb-raised);
    box-shadow: none;
    color: var(--gb-muted);
    font-size: 0.875rem;
    font-weight: 700;
}
.confirm-guess:enabled:focus-visible {
    outline-color: var(--gb-on-accent);
}
.confirm-guess[aria-busy="true"] {
    border-color: var(--round-accent);
    color: var(--gb-text);
}
.confirm-guess:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.confirm-guess:enabled:active,
.map-launcher:active {
    transform: translateY(1px);
}
.confirm-guess .spinner,
.confirm-arrow {
    inline-size: 1rem;
    block-size: 1rem;
}
.map-launcher {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.66rem;
    min-block-size: 3.4rem;
    max-inline-size: 100%;
    padding: 0.48rem 0.78rem 0.48rem 0.48rem;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
    box-shadow: var(--hud-shadow);
    pointer-events: auto;
}
.launcher-icon {
    display: grid;
    place-items: center;
    inline-size: 2.36rem;
    block-size: 2.36rem;
    border-radius: 50%;
    flex: none;
    background: #bcfb6415;
    color: var(--round-accent);
}
.launcher-icon .ui-icon {
    inline-size: 1.45rem;
    block-size: 1.45rem;
}
.launcher-copy {
    display: grid;
    gap: 0.16rem;
    color: var(--gb-text);
    text-align: start;
    line-height: 1.1;
}
.launcher-copy strong {
    font-size: 0.95rem;
}
.launcher-copy > span {
    font-size: 0.72rem;
    color: var(--gb-muted);
    white-space: nowrap;
}
.launcher-expand {
    margin-inline-start: auto;
}
.launcher-pin,
.launcher-expand {
    color: var(--round-accent);
}
.map-launcher:hover {
    border-color: var(--round-accent);
    background: var(--gb-raised);
}
.guess-feedback {
    position: absolute;
    z-index: 3;
    inset: auto 0 calc(100% + 0.5rem);
    display: none;
    pointer-events: none;
}
.guess-feedback.is-visible {
    display: grid;
    justify-items: start;
}
.guess-feedback p {
    display: flex;
    align-items: center;
    gap: 0.46rem;
    max-inline-size: 100%;
    padding: 0.42rem 0.62rem;
    border: 1px solid #bcfb6470;
    border-radius: 999px;
    background: var(--hud-glass);
    box-shadow: 0 4px 14px #01081170;
    color: var(--round-accent);
    font-size: 0.78rem;
    font-weight: 700;
    line-height: 1.25;
    backdrop-filter: blur(10px);
}
.guess-feedback .guess-error {
    border-color: #eb977d8c;
    background: #392823f5;
    color: #ffdbcd;
}
.is-map-modal :deep(.connection-failure-pill) {
    pointer-events: auto;
}

/* The map keeps its own bottom edge clear for attributions and controls. */
.guess-map-panel.is-compact-map {
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
}
.is-compact-map .guess-map-frame {
    position: absolute;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    border: 0;
    border-radius: 0;
    background: var(--gb-surface);
    padding: 0;
    transition-property: none;
}
.is-compact-map .guess-map-workspace {
    position: absolute;
    inset: var(--gb-safe-top) var(--gb-safe-right) var(--hud-dock-height) var(--gb-safe-left);
    min-block-size: 0;
    border: 0;
    border-radius: 0;
}
.is-compact-map .guess-map-header {
    position: absolute;
    z-index: 6;
    inset: max(0.45rem, var(--gb-safe-top)) var(--hud-right) auto var(--hud-left);
    display: flex;
    align-items: center;
    gap: 0.38rem;
    pointer-events: none;
}
.is-compact-map .close-map {
    visibility: visible;
    pointer-events: auto;
    box-shadow: var(--hud-shadow);
}
.map-floating-timer {
    position: absolute;
    inset-inline-start: 50%;
    translate: -50% 0;
    pointer-events: none;
}
.guess-map-scores {
    position: static;
    flex: 1;
    min-inline-size: 0;
    pointer-events: none;
}
.is-compact-map .guess-map-controls {
    inset: auto var(--hud-edge) 2rem auto;
    z-index: 5;
}
.is-compact-map .guess-map-actions {
    position: absolute;
    z-index: 6;
    inset: auto 0 0;
    display: grid;
    align-items: center;
    block-size: var(--hud-dock-height);
    padding: 0 var(--hud-right) var(--gb-safe-bottom) var(--hud-left);
    border-top: 1px solid var(--hud-border);
    background: var(--gb-surface);
    pointer-events: auto;
}
.is-compact-map .guess-hint.inline-guess-error {
    position: absolute;
    inset: auto var(--hud-right) calc(100% + 2rem) var(--hud-left);
    margin-inline: auto;
    width: fit-content;
    max-width: calc(100% - var(--hud-left) - var(--hud-right) - 3.75rem);
    inset-inline-end: calc(var(--hud-right) + 3.75rem);
    padding: 0.45rem 0.8rem;
    border: 1px solid #ff99897a;
    border-radius: 1rem;
    background: #3a2320f0;
    color: #ffdbcd;
    box-shadow: var(--hud-shadow);
    font-size: 0.8rem;
    font-weight: 700;
    pointer-events: none;
}
.is-compact-map .map-action-row {
    justify-content: center;
    gap: 0.65rem;
}
.map-guesses-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-block-size: 52px;
    padding: 0.25rem 0.78rem;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
    color: var(--gb-text);
    font-size: 0.78rem;
    font-weight: 760;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: auto;
}
.map-guesses-pill strong {
    color: var(--gb-text);
    font-weight: 850;
}
.map-guesses-pill .ui-icon {
    color: var(--round-accent);
}
.map-guess-dots + .ui-icon {
    display: none;
}
.map-guesses-pill span > span {
    color: var(--gb-muted);
    font-weight: 650;
}
.map-guess-dots {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
}
.map-guess-dots i {
    inline-size: 0.45rem;
    block-size: 0.45rem;
    border-radius: 50%;
    border: 1px solid var(--hud-border);
    background: var(--gb-raised);
}
.map-guess-dots .has-guess {
    border-color: var(--round-accent);
    background: var(--round-accent);
    box-shadow: 0 0 6px #cbfd7388;
}
.is-compact-map .confirm-guess {
    max-inline-size: 24rem;
    min-block-size: 52px;
    pointer-events: auto;
}
.is-compact-map.map-closed .guess-feedback {
    inset: auto var(--hud-right) var(--mobile-notice-bottom) var(--hud-left);
    justify-items: center;
}
.is-tight-game .map-floating-timer {
    position: static;
    translate: none;
}
.is-tight-game .is-compact-map .guess-map-header {
    inset-block-start: max(0.2rem, var(--gb-safe-top));
}
.is-tight-game .map-guesses-pill {
    min-block-size: 40px;
    padding-inline: 0.65rem;
}
.is-tight-game .is-compact-map .confirm-guess {
    min-block-size: 48px;
}
@media (max-width: 359px) {
    .map-guess-dots {
        display: none;
    }
    .map-guess-dots + .ui-icon {
        display: block;
    }
}
.is-compact-map.is-map-modal {
    z-index: 25;
}
.is-landscape-map .guess-map-controls {
    flex-direction: row;
    align-items: center;
}
.is-landscape-map .map-zoom {
    flex-direction: row;
}
.is-landscape-map .map-zoom > :first-child {
    border-radius: 999px 0 0 999px;
}
.is-landscape-map .map-zoom > :last-child {
    margin: 0 0 0 -1px;
    border-radius: 0 999px 999px 0;
}
@media (orientation: landscape) {
    .is-landscape-map .guess-hint.inline-guess-error {
        inset-inline-end: calc(var(--hud-right) + 9rem);
        max-width: calc(100% - var(--hud-left) - var(--hud-right) - 9rem);
    }
}

.guess-map-slot :deep(.gameplay-guess-pin) {
    --pin-fill: var(--player-pin-color, var(--gb-muted));
    position: relative;
    display: block;
    width: 1.15rem;
    height: 1.55rem;
    filter: drop-shadow(0 1px 2px #00140e) drop-shadow(0 0 1px #fff);
}
.guess-map-slot :deep(.gameplay-guess-pin[data-state="draft"]) {
    --pin-fill: var(--round-accent);
    width: 1.62rem;
    height: 2.15rem;
}
.guess-map-slot :deep(.gameplay-guess-pin::before) {
    position: absolute;
    inset: 0;
    background: var(--pin-fill);
    mask: url("/gameplay/map-icons/location.svg") center bottom / contain no-repeat;
    content: "";
}
.guess-map-slot :deep(.gameplay-guess-pin[data-state="confirmed"]::after) {
    position: absolute;
    inset: auto -45% -0.5rem;
    height: 1rem;
    border: 2px solid var(--round-accent);
    border-radius: 50%;
    opacity: 0;
    content: "";
}
@media (prefers-reduced-motion: no-preference) {
    .guess-map-panel:not(.map-closed) .guess-map-frame {
        animation: guess-map-reveal 220ms cubic-bezier(0.21, 0.7, 0.28, 1) both;
        transform-origin: left bottom;
    }
    .guess-map-panel.map-expanded .guess-map-frame {
        animation-name: guess-map-expand;
    }
    .guess-map-panel.is-map-modal .guess-map-frame {
        animation-name: guess-map-mobile-open;
    }
    .is-compact-map.map-closed .guess-map-frame {
        translate: 0 0.45rem;
        transition:
            opacity 190ms ease-out,
            translate 190ms ease-out,
            visibility 0s linear 190ms;
    }
    .guess-feedback.is-visible p {
        animation: guess-feedback-in 180ms ease-out both;
    }
    .guess-map-slot :deep(.gameplay-guess-pin[data-state="draft"]::before) {
        animation: guess-feedback-in 160ms ease-out both;
    }
    .guess-map-slot :deep(.gameplay-guess-pin[data-state="confirmed"]::after) {
        animation: guess-pin-ripple 500ms ease-out both;
    }
    .confirm-arrow {
        transition: transform 160ms ease-out;
    }
    .confirm-guess:enabled:hover .confirm-arrow {
        transform: translateX(0.2rem);
    }
    .confirm-guess {
        transition:
            box-shadow 150ms ease,
            transform 120ms ease;
    }
}
@keyframes guess-map-reveal {
    from {
        opacity: 0.45;
        transform: translateY(5px) scale(0.98);
    }
}
@keyframes guess-map-expand {
    from {
        opacity: 0.5;
        transform: translateY(7px) scale(0.975);
    }
}
@keyframes guess-map-mobile-open {
    from {
        opacity: 0.7;
        translate: 0 0.6rem;
    }
}
@keyframes guess-feedback-in {
    from {
        opacity: 0;
        transform: translateY(4px);
    }
}
@keyframes guess-pin-ripple {
    from {
        opacity: 0.8;
        transform: scale(0.55);
    }
    to {
        opacity: 0;
        transform: scale(1.5);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .last-pin :is(.guess-count, .map-guesses-pill) .ui-icon,
    .last-pin .map-guess-dots .has-guess,
    .last-pin :deep(.stock-readout .ui-icon) {
        animation: last-pin 0.7s ease-out 2;
    }
    @keyframes last-pin {
        40% {
            scale: 1.2;
            color: #fff4ab;
            filter: drop-shadow(0 0 5px #efff80);
        }
    }
}
</style>
