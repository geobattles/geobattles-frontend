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

                <GameplayLiveMapCamera :map-ready="mapReady" :is-restoring="isRestoring" @zoom="zoom" @reset="resetMap" />
            </div>

            <GameplayLiveGuessActions
                :fullscreen="fullscreen"
                :lives="lives"
                :attempts="attempts"
                :error="error"
                :hint="hint"
                :submit-disabled="submitDisabled"
                :is-guess-pending="isGuessPending"
                @confirm="submit"
            />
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
            @confirm="submit"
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

const { mapVisible, mapReady, isRestoring, zoom, resetMap, hasDraft, attempts, error, submitDisabled, isGuessPending, hint, submit } = useGuessMap(props);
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
    --timer-width: auto;
    --timer-height: min(var(--timer-diameter), 65%);
    --timer-max-width: 65%;
    --timer-ratio: 1;
    --map-timer-clearance: 0.75rem;
    position: absolute;
    z-index: 1;
    inset: var(--map-timer-inset) 0 var(--map-timer-clearance);
    display: flex;
    justify-content: center;
    align-items: start;
    pointer-events: none;
}

.map-launcher:active {
    transform: translateY(1px);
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

.is-compact-map.is-map-modal {
    z-index: 25;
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

    .last-pin {
        --last-pin-animation: guess-stock-pulse 0.7s ease-out 2;
    }
    .last-pin .guess-count .ui-icon {
        animation: var(--last-pin-animation);
    }
}
</style>
<style>
@media (prefers-reduced-motion: no-preference) {
    @keyframes guess-stock-pulse {
        40% {
            scale: 1.2;
            color: #fff4ab;
            filter: drop-shadow(0 0 5px #efff80);
        }
    }
}
</style>
