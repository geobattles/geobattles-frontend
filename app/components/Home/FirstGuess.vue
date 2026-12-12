<script setup lang="ts">
const choices = [
    { id: "A", description: "West, near the Pyrenees" },
    { id: "B", description: "Middle, on the boot-shaped peninsula" },
    { id: "C", description: "East, on the Balkan Peninsula" },
] as const;
type Choice = (typeof choices)[number]["id"];
const guess = ref<Choice | null>(null);
const title = computed(() => {
    if (!guess.value) return "Can you find Italy?";
    return guess.value === "B" ? "You found Italy!" : "Italy is pin B.";
});
const retry = useTemplateRef("retry");
const pins = useTemplateRef("pins");

async function selectPin(id: Choice) {
    guess.value = id;
    await nextTick();
    retry.value?.focus({ preventScroll: true });
}

async function reset() {
    guess.value = null;
    await nextTick();
    pins.value?.querySelector("button")?.focus({ preventScroll: true });
}
</script>

<template>
    <div class="prompt">
        <h1 id="welcome-title" aria-live="polite" aria-atomic="true">{{ title }}</h1>
        <p v-if="!guess">Tap a pin to practice.</p>
        <p v-else>Look for the boot above Sicily. <button ref="retry" type="button" class="retry" @click="reset">Try again</button></p>
    </div>
    <HomeOrbitScene>
        <div ref="pins" role="group" aria-labelledby="welcome-title">
            <button
                v-for="choice in choices"
                :key="choice.id"
                type="button"
                class="pin"
                :data-pin="choice.id"
                :class="{ correct: guess && choice.id === 'B', missed: guess === choice.id && choice.id !== 'B' }"
                :aria-label="`Pin ${choice.id}. ${choice.description}`"
                :disabled="!!guess"
                @click="selectPin(choice.id)"
            >
                <span class="ring" aria-hidden="true" />
                <span class="marker" aria-hidden="true">
                    <svg viewBox="0 0 60 78" fill="currentColor">
                        <path d="M30 74C21 64 3 47 3 31a27 27 0 1 1 54 0C57 47 39 64 30 74Z" stroke="#041729" stroke-width="3.2" stroke-linejoin="round" />
                    </svg>
                    <b>{{ choice.id }}</b>
                </span>
            </button>
        </div>
    </HomeOrbitScene>
</template>

<style scoped>
.prompt {
    position: absolute;
    z-index: 1;
    inset: max(14%, calc(max(var(--home-top), var(--gb-safe-top)) + 3.75rem)) 2% auto;
    pointer-events: none;
    text-shadow: 0 1px 12px #020b19;
}
h1 {
    font: 835 min(6vw, 9.6vh, 8rem) / 1 var(--gb-font-display);
    letter-spacing: -0.061em;
}
.prompt p {
    margin-top: clamp(0.75rem, 1.8vh, 1.375rem);
    font-size: clamp(1rem, 1.34vw, 1.45rem);
    font-weight: 570;
    letter-spacing: -0.01em;
    text-shadow:
        0 1px 5px #010610,
        0 1px 12px #010610;
}
.retry {
    pointer-events: auto;
    padding: 0 0.2em;
    min-height: 44px;
    margin-block: -0.6em;
    background: transparent;
    border: 0;
    color: var(--gb-accent);
    text-shadow: inherit;
    text-decoration: underline;
    text-underline-offset: 0.25em;
}
.retry:hover {
    color: var(--gb-accent-hover);
}
.pin {
    --size: clamp(52px, min(4.2vw, 8vh), 78px);
    position: absolute;
    z-index: 1;
    transform: translate(-50%, -95%);
    width: var(--size);
    aspect-ratio: 60 / 78;
    color: var(--gb-text);
    pointer-events: auto;
    background: transparent;
    border: 0;
    border-radius: 45%;
    padding: 0;
}
.pin[data-pin="A"] {
    left: 21%;
    top: 71%;
    --delay: 0.4s;
}
.pin[data-pin="B"] {
    left: 55.21%;
    top: 63.667%;
    --delay: 1.9s;
}
.pin[data-pin="C"] {
    left: 81%;
    top: 54%;
    --delay: 3.4s;
}
.marker,
.marker svg {
    display: block;
    width: 100%;
}
.marker {
    position: relative;
    filter: drop-shadow(0 3px 6px #0009);
}
.marker b {
    position: absolute;
    left: 50%;
    top: 39%;
    transform: translate(-50%, -50%);
    color: #061624;
    font-weight: 855;
    font-size: calc(var(--size) * 0.43);
}
.ring {
    position: absolute;
    left: 50%;
    bottom: 5%;
    width: 120%;
    aspect-ratio: 1.85;
    transform: translate(-50%, 50%);
    background: #030b1552;
    border: 1px solid currentColor;
    border-radius: 50%;
    box-shadow: 0 0 0 0.4em #020d2033;
}
.ring::before,
.ring::after {
    content: "";
    position: absolute;
    border-radius: inherit;
}
.ring::before {
    inset: 27%;
    background: currentColor;
    box-shadow: 0 0 1.1em currentColor;
    opacity: 0.73;
}
.ring::after {
    inset: 0;
    border: 1px solid;
    opacity: 0;
}
.pin:disabled {
    cursor: default;
}
.pin:enabled:is(:hover, :focus-visible),
.pin.correct {
    color: var(--gb-accent);
}
.pin:disabled:not(.correct, .missed) {
    opacity: 0.55;
}
.pin.missed {
    color: var(--gb-coral);
}
.pin.correct .ring {
    box-shadow:
        0 0 1.75rem #bcfb6480,
        0 0 0 0.55rem #bcfb6438;
}
@media (max-aspect-ratio: 6/5) {
    .pin {
        --size: clamp(44px, 11.8vw, 60px);
    }
    .pin[data-pin="A"] {
        left: 32%;
        top: 64%;
    }
    .pin[data-pin="C"] {
        left: 78%;
        top: 56%;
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
}
@media (orientation: landscape) and (max-height: 350px) {
    .pin[data-pin="C"] {
        top: 58%;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .prompt {
        animation: atlas-arrive 420ms ease-out backwards;
    }
    .pin {
        transition:
            color 160ms ease,
            opacity 240ms ease;
    }
    .pin:enabled .marker {
        animation: hop 5.4s var(--delay) ease-out infinite;
    }
    .pin:enabled .ring::after {
        animation: ripple 5.4s calc(var(--delay) + 0.48s) ease-out infinite;
    }
    .pin:enabled .marker,
    .pin:enabled .ring::after {
        animation-play-state: var(--orbit-play);
    }
    .pin:enabled:is(:hover, :focus-visible) .marker {
        animation: none;
        translate: 0 -7%;
    }
    .correct .marker {
        animation: hop 4s ease-out;
    }
    @keyframes hop {
        0%,
        9%,
        14%,
        100% {
            translate: 0;
        }
        4% {
            translate: 0 -14%;
            animation-timing-function: ease-in;
        }
        11% {
            translate: 0 -3%;
        }
    }
    @keyframes ripple {
        0% {
            opacity: 0.8;
            scale: 0.75;
        }
        19%,
        100% {
            opacity: 0;
            scale: 1.7;
        }
    }
}
</style>
