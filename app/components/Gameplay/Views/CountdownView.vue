<template>
    <section ref="screen" class="countdown-screen" :class="{ 'has-standings': standings.length, 'countdown-light': light }" :aria-labelledby="titleId">
        <img class="horizon" src="/images/orbit-night.webp" width="1586" height="992" alt="" fetchpriority="high" />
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
                <GameplayCountdownOrbit :seconds="seconds" :light="light" />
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

const props = defineProps<{ remaining: () => number }>();
const titleId = useId();
const screen = useTemplateRef<HTMLElement>("screen");
const { lobbySettings } = useLobbyState();
const totals = useTotalResults();
const round = computed(() => lobbySettings.value?.currentRound ?? 1);
const roundCount = computed(() => lobbySettings.value?.conf.numRounds);
const standings = computed(() => (round.value > 1 ? rankTotalResults(totals.value).slice(0, 3) : []));
const { seconds, light } = useCountdown(() => props.remaining(), screen);
const { $feedback } = useNuxtApp();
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
    --countdown-beat: 0;
    --countdown-progress: 0;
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
@media (prefers-reduced-motion: no-preference) {
    .countdown-screen:not(.countdown-light) .horizon {
        transform: scale(calc(1 + 0.055 * var(--countdown-progress)));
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
