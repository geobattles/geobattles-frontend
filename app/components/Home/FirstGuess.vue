<script setup lang="ts">
import { createPracticeDeck, posterStop } from "~/runtime/orbit/practice";
import type { Stop } from "~/runtime/orbit/projection";

defineProps<{ dock: HTMLElement | null }>();
const current = shallowRef<Stop>();
const stop = computed(() => current.value ?? posterStop);
let draw: ReturnType<typeof createPracticeDeck>;
onMounted(() => {
    draw = createPracticeDeck();
    current.value = draw();
});
const letters = ["A", "B", "C"] as const;
const guess = shallowRef<number | null>(null);
const answer = computed(() => stop.value.pins[stop.value.answer]);
const choice = computed(() => (guess.value === null ? null : stop.value.pins[guess.value]));
const correct = computed(() => guess.value === stop.value.answer);
function inSentence(country: string) {
    return country === "Netherlands" || country === "Philippines" ? `the ${country}` : country;
}
const title = computed(() => {
    if (!current.value) return "Can you find…?";
    const target = inSentence(answer.value.country);
    if (!choice.value) return `Can you find ${target}?`;
    return correct.value ? `You found ${target}!` : `Pin ${letters[stop.value.answer]} is ${target}.`;
});
const ready = shallowRef(false);
const flying = shallowRef(false);
const hovering = shallowRef(false);
const focused = shallowRef(false);
const scene = useTemplateRef("scene");
const prompt = useTemplateRef("prompt");
const heading = useTemplateRef("heading");
const next = useTemplateRef("next");
const { $feedback } = useNuxtApp();

async function selectPin(index: number) {
    if (flying.value || guess.value !== null) return;
    guess.value = index;
    $feedback.play(correct.value ? "reveal" : "pin");
    await nextTick();
    next.value?.focus({ preventScroll: true });
}

let focusOnArrival = false;
async function landed() {
    flying.value = false;
    await nextTick();
    if (focusOnArrival && document.activeElement === heading.value) scene.value?.focusFirstPin();
}
function nextStop(event: MouseEvent) {
    focusOnArrival = !event.detail;
    heading.value?.focus({ preventScroll: true });
    hovering.value = false;
    focused.value = false;
    guess.value = null;
    flying.value = ready.value;
    current.value = draw();
    if (!ready.value) void landed();
}

function fallback() {
    guess.value = null;
    draw = createPracticeDeck(true);
    current.value = draw();
    ready.value = false;
    if (flying.value) void landed();
}
</script>

<template>
    <div ref="prompt" class="prompt">
        <h1 ref="heading" id="welcome-title" aria-live="polite" aria-atomic="true" tabindex="-1">{{ title }}</h1>
        <p v-if="!choice">Tap a pin to practice.</p>
        <p v-else class="feedback">
            <span>{{ correct ? answer.city + ", " + answer.country : "You picked " + inSentence(choice.country) }}</span>
            <button ref="next" type="button" class="next" @click="nextStop">Next country<UiIcon name="arrow" /></button>
        </p>
    </div>
    <HomeOrbitScene
        ref="scene"
        :stop="current"
        :dock="dock"
        :prompt="prompt"
        :locked="hovering || focused || guess !== null"
        :flying="flying"
        @ready="ready = true"
        @landed="landed"
        @fallback="fallback"
    >
        <template #default="{ index }">
            <button
                type="button"
                class="pin"
                :data-pin="letters[index]"
                :class="{ correct: choice && index === stop.answer, missed: guess === index && !correct }"
                :aria-label="`Pin ${letters[index]}. ${choice ? stop.pins[index]!.country : stop.pins[index]!.hint}`"
                :disabled="!!choice || flying"
                @pointerenter="hovering = true"
                @pointerleave="hovering = false"
                @focus="focused = true"
                @blur="focused = false"
                @click="selectPin(index)"
            >
                <span class="ring" aria-hidden="true" />
                <span class="marker" aria-hidden="true">
                    <svg viewBox="0 0 64 80" fill="currentColor">
                        <path d="M32 77C25 70 3 49 3 32a29 29 0 1 1 58 0C61 49 39 70 32 77Z" stroke="#041729" stroke-width="3" stroke-linejoin="round" />
                        <circle cx="32" cy="32" r="20.5" fill="#061827" stroke="#04111c" stroke-width="2" />
                        <path d="M13 25a20 20 0 0 1 38 0" fill="none" stroke="#fff" stroke-opacity=".27" stroke-width="1.5" />
                    </svg>
                    <b>{{ letters[index] }}</b>
                </span>
                <span v-if="choice" class="country" aria-hidden="true">{{ stop.pins[index]!.country }}</span>
            </button>
        </template>
    </HomeOrbitScene>
</template>

<style scoped>
.prompt {
    position: absolute;
    z-index: 2;
    inset: max(14%, calc(max(var(--home-top), var(--gb-safe-top)) + 3.75rem)) 2% auto;
    pointer-events: none;
    text-shadow: 0 1px 12px #020b19;
}
h1 {
    font: 835 min(6vw, 9.6vh, 8rem) / 1 var(--gb-font-display);
    text-wrap: balance;
    letter-spacing: -0.061em;
    outline: none;
}
.prompt p {
    margin-top: clamp(0.75rem, 1.8vh, 1.375rem);
    font-size: clamp(1rem, 1.34vw, 1.45rem);
    font-weight: 570;
    line-height: 1.35;
    letter-spacing: -0.01em;
    text-shadow:
        0 1px 5px #010610,
        0 1px 12px #010610;
}
.prompt:has(+ .orbit.live):not(:has(+ .orbit .anchor:not([hidden]))) p:not(.feedback) {
    visibility: hidden;
}
.feedback,
.next {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.8em;
}
.next {
    gap: 0.35em;
    pointer-events: auto;
    padding: 0 0.25em;
    min-height: 44px;
    margin-block: calc((1lh - 44px) / 2);
    background: transparent;
    border: 0;
    border-radius: 0.5rem;
    color: var(--gb-accent);
    font-weight: 800;
    text-shadow: inherit;
}
.next::before {
    content: "";
    width: 1px;
    height: 1em;
    background: var(--gb-line);
    margin-inline: -0.57em 0.55em;
}
.next:hover {
    color: var(--gb-accent-hover);
}
.next:focus-visible {
    outline: none;
    text-decoration: underline;
    text-underline-offset: 0.22em;
}
.next .ui-icon {
    width: 1.05em;
    height: 1.05em;
}
.pin {
    --size: clamp(48px, min(4.5vw, 8vh), 78px);
    --tone: #f0fbff;
    --delay: 0.18s;
    position: absolute;
    transform: translate(-50%, -96%);
    width: var(--size);
    aspect-ratio: 64 / 80;
    color: var(--tone);
    pointer-events: auto;
    background: transparent;
    border: 0;
    border-radius: 45%;
    padding: 0;
}
.pin[data-pin="B"] {
    --delay: 0.32s;
}
.pin[data-pin="C"] {
    --delay: 0.46s;
}
.marker,
.marker svg {
    display: block;
    width: 100%;
}
.marker {
    position: relative;
    pointer-events: none;
    transform-origin: 50% 96%;
    filter: drop-shadow(0 3px 4px #0107179c) drop-shadow(0 8px 12px #01071780);
}
.marker b {
    position: absolute;
    left: 50%;
    top: 40%;
    transform: translate(-50%, -50%);
    color: currentColor;
    font-weight: 825;
    font-size: calc(var(--size) * 0.389);
}
.ring {
    position: absolute;
    left: 50%;
    bottom: 4%;
    width: 102%;
    aspect-ratio: 2.4;
    transform: translate(-50%, 50%);
    background: #04142162;
    border: 1.5px solid currentColor;
    border-radius: 50%;
    box-shadow:
        0 0 0 4px #020d2038,
        inset 0 0 12px #b6ecff58;
}
.ring::before,
.ring::after {
    content: "";
    position: absolute;
    border-radius: inherit;
}
.ring::before {
    inset: 30%;
    background: currentColor;
    box-shadow: 0 0 10px 4px currentColor;
}
.ring::after {
    inset: -1px;
    border: 1px solid;
    opacity: 0;
}
.pin:disabled {
    cursor: default;
}
.pin:enabled:is(:hover, :focus-visible),
.pin.correct {
    --tone: var(--gb-accent);
}
.pin.missed {
    --tone: #ff9083;
}
.pin.correct .ring {
    box-shadow:
        0 0 1.75rem #bcfb6480,
        0 0 0 0.55rem #bcfb6438;
}
.country {
    position: absolute;
    top: 119%;
    left: 50%;
    transform: translateX(-50%);
    width: max-content;
    padding: 0.3em 0.65em;
    font-size: clamp(0.72rem, 1.03vw, 1.1rem);
    font-weight: 780;
    letter-spacing: -0.025em;
    background: #041221eb;
    border-radius: 0.6em;
    box-shadow: 0 3px 14px #0005;
}
@media (max-aspect-ratio: 6/5) {
    .pin {
        --size: clamp(44px, 11.8vw, 60px);
    }
    h1 {
        font-size: clamp(1.5rem, 7.5vw, 3rem);
        letter-spacing: -0.044em;
    }
}
@media (max-width: 700px) {
    .prompt {
        top: max(15%, calc(max(var(--home-top), var(--gb-safe-top)) + 3.6rem));
    }
    .prompt p {
        font-size: clamp(0.8125rem, 3.6vw, 1rem);
        margin-top: 0.6rem;
        letter-spacing: -0.02em;
    }
}
@media (orientation: landscape) and (max-height: 560px) {
    h1 {
        font-size: clamp(1.5rem, 7vh, 2rem);
        letter-spacing: -0.04em;
    }
    .prompt {
        top: max(14%, calc(max(var(--home-top), var(--gb-safe-top)) + 3rem));
    }
    .prompt p {
        margin-top: 0.2rem;
        font-size: 0.8125rem;
    }
    .pin {
        --size: 44px;
    }
    .country {
        top: 113%;
    }
}
@media (orientation: portrait) and (max-width: 420px) {
    .country {
        padding-inline: 0.4em;
    }
    .pin[data-pin="A"] .country {
        left: 32%;
    }
    .pin[data-pin="C"] .country {
        left: 68%;
    }
}
/* Keep the outside labels clear of the dock, including the still opening view. */
@media (orientation: landscape) and (max-height: 400px), (orientation: landscape) and (min-width: 700px) and (max-height: 720px) {
    .country {
        padding-inline: 0.4em;
    }
    .pin[data-pin="C"] .country {
        top: 40%;
        left: 110%;
        transform: none;
    }
    .pin[data-pin="A"] .country {
        top: 40%;
        right: 110%;
        left: auto;
        transform: none;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .prompt {
        animation: atlas-arrive 420ms ease-out backwards;
    }
    .pin {
        transition: color 160ms ease;
    }
    .marker {
        animation:
            land 0.66s var(--delay) backwards,
            bob 4.65s calc(var(--delay) * 8) ease-in-out infinite;
        transition:
            transform 0.22s ease,
            scale 0.2s ease;
    }
    .pin:is(:enabled, .correct) .ring::after {
        animation: ripple 4.65s calc(var(--delay) * 8 + 0.73s) ease-out infinite;
    }
    .pin:enabled:is(:hover, :focus-visible) .marker {
        animation-play-state: running, paused;
        transform: translateY(-12%);
        scale: 1.09;
    }
    .pin:disabled .marker {
        animation: none;
    }
    .pin.correct .marker {
        animation: win 0.6s ease-out;
    }
    .country {
        animation: reveal 0.32s ease-out;
    }
    @keyframes land {
        0% {
            opacity: 0;
            transform: translateY(-85%) scale(0.8);
        }
        58% {
            opacity: 1;
            transform: translateY(0) scale(1.08, 0.9);
        }
        79% {
            transform: translateY(-9%) scale(0.98, 1.04);
        }
        100% {
            transform: translateY(0) scale(1);
        }
    }
    @keyframes bob {
        0%,
        16%,
        100% {
            translate: 0;
        }
        7% {
            translate: 0 -13%;
        }
        14% {
            translate: 0;
        }
    }
    @keyframes ripple {
        0% {
            opacity: 0.9;
            scale: 0.8;
        }
        26%,
        100% {
            opacity: 0;
            scale: 1.85;
        }
    }
    @keyframes win {
        0% {
            transform: scale(1);
        }
        42% {
            transform: translateY(-18%) scale(1.17);
        }
        76% {
            transform: scale(1.05, 0.95);
        }
    }
    @keyframes reveal {
        from {
            opacity: 0;
            translate: 0 -0.5rem;
        }
    }
}
</style>
