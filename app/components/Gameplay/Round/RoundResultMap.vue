<template>
    <section class="round-reveal-map" :class="{ 'compact-map': compact }" aria-label="Round answer and best guesses">
        <div class="round-map-stage">
            <Teleport :to="expandedTarget || 'body'" :disabled="!expanded || !expandedTarget">
                <div id="midround-map-slot" class="round-reveal-host" @pointerdown.capture="skip" @wheel.passive="skip"></div>
                <GameplayMapRecovery v-if="active" active class="round-map-recovery" />
            </Teleport>
            <GameplayRoundGuessReveal v-if="active && !expanded" :compact="compact" @replay="emit('replay')" />
            <button
                v-if="active && !revealing && compact && answer"
                ref="expandButton"
                type="button"
                class="result-map-button expand-map"
                :aria-expanded="expanded"
                @click="openMap"
            >
                <UiIcon name="fullscreen" /><span class="expand-label">Expand map</span>
            </button>
        </div>
        <div v-if="answer && (compact || !revealing)" class="map-details">
            <div class="map-location">
                <UiIcon name="target" />
                <div>
                    <span>Round location</span>
                    <strong>{{ coordinates }}</strong>
                </div>
            </div>
            <div v-if="mapReady" class="map-key" aria-label="Map legend">
                <span><UiIcon name="target" />{{ compact ? "Actual" : "Actual location" }}</span>
                <span v-if="distance">
                    <i class="guess-dot" :style="{ color: ownColor }" aria-hidden="true" />{{ compact ? "Your guess" : "Your best guess" }}
                    <strong v-if="!compact">{{ distance }}</strong>
                </span>
            </div>
            <slot name="compare" />
        </div>
        <dialog ref="dialog" class="expanded-result-map" :class="{ 'is-closing': closing }" :style="viewportStyle" :aria-labelledby="dialogTitle" @cancel.prevent="closeMap()">
            <header class="expanded-map-header">
                <div>
                    <h2 :id="dialogTitle">Round results map</h2>
                    <p v-if="coordinates">{{ coordinates }}</p>
                </div>
                <button ref="closeButton" type="button" class="result-map-button" aria-label="Close results map" @click="closeMap()"><UiIcon name="close" /></button>
            </header>
            <div ref="expandedTarget" class="expanded-map-stage" />
            <div ref="noticeTarget" />
        </dialog>
    </section>
</template>

<script setup lang="ts">
import type { Coordinates } from "~/types/appTypes";

const props = defineProps<{ answer?: Coordinates; distance: string; active: boolean; compact?: boolean }>();
const emit = defineEmits<{ replay: []; connectionTarget: [element: HTMLElement | null] }>();
const dialog = useTemplateRef("dialog");
const dialogTitle = useId();
const expandButton = useTemplateRef("expandButton");
const closeButton = useTemplateRef("closeButton");
const expandedTarget = useTemplateRef("expandedTarget");
const noticeTarget = useTemplateRef("noticeTarget");
const expanded = ref(false);
const closing = ref(false);
const viewportStyle = useViewportFit(() => expanded.value);
let closeTimer: ReturnType<typeof setTimeout> | undefined;

const openMap = () => {
    if (expanded.value || !dialog.value || !props.active || !props.compact) return;
    dialog.value.showModal();
    expanded.value = true;
    emit("connectionTarget", noticeTarget.value);
    closeButton.value?.focus({ preventScroll: true });
};
const finishClose = (restoreFocus: boolean) => {
    clearTimeout(closeTimer);
    if (!expanded.value) return;
    dialog.value?.close();
    expanded.value = closing.value = false;
    emit("connectionTarget", null);
    if (restoreFocus && props.active) expandButton.value?.focus({ preventScroll: true });
};
const closeMap = () => {
    if (closing.value || !expanded.value) return;
    if (motionQuery.matches) finishClose(true);
    else {
        closing.value = true;
        closeTimer = setTimeout(() => finishClose(true), 160);
    }
};
watch([() => props.active, () => props.compact], ([active, compact]) => {
    if (!active || !compact) finishClose(false);
});
onBeforeUnmount(() => finishClose(false));

const { motionQuery } = useNuxtApp().$display;
const google = useGoogleStore();
const player = usePlayerInfo();
const { getPlayerColorByID } = usePlayerLookup();
const { active: revealing, skip } = useNuxtApp().$gameRuntime.battleRoyale.reveal;
const ownColor = computed(() => getPlayerColorByID(player.value.ID ?? ""));
const mapReady = computed(() => google.mapStatus === "ready");
const formatCoordinate = (value: number, positive: string, negative: string) => `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
const coordinates = computed(() => (props.answer ? `${formatCoordinate(props.answer.lat, "N", "S")} · ${formatCoordinate(props.answer.lng, "E", "W")}` : ""));
</script>

<style scoped>
.round-reveal-map {
    position: relative;
    isolation: isolate;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--gb-menu-border);
    border-radius: clamp(0.85rem, 2vw, 1.5rem);
    background: var(--gb-surface);
    box-shadow: 0 12px 40px #01081170;
}
.round-map-stage,
.round-reveal-host,
.round-reveal-host > :deep(.game-map-host) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: 0;
}
.map-details {
    display: contents;
}
.round-reveal-host > :deep(.game-map-host) {
    color-scheme: light;
}
.map-location,
.map-key {
    position: absolute;
    inset-inline-start: clamp(0.38rem, 1.3vw, 0.9rem);
    display: flex;
    align-items: center;
    gap: 0.45rem;
    max-width: calc(100% - 0.8rem);
    padding: 0.28rem 0.55rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.6rem;
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    box-shadow: 0 2px 9px #01081180;
    pointer-events: none;
}
.map-location {
    inset-block-start: clamp(0.38rem, 1.3vw, 0.9rem);
    font-size: clamp(0.72rem, 2vw, 0.9rem);
}
.map-location div {
    display: grid;
}
.map-location div span {
    color: var(--gb-muted);
    font-size: 0.8em;
    font-weight: 650;
}
.map-location .ui-icon,
.map-key .ui-icon {
    color: var(--gb-text);
}
.map-key {
    inset-block-end: 1.95rem;
    gap: 0.62rem;
    flex-wrap: wrap;
    font-size: clamp(0.62rem, 1.75vw, 0.8rem);
}
.map-key > span {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    white-space: nowrap;
}
.map-key strong {
    color: var(--gb-accent);
    font-variant-numeric: tabular-nums;
}
.guess-dot {
    width: 0.6rem;
    height: 0.6rem;
    border: 1px solid #f4f5eb8f;
    border-radius: 50%;
    background: currentColor;
}
.round-reveal-map :deep(.round-map-recovery) {
    inset-block-end: 2.55rem;
    max-height: calc(100% - 5.6rem);
}
.compact-map {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    border-radius: clamp(0.64rem, 1.8vw, 0.95rem);
}
.compact-map .round-map-stage {
    position: relative;
    inset: auto;
    min-height: 0;
}
.compact-map .map-details {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.14rem 0.4rem;
    min-width: 0;
    padding: 0.2rem 0.44rem;
    pointer-events: auto;
    border-top: 1px solid var(--gb-menu-border);
    background: var(--gb-surface);
}
.compact-map :is(.map-location, .map-key) {
    position: static;
    max-width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    font-size: clamp(0.6rem, 1.6vw, 0.72rem);
    line-height: 1.18;
}
.compact-map .map-location {
    font-variant-numeric: tabular-nums;
}
.compact-map .map-location div span,
.compact-map .map-location > .ui-icon {
    @apply sr-only;
}
.compact-map .map-key {
    gap: 0.42rem;
    color: var(--gb-muted);
}
/* Landscape and narrow phones spend the caption's second line on the map instead. */
@media (orientation: landscape), (max-width: 385px) {
    .compact-map .map-details:has(> :not(.map-location, .map-key)) .map-key {
        @apply sr-only;
    }
}
.compact-map :deep(.round-map-recovery) {
    inset-block-end: 1.55rem;
    max-height: calc(100% - 1.95rem);
}
.result-map-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    min-width: 44px;
    min-height: 44px;
    padding-inline: 0.65rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-surface);
    color: var(--gb-text);
    font-size: 0.79rem;
    font-weight: 700;
}
.result-map-button:hover {
    background: var(--gb-raised);
    border-color: var(--gb-line);
}
.result-map-button .ui-icon {
    width: 1rem;
    height: 1rem;
}
.expand-map {
    position: absolute;
    z-index: 2;
    top: 0.32rem;
    left: 0.32rem;
    padding-inline: 0.56rem;
    background: var(--gb-menu-panel);
    box-shadow: 0 3px 10px #0108117a;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    font-size: 0.72rem;
}
.expanded-result-map {
    position: fixed;
    inset: var(--visible-top, var(--gb-screen-top, 0px)) 0 auto;
    width: 100%;
    max-width: none;
    height: var(--visible-height, var(--gb-viewport-height));
    max-height: none;
    margin: 0;
    padding: var(--gb-safe-top) var(--gb-safe-right) var(--gb-safe-bottom) var(--gb-safe-left);
    overflow: hidden;
    border: 0;
    background: var(--gb-bg);
    color: var(--gb-text);
}
.expanded-result-map[open] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) 0;
}
.expanded-result-map::backdrop {
    background: #020914dc;
}
.expanded-map-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.65rem;
    padding: 0.32rem clamp(0.5rem, 2vw, 1rem);
    border-bottom: 1px solid var(--gb-menu-border);
    background: var(--gb-surface);
}
.expanded-map-header h2 {
    font-size: 1.05rem;
}
.expanded-map-header p {
    color: var(--gb-muted);
    font: 0.72rem var(--gb-font-mono);
}
.expanded-map-stage {
    position: relative;
    min-height: 0;
    background: var(--gb-surface);
}
.expanded-map-stage :deep(.round-map-recovery) {
    inset-block-end: 2.5rem;
}
/* Phones give the whole panel to the map. The top corners hold Expand and Replay, and
   Compare sits above the provider's attribution line. */
@media (orientation: landscape) and (max-height: 540px), (orientation: portrait) and (max-width: 600px) {
    .compact-map {
        grid-template-rows: minmax(0, 1fr);
    }
    .compact-map .map-details {
        display: contents;
    }
    .compact-map :is(.map-location, .map-key) {
        @apply sr-only;
    }
    .compact-map .map-details :deep(.compare-launch) {
        position: absolute;
        z-index: 2;
        inset-block-end: 1.15rem;
        inset-inline-end: 0.32rem;
    }
    .compact-map .map-details :deep(.compare-button) {
        background: var(--gb-menu-panel);
        box-shadow: 0 3px 10px #0108117a;
    }
    .expand-label {
        @apply sr-only;
    }
    .expand-map {
        padding: 0;
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .expanded-result-map[open] {
        grid-template-rows: minmax(0, 1fr) 0;
    }
    .expanded-map-header {
        position: absolute;
        z-index: 2;
        inset: max(0.4rem, var(--gb-safe-top)) max(0.5rem, var(--gb-safe-right)) auto max(0.5rem, var(--gb-safe-left));
        padding: 0;
        border: 0;
        background: none;
        pointer-events: none;
    }
    .expanded-map-header > div {
        display: flex;
        align-items: baseline;
        gap: 0.6rem;
        padding: 0.45rem 0.85rem;
        border: 1px solid var(--gb-menu-border);
        border-radius: 999px;
        background: var(--gb-menu-panel);
        box-shadow: 0 3px 10px #0108117a;
    }
    .expanded-map-header h2 {
        font-size: 0.88rem;
    }
    .expanded-map-header button {
        background: var(--gb-menu-panel);
        box-shadow: 0 3px 10px #0108117a;
        pointer-events: auto;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .expanded-result-map[open] {
        animation: result-map-in 180ms ease-out both;
    }
    .expanded-result-map.is-closing {
        animation: result-map-out 150ms ease-in both;
    }
    @keyframes result-map-in {
        from {
            opacity: 0;
        }
    }
    @keyframes result-map-out {
        to {
            opacity: 0;
        }
    }
}
</style>
