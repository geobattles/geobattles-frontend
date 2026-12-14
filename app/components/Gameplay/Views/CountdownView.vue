<template>
    <section
        class="countdown-screen"
        :class="{ 'has-standings': standings.length, 'countdown-light': light, airborne, clearing: landing !== null }"
        :inert="landing !== null"
        :aria-labelledby="titleId"
        :style="{ '--countdown-offset': offset + 'ms', '--countdown-duration': duration + 'ms' }"
    >
        <GameplayOrbitFlight v-if="airborne" :remaining="remaining" :duration="duration" :landing="landing" :standings="standings.length > 0" @cancel="airborne = false" />
        <img v-else class="horizon" src="/images/orbit-night.webp" width="1586" height="992" alt="" fetchpriority="high" />
        <header class="countdown-header">
            <UiWordmark />
            <span class="room-name">{{ lobbySettings?.conf.name }}</span>
        </header>
        <div class="countdown-stage">
            <h1 :id="titleId" class="round-heading">
                Round {{ round }}<small v-if="roundCount"> of {{ roundCount }}</small>
                <span class="sr-only"> starting</span>
            </h1>
            <div class="orbit-slot">
                <GameplayCountdownOrbit :seconds="seconds" :light="light" :class="{ 'flight-clock': airborne }" />
                <p class="sr-only" role="status" aria-atomic="true">
                    {{ seconds ? `${seconds} ${seconds === 1 ? "second" : "seconds"} until the round starts` : "" }}
                </p>
            </div>
            <GameplayCountdownLeaderboard v-if="standings.length" class="standings-slot" :rows="standings" />
        </div>
    </section>
</template>

<script setup lang="ts">
import { rankTotalResults } from "~/utils/resultUtils";
import { LEGACY_COUNTDOWN_MS, ROUND_COUNTDOWN_MS } from "~/runtime/roundClock";

const props = defineProps<{ remaining: () => number; landing: number | null }>();
const titleId = useId();
const { lobbySettings } = useLobbyState();
const totals = useTotalResults();
const round = computed(() => lobbySettings.value?.currentRound ?? 1);
const roundCount = computed(() => lobbySettings.value?.conf.numRounds);
const standings = computed(() => (round.value > 1 ? rankTotalResults(totals.value).slice(0, 3) : []));
const initial = props.remaining();
const duration = initial <= LEGACY_COUNTDOWN_MS ? LEGACY_COUNTDOWN_MS : ROUND_COUNTDOWN_MS;
const { seconds, light } = useCountdown(() => props.remaining());
const { $feedback, $gameRuntime } = useNuxtApp();
const offset = initial - duration;
const airborne = ref($gameRuntime.flight.ready.value && offset > -1600 && !matchMedia("(prefers-reduced-motion: reduce)").matches);
defineExpose({ airborne });
watch(
    seconds,
    (remaining) => {
        if (remaining > 0 && remaining <= 3) $feedback.play("countdown");
    },
    { immediate: true }
);
</script>

<style scoped>
.countdown-screen {
    --screen-inline: clamp(1rem, 5vw, 5rem);
    --screen-block: clamp(0.85rem, 4dvh, 3rem);
    position: fixed;
    z-index: 44;
    isolation: isolate;
    inset: var(--gb-screen-top, 0px) 0 auto;
    height: var(--gb-viewport-height);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: clamp(0.6rem, 2dvh, 1.5rem);
    overflow: hidden;
    padding: max(var(--screen-block), var(--gb-safe-top)) max(var(--screen-inline), var(--gb-safe-right)) max(var(--screen-block), var(--gb-safe-bottom))
        max(var(--screen-inline), var(--gb-safe-left));
    background: var(--gb-bg);
    color: var(--gb-text);
}
.horizon {
    position: absolute;
    z-index: -1;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 61% center;
    opacity: 0.8;
    mask-image: linear-gradient(180deg, #0009, #000 32%, #000 67%, #0005);
}
.countdown-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    min-width: 0;
    font-size: clamp(1rem, 2.1vw, 1.9rem);
    text-shadow: 0 2px 10px var(--gb-bg);
}
.room-name {
    font-size: clamp(0.78rem, 1.2vw, 1.1rem);
    font-weight: 700;
    color: var(--gb-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.countdown-stage {
    place-self: center;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-areas: "heading" "orbit";
    inline-size: min(100%, 72rem);
    block-size: min(90%, 46rem);
    min-block-size: 0;
    min-inline-size: 0;
    gap: clamp(0.3rem, 1.8dvh, 1.2rem) 4vw;
}
.round-heading {
    grid-area: heading;
    text-align: center;
    font: 850 clamp(2.4rem, min(5.4vw, 9.5dvh), 5.4rem) / 1.07 var(--gb-font-display);
    letter-spacing: -0.055em;
    text-shadow: 0 0.06em 0.22em #010611;
    white-space: nowrap;
}
.round-heading small {
    margin-inline-start: 0.12em;
    font-size: 0.58em;
    font-weight: 680;
    letter-spacing: -0.045em;
    color: var(--gb-muted);
}
.orbit-slot {
    grid-area: orbit;
    display: grid;
    place-items: center;
    min-height: 0;
    min-width: 0;
    container-type: size;
}
.standings-slot {
    grid-area: standings;
}
.has-standings .countdown-stage {
    grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
    grid-template-rows: 1fr auto auto 1fr;
    grid-template-areas: ". orbit" "heading orbit" "standings orbit" ". orbit";
}
.has-standings .round-heading {
    text-align: left;
}
@media (orientation: portrait) {
    .countdown-stage,
    .has-standings .countdown-stage {
        block-size: min(94%, 56rem);
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        grid-template-areas: "heading" "orbit" "standings";
        justify-items: center;
    }
    .countdown-screen:not(.has-standings) .countdown-stage {
        block-size: min(100%, 116vw);
    }
    .round-heading {
        font-size: clamp(2rem, 10vw, 4.5rem);
    }
    .orbit-slot {
        width: 100%;
    }
}
@media (orientation: portrait) and (max-width: 600px) {
    .countdown-screen:not(.has-standings) .countdown-stage {
        block-size: min(100%, 100vw);
    }
    .round-heading {
        font-size: clamp(1.6rem, 7.7vw, 2.15rem);
    }
    .orbit-slot {
        width: min(80vw, 38dvh);
    }
}
@media (max-height: 520px) and (orientation: landscape) {
    .countdown-screen {
        --screen-block: 0.6rem;
        --screen-inline: 4vw;
        gap: 0;
    }
    .countdown-header {
        font-size: 1rem;
    }
    .countdown-stage {
        block-size: 100%;
    }
    .round-heading {
        font-size: clamp(1.3rem, min(4.5vw, 7.6dvh), 2rem);
    }
}
.round-reveal-leave-active {
    transition: opacity 180ms ease-out;
    pointer-events: none;
}
.round-reveal-leave-to {
    opacity: 0;
}
.airborne {
    background: #030b15;
}
.airborne .orbit-flight {
    animation: launch 340ms var(--countdown-offset) ease-out both;
}
.airborne .orbit-flight::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(#010817bf, #01081759 24%, transparent 42%);
    animation: clear-sky var(--countdown-duration) var(--countdown-offset) linear both;
}
.countdown-screen.clearing {
    background: transparent;
    pointer-events: none;
}
.clearing .orbit-flight {
    animation: none;
    background: transparent;
}
.clearing .orbit-flight::after,
.clearing .countdown-header,
.clearing .countdown-stage,
.clearing .horizon,
.clearing.round-reveal-leave-active {
    display: none;
    transition: none;
}
@keyframes launch {
    from {
        opacity: 0;
    }
    to {
        opacity: 1;
    }
}
.airborne .countdown-header,
.airborne .countdown-stage {
    position: relative;
    animation: clear-sky var(--countdown-duration) var(--countdown-offset) linear both;
}
.airborne .countdown-header {
    font-size: clamp(1.05rem, 2.1vw, 1.65rem);
    text-shadow: 0 2px 12px #010817;
}
.airborne .room-name {
    color: #e6f4ff;
}
.airborne .countdown-stage {
    align-self: start;
    block-size: 64%;
    margin-top: 4dvh;
    gap: clamp(0.55rem, 2.45dvh, 2rem) 4vw;
}
.airborne .round-heading {
    font-size: clamp(1.05rem, min(4.5vw, 4dvh), 2.4rem);
    font-weight: 850;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    text-shadow: 0 1px 14px #000b;
}
.airborne .round-heading small {
    font-size: 0.73em;
    letter-spacing: 0.07em;
    color: var(--gb-accent);
    font-weight: 800;
}
.airborne .orbit-slot {
    width: 100%;
    height: 100%;
    max-height: 38dvh;
}
.airborne.has-standings .countdown-stage {
    block-size: 89%;
}
@media (orientation: portrait) {
    .airborne .countdown-stage {
        margin-top: 8dvh;
        block-size: 45%;
    }
    .airborne.has-standings .countdown-stage {
        margin-top: 1dvh;
    }
    .airborne .orbit-slot {
        max-height: 33dvh;
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .airborne .countdown-stage {
        margin-top: 0;
        block-size: 86%;
    }
    .airborne.has-standings .countdown-stage {
        block-size: 99%;
    }
}
@keyframes clear-sky {
    0% {
        opacity: 0;
    }
    6%,
    86% {
        opacity: 1;
    }
    96%,
    100% {
        opacity: 0;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .countdown-screen:not(.countdown-light) .horizon {
        animation: horizon-push var(--countdown-duration) var(--countdown-offset) linear both;
    }
    @keyframes horizon-push {
        to {
            transform: scale(1.055);
        }
        transform-origin: 58% 50%;
    }
    .round-reveal-leave-active .orbit-slot {
        transition: transform 180ms ease-in;
    }
    .round-reveal-leave-to .orbit-slot {
        transform: scale(1.12);
    }
}
@media (prefers-reduced-motion: reduce) {
    .round-reveal-leave-active {
        transition: none;
    }
}
</style>
