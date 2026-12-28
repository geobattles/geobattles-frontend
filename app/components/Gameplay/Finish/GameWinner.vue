<template>
    <dialog
        ref="dialog"
        class="champion-reveal"
        :style="{ '--reveal-duration': duration + 'ms' }"
        :aria-label="ascent !== null ? 'Final round results' : undefined"
        :aria-labelledby="ascent === null ? `${id}-title` : undefined"
        :aria-describedby="ascent === null ? `${id}-names ${id}-score` : undefined"
        @cancel.prevent="dismiss"
        @close="dismiss"
    >
        <div class="reveal-scene" aria-hidden="true">
            <img class="reveal-sky" src="/images/orbit-night.webp" alt="" fetchpriority="high" />
            <div class="reveal-shade"></div>
        </div>
        <GameplayCountdownOrbitFlight v-if="ascent !== null" :ascent="ascent" @cancel="showTrophy" />
        <div class="reveal-frame">
            <header class="reveal-header">
                <UiWordmark class="reveal-brand" />
                <button type="button" class="reveal-skip" autofocus aria-label="Skip celebration and view standings" @click="dismiss">Skip <UiIcon name="arrow" /></button>
            </header>
            <div v-if="ascent === null" class="reveal-stage" style="--reveal-duration: 5000ms">
                <div class="reveal-visual" aria-hidden="true">
                    <svg class="reveal-orbits" viewBox="0 0 400 400" fill="none" focusable="false">
                        <circle cx="200" cy="200" r="167" stroke="#ffe198" stroke-opacity=".44" stroke-dasharray="2 6" />
                        <g transform="rotate(-24 200 200)">
                            <ellipse cx="200" cy="200" rx="204" ry="76" stroke="currentColor" stroke-opacity=".72" stroke-dasharray="6 6" />
                            <g fill="currentColor">
                                <circle cx="26" cy="240" r="5" />
                                <circle cx="374" cy="160" r="5" />
                            </g>
                            <g stroke="currentColor" stroke-opacity=".62">
                                <circle cx="26" cy="240" r="11" />
                                <circle cx="374" cy="160" r="11" />
                            </g>
                        </g>
                    </svg>
                    <div class="reveal-cup"><GameplayFinishChampionTrophy /></div>
                    <div class="reveal-embers">
                        <i v-for="index in 18" :key="index" :style="emberStyle(index)"></i>
                    </div>
                </div>
                <div class="reveal-identity" :class="{ 'has-many-leaders': leaders.length > 2 }" :style="{ '--name-length': nameLength }">
                    <h2 :id="`${id}-title`">
                        <UiIcon :name="solo ? 'compass' : 'trophy'" />{{ solo ? "Expedition Complete" : leaders.length === 1 ? "GeoBattles Champion" : "GeoBattles Champions" }}
                    </h2>
                    <ul :id="`${id}-names`" class="reveal-leaders" role="list" :tabindex="leaders.length > 2 ? 0 : undefined">
                        <li v-for="leader in leaders" :key="leader.id">{{ leader.name }}</li>
                    </ul>
                    <p :id="`${id}-score`" class="reveal-score">
                        <strong><UiAnimateScore :score="points" :current="currentPoints" grouped /></strong> {{ leaders.length > 1 ? "points each" : "points" }}
                    </p>
                </div>
            </div>
            <div class="reveal-progress" aria-hidden="true"><span></span></div>
        </div>
    </dialog>
</template>

<script setup lang="ts">
import type { ChampionIdentity } from "~/composables/useWinnerCeremony";
import { ASCENT_MS } from "~/runtime/orbit/flightCamera";

const props = defineProps<ChampionIdentity>();
const emit = defineEmits<{ dismiss: [] }>();
const id = useId();
const dialog = useTemplateRef("dialog");
const { $gameRuntime, $feedback, $display } = useNuxtApp();
const { lobbySettings, revealedAnswers } = useLobbyState();
const match = lobbySettings.value;
const fly = match && !match.endedEarly && revealedAnswers.value[match.currentRound] && $gameRuntime.flight.ready.value && !document.hidden && !$display.motionQuery.matches;
const duration = fly ? ASCENT_MS + 2750 : 5000;
const ascent = ref<number | null>(fly ? performance.now() : null);
const tally = useScoreAnimation();
const currentPoints = () => Math.round(props.points * tally.progress.value);
const nameLength = computed(() => Math.max(1, ...props.leaders.map(({ name }) => Array.from(name).length)));
const emberStyle = (index: number) => ({
    "--bearing": `${index * 137.5}deg`,
    "--travel": `${82 + ((index * 29) % 66)}%`,
    "--spark-size": `${2 + (index % 3)}px`,
});

let deadline = 0;
let timeout: ReturnType<typeof setTimeout> | undefined;
let arrival: ReturnType<typeof setTimeout> | undefined;
let closed = false;
let trophyShown = false;
function showTrophy() {
    clearTimeout(arrival);
    if (closed || trophyShown) return;
    trophyShown = true;
    ascent.value = null;
    $feedback.play("victory");
    tally.start(610, 950);
}
const dismiss = () => {
    if (closed) return;
    closed = true;
    emit("dismiss");
};
const resume = () => {
    if (!document.hidden && Date.now() >= deadline) dismiss();
};
onMounted(() => {
    dialog.value?.showModal();
    if (ascent.value !== null) arrival = setTimeout(showTrophy, ASCENT_MS);
    else showTrophy();
    deadline = Date.now() + duration;
    timeout = setTimeout(dismiss, duration);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
});
onBeforeUnmount(() => {
    closed = true;
    clearTimeout(timeout);
    clearTimeout(arrival);
    document.removeEventListener("visibilitychange", resume);
    window.removeEventListener("pageshow", resume);
    dialog.value?.close();
});
</script>

<style scoped>
.champion-reveal {
    --champion-light: #ffe198;
    --reveal-inset: clamp(0.9rem, 4.5vw, 4.2rem);
    position: fixed;
    isolation: isolate;
    inset: var(--gb-screen-top, 0px) 0 auto;
    width: 100%;
    height: var(--gb-viewport-height);
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: 0;
    background: var(--gb-bg);
    color: var(--gb-text);
}
.champion-reveal::backdrop {
    background: var(--gb-bg);
}
.reveal-scene,
.reveal-sky,
.reveal-shade {
    position: absolute;
    inset: 0;
    pointer-events: none;
}
.reveal-scene {
    z-index: -1;
    overflow: hidden;
}
.reveal-sky {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 64% center;
}
.reveal-shade {
    background: linear-gradient(90deg, #010610c9, #0106109c 33%, transparent 75%), linear-gradient(to top, #030b15ba, transparent 70%);
}
.reveal-frame {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    gap: clamp(0.4rem, 1.8dvh, 1.2rem);
    width: min(100%, 98rem);
    height: 100%;
    margin-inline: auto;
    padding: max(0.65rem, var(--gb-safe-top)) max(var(--reveal-inset), var(--gb-safe-right)) max(clamp(0.62rem, 2.9dvh, 1.8rem), var(--gb-safe-bottom))
        max(var(--reveal-inset), var(--gb-safe-left));
}
.reveal-header {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
}
.reveal-header .reveal-brand {
    font-size: clamp(1.05rem, 2.15vw, 1.65rem);
}
.reveal-skip {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 44px;
    padding-inline: 1.1rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    font-size: 0.87rem;
    font-weight: 720;
}
.reveal-skip:hover {
    border-color: var(--gb-text);
    background: var(--gb-raised);
}
.reveal-stage {
    grid-row: 2;
    display: grid;
    grid-template-columns: minmax(0, 1.07fr) minmax(0, 0.93fr);
    grid-template-areas: "identity trophy";
    align-items: center;
    gap: clamp(0.65rem, 2.8vw, 3rem);
    min-height: 0;
}
.reveal-visual {
    position: relative;
    grid-area: trophy;
    justify-self: center;
    width: min(100%, 76dvh, 42rem);
    aspect-ratio: 1;
    background: radial-gradient(circle, #ffca625c 3%, #ffca621c 46%, transparent 69%);
}
.reveal-orbits,
.reveal-cup,
.reveal-embers {
    position: absolute;
    inset: 0;
    pointer-events: none;
}
.reveal-orbits {
    width: 100%;
    height: 100%;
    color: var(--gb-accent);
}
.reveal-cup {
    inset: 9% 12% 15%;
    transform-origin: 50% 88%;
}
.reveal-cup svg {
    display: block;
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 1.4rem 1rem #01061078);
}
.reveal-embers i {
    position: absolute;
    inset: 14%;
    opacity: 0;
}
.reveal-embers i::before {
    position: absolute;
    top: 50%;
    left: var(--travel);
    width: var(--spark-size);
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--champion-light);
    box-shadow: 0 0 0.55rem #ffdd7dbb;
    content: "";
}
.reveal-identity {
    grid-area: identity;
    container-type: inline-size;
    width: 100%;
    text-shadow: 0 2px 18px #010610ad;
}
.reveal-identity h2 {
    display: flex;
    align-items: center;
    gap: 0.45em;
    color: var(--champion-light);
    font-size: clamp(0.92rem, 4.8cqi, 1.94rem);
    font-weight: 785;
    letter-spacing: -0.035em;
}
.reveal-leaders {
    display: grid;
    gap: 0.18em;
    max-height: min(42dvh, 24rem);
    margin-block: 0.15em 0.2em;
    padding: 0 0.06em 0.09em 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    font: 900 clamp(1.5rem, min(18cqi, 128cqi / var(--name-length)), 7.5rem) / 1.05 var(--gb-font-display);
    letter-spacing: -0.065em;
    overflow-wrap: anywhere;
    list-style: none;
}
.has-many-leaders .reveal-leaders {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.22em 0.64em;
    font-size: clamp(1.15rem, 5.85cqi, 2.7rem);
}
.reveal-score {
    display: flex;
    align-items: baseline;
    gap: 0.42em;
    color: var(--gb-text);
    font-weight: 620;
    font-size: clamp(0.9rem, 3.9cqi, 1.45rem);
    line-height: 1.08;
}
.reveal-score strong {
    color: var(--gb-accent);
    font-weight: 830;
    font-size: 1.8em;
    letter-spacing: -0.045em;
    font-variant-numeric: tabular-nums;
}
.reveal-progress {
    grid-row: 3;
    width: min(18rem, 66%);
    height: 3px;
    margin-inline: auto;
    overflow: hidden;
    border-radius: 999px;
    background: var(--gb-menu-border);
}
.reveal-progress span {
    display: block;
    height: 100%;
    transform-origin: left;
    background: var(--gb-accent);
}
@media (orientation: portrait) {
    .reveal-stage {
        grid-template: "trophy" minmax(0, 1fr) "identity" auto / minmax(0, 1fr);
        justify-items: center;
        align-self: center;
        gap: 0.45rem;
    }
    .reveal-visual {
        width: min(92vw, 43dvh, 36rem);
    }
    .reveal-identity {
        text-align: center;
    }
    .reveal-identity h2,
    .reveal-score {
        justify-content: center;
    }
    .reveal-leaders {
        max-height: min(24dvh, 13rem);
    }
    .reveal-shade {
        background: linear-gradient(to top, #030b15f2, #030b15b5 35%, transparent 66%);
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .reveal-visual {
        width: min(100%, 68dvh);
    }
    .reveal-leaders {
        max-height: 36dvh;
    }
    .has-many-leaders .reveal-leaders {
        font-size: clamp(0.79rem, min(4.5cqi, 64cqi / var(--name-length)), 1.5rem);
        max-height: 44dvh;
        letter-spacing: -0.035em;
    }
}
@media (max-width: 600px), (max-height: 520px) {
    .reveal-identity h2 {
        font-size: clamp(0.9rem, 4.4cqi, 1.05rem);
    }
    .reveal-leaders {
        font-size: clamp(1.25rem, min(13cqi, 128cqi / var(--name-length)), 3rem);
    }
    .reveal-score strong {
        font-size: 1.5em;
    }
}
@media (orientation: portrait) and (max-width: 600px) {
    .has-many-leaders .reveal-leaders {
        gap: 0.2em 0.5em;
        font-size: clamp(0.8rem, 66cqi / var(--name-length), 1.45rem);
        letter-spacing: -0.035em;
    }
}

/* The cup lifts, the orbit traces around it, then the score lands. */
@media (prefers-reduced-motion: no-preference) {
    .champion-reveal[open],
    .champion-reveal[open]::backdrop {
        animation: reveal-handoff var(--reveal-duration) linear both;
    }
    .reveal-orbits {
        animation: reveal-orbit var(--reveal-duration) ease-out both;
    }
    .reveal-cup {
        animation: reveal-cup-in var(--reveal-duration) cubic-bezier(0.2, 0.8, 0.3, 1) both;
    }
    .reveal-identity h2,
    .reveal-leaders,
    .reveal-score {
        animation: reveal-name-in var(--reveal-duration) ease-out backwards;
    }
    .reveal-leaders {
        animation-delay: 150ms;
    }
    .reveal-score {
        animation-delay: 300ms;
    }
    .reveal-embers i {
        animation: reveal-sparks var(--reveal-duration) ease-out both;
    }
    .reveal-progress span {
        animation: reveal-time var(--reveal-duration) linear both;
    }
}
@media (prefers-reduced-motion: reduce) {
    .reveal-progress,
    .reveal-embers {
        visibility: hidden;
    }
}
@keyframes reveal-handoff {
    0%,
    91% {
        opacity: 1;
    }
    100% {
        opacity: 0;
    }
}
@keyframes reveal-orbit {
    0%,
    8% {
        opacity: 0;
        transform: scale(0.72) rotate(-23deg);
    }
    26% {
        opacity: 1;
    }
    100% {
        opacity: 0.72;
        transform: scale(1.07) rotate(6deg);
    }
}
@keyframes reveal-cup-in {
    0% {
        opacity: 0;
        transform: translateY(28%) scale(0.58) rotateY(-27deg);
    }
    19% {
        opacity: 1;
        transform: translateY(-2%) scale(1.045) rotateY(0);
    }
    32%,
    84% {
        transform: none;
    }
    100% {
        transform: translateY(3%) scale(0.94);
    }
}
@keyframes reveal-name-in {
    0%,
    16% {
        opacity: 0;
        transform: translateY(0.35em);
    }
    26%,
    100% {
        opacity: 1;
        transform: none;
    }
}
@keyframes reveal-sparks {
    0%,
    13% {
        opacity: 0;
        transform: rotate(var(--bearing)) scale(0.42);
    }
    25% {
        opacity: 1;
    }
    62%,
    100% {
        opacity: 0;
        transform: rotate(calc(var(--bearing) + 24deg)) scale(1.32);
    }
}
@keyframes reveal-time {
    from {
        scale: 0 1;
    }
    to {
        scale: 1 1;
    }
}
</style>
