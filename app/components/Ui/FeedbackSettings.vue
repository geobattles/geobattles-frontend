<script setup lang="ts">
const { $feedback, $display } = useNuxtApp();
const { preferences, supported, dialog, play, unlock } = $feedback;
const { preferences: display, systemReduced, modestDevice } = $display;
const id = useId();
const effects = [
    { value: "auto", label: "Auto" },
    { value: "full", label: "Full" },
    { value: "reduced", label: "Reduced" },
] as const;
const interfaces = [
    { value: "auto", label: "Auto" },
    { value: "comfortable", label: "Comfortable" },
    { value: "compact", label: "Compact" },
] as const;
const effectsHint = computed(() => {
    if (systemReduced.value) return "Your device asks for reduced motion, so effects stay reduced.";
    if (display.effects === "auto" && modestDevice.value) return "Auto chose Reduced to keep this device smooth.";
    if (display.effects === "reduced") return "Less motion, blur and shadow. Easier on the battery.";
    return "Flights, animation and blur.";
});
const interfaceHint = computed(
    () =>
        ({
            auto: "Compact on very small screens.",
            comfortable: "The full leaderboard stays on the street.",
            compact: "More street. Tap your place to see all scores.",
        })[display.interface]
);
const test = () => {
    unlock();
    play("reveal");
};
const audio = computed({
    get: () => supported.audio && preferences.sound,
    set: (enabled: boolean) => {
        preferences.sound = enabled;
        if (enabled) unlock();
    },
});
const muted = computed(() => !audio.value || !preferences.volume);
const haptics = computed({
    get: () => supported.haptics && preferences.haptics,
    set: (enabled: boolean) => {
        preferences.haptics = enabled;
    },
});
</script>

<template>
    <UiDialog v-model:open="dialog" class="feedback-dialog" title="Sound and display">
        <div class="feedback-options">
            <h3>Sound</h3>
            <label class="preference">
                <span
                    >Game sounds<small>{{ supported.audio ? "Pins, reveals and victories" : "Audio unavailable in this browser" }}</small></span
                >
                <input v-model="audio" type="checkbox" role="switch" :disabled="!supported.audio" />
            </label>
            <label class="volume">
                <span>Volume</span>
                <input v-model.number="preferences.volume" type="range" min="0" max="100" step="1" :disabled="!supported.audio || !preferences.sound" @change="play('mark')" />
                <span>{{ preferences.volume }}%</span>
            </label>
            <label class="preference">
                <span>Final seconds<small>Tick during the last 10 seconds of a round</small></span>
                <input v-model="preferences.timer" type="checkbox" role="switch" :disabled="!supported.audio && !supported.haptics" />
            </label>
            <label class="preference">
                <span
                    >Haptics<small>{{ supported.haptics ? "Short vibrations on game events" : "Vibration unavailable in this browser" }}</small></span
                >
                <input v-model="haptics" type="checkbox" role="switch" :disabled="!supported.haptics" />
            </label>
            <button type="button" class="scenic-button test-sound" :disabled="muted && !(supported.haptics && preferences.haptics)" @click="test">
                <UiIcon name="play" />Test sound
            </button>
            <h3 class="display-heading">Display</h3>
            <fieldset :aria-describedby="`${id}-effects`">
                <legend>Visual effects</legend>
                <div class="segments">
                    <label v-for="choice in effects" :key="choice.value">
                        <input v-model="display.effects" type="radio" :name="`${id}-effects-choice`" :value="choice.value" /><span>{{ choice.label }}</span>
                    </label>
                </div>
                <small :id="`${id}-effects`">{{ effectsHint }}</small>
            </fieldset>
            <fieldset :aria-describedby="`${id}-interface`">
                <legend>Phone interface</legend>
                <div class="segments">
                    <label v-for="choice in interfaces" :key="choice.value">
                        <input v-model="display.interface" type="radio" :name="`${id}-interface-choice`" :value="choice.value" /><span>{{ choice.label }}</span>
                    </label>
                </div>
                <small :id="`${id}-interface`">{{ interfaceHint }}</small>
            </fieldset>
            <footer>
                <button type="button" class="scenic-button scenic-button-primary" @click="dialog = false">Done</button>
            </footer>
        </div>
    </UiDialog>
</template>

<style scoped>
.feedback-options {
    display: grid;
    gap: 0.45rem;
}
.preference,
.volume,
footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
}
.preference,
.volume {
    font-weight: 750;
    cursor: pointer;
    min-height: 44px;
    padding: 0.55rem 0;
}
h3 {
    color: var(--gb-muted);
    font-size: 0.8125rem;
    font-weight: 700;
    letter-spacing: 0;
}
.display-heading {
    margin-top: 0.6rem;
    padding-top: 1rem;
    border-top: 1px solid var(--gb-menu-border);
}
.test-sound {
    justify-self: start;
}
fieldset {
    min-width: 0;
    margin: 0;
    padding: 0.35rem 0;
    border: 0;
}
legend {
    padding: 0 0 0.45rem;
    font-weight: 750;
}
.segments {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 3px;
    border: 1px solid var(--gb-line);
    border-radius: 999px;
    background: var(--gb-bg);
}
.segments label {
    position: relative;
    display: grid;
    min-block-size: 44px;
}
.segments input {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    margin: 0;
    appearance: none;
    border-radius: 999px;
    cursor: pointer;
}
.segments input:checked {
    background: var(--gb-accent);
}
.segments input:not(:checked):hover {
    background: var(--gb-raised);
}
.segments input:focus-visible {
    outline-offset: 2px;
}
.segments span {
    position: relative;
    place-self: center;
    pointer-events: none;
    color: var(--gb-text);
    font-size: 0.8125rem;
    font-weight: 730;
}
.segments input:checked + span {
    color: var(--gb-on-accent);
}
fieldset small,
.preference small {
    display: block;
    color: var(--gb-muted);
    font-weight: 530;
    font-size: 0.81rem;
    margin-top: 0.16rem;
}
.volume {
    font-size: 0.875rem;
    gap: 0.6rem;
    font-variant-numeric: tabular-nums;
}
.volume input {
    min-width: 0;
    flex: auto;
    accent-color: var(--gb-accent);
    cursor: pointer;
    height: 36px;
}
.volume span:last-child {
    min-width: 3rem;
    text-align: right;
}
.preference input {
    flex: none;
    appearance: none;
    inline-size: 48px;
    block-size: 28px;
    padding: 3px;
    border-radius: 99px;
    background: var(--gb-raised);
    border: 1px solid var(--gb-line);
    cursor: pointer;
}
.preference input::before {
    content: "";
    display: block;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--gb-text);
}
.preference input:checked {
    background: var(--gb-accent);
    border-color: transparent;
}
.preference input:checked::before {
    transform: translateX(20px);
    background: var(--gb-on-accent);
}
.preference input:disabled,
.volume input:disabled {
    opacity: 0.5;
    cursor: default;
}
footer {
    justify-content: flex-end;
    padding-top: 0.8rem;
    border-top: 1px solid var(--gb-menu-border);
}
@media (forced-colors: active) {
    .segments input:checked {
        appearance: auto;
        inline-size: 1rem;
        inset-inline-start: 0.5rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .preference input::before {
        transition: transform 150ms ease;
    }
}
/* Phones: Test sound shares the Sound heading row. */
@media (orientation: portrait) and (max-width: 600px), (orientation: landscape) and (max-height: 540px) and (min-width: 560px) {
    .feedback-options {
        position: relative;
    }
    .feedback-options > h3:first-child {
        display: flex;
        align-items: center;
        min-height: 44px;
    }
    .test-sound {
        position: absolute;
        inset: 0 0 auto auto;
        min-height: 44px;
        padding-block: 0;
    }
}
/* Upright phones: closer rows, and Done stays under the thumb while the list scrolls. */
@media (orientation: portrait) and (max-width: 600px) {
    :global(.ui-dialog.feedback-dialog .ui-dialog-inner) {
        padding-block-end: 0;
    }
    .feedback-options {
        gap: 0.15rem;
    }
    .preference,
    .volume {
        padding-block: 0.1rem;
    }
    .preference small,
    fieldset small {
        margin-top: 0;
        font-size: 0.8125rem;
        line-height: 1.3;
    }
    .display-heading {
        margin-top: 0.2rem;
        padding-top: 0.35rem;
    }
    fieldset {
        padding-block: 0.15rem;
    }
    legend {
        padding-bottom: 0.25rem;
    }
    footer {
        position: sticky;
        z-index: 2;
        inset-block-end: 0;
        padding-block: 0.4rem max(0.6rem, var(--gb-safe-bottom));
        background: var(--gb-surface);
    }
    footer .scenic-button {
        inline-size: 100%;
    }
}
/* Sound and display side by side instead of one long scroll. */
@media (orientation: landscape) and (max-height: 540px) and (min-width: 560px) {
    :global(.ui-dialog.feedback-dialog) {
        width: min(46rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    }
    .feedback-options {
        display: block;
        columns: 2;
        column-gap: 1.75rem;
    }
    .feedback-options > * {
        break-inside: avoid;
    }
    .preference,
    .volume {
        padding-block: 0.15rem;
    }
    :global(.ui-dialog.feedback-dialog) {
        --dialog-gap: 0.5rem;
    }
    :global(.ui-dialog.feedback-dialog .ui-dialog-inner) {
        padding-block-end: 0.25rem;
    }
    :global(.ui-dialog.feedback-dialog .ui-dialog-header) {
        margin-block-end: 0;
        padding-block: 0.15rem;
    }
    .test-sound {
        inset-inline-end: calc(50% + 0.875rem);
    }
    /* Done closes the second column, so both fit without scrolling. */
    footer {
        padding-top: 0;
        border: 0;
    }
    footer .scenic-button {
        min-height: 44px;
    }
    .preference,
    .volume {
        padding-block: 0;
    }
    legend {
        padding-bottom: 0.1rem;
    }
    .segments {
        padding: 0;
        grid-template-columns: repeat(3, minmax(max-content, 1fr));
    }
    .segments span {
        padding-inline: 0.3rem;
    }
    fieldset small {
        line-height: 1.25;
    }
    .preference small,
    fieldset small {
        margin-top: 0;
        font-size: 0.75rem;
    }
    .display-heading {
        break-before: column;
        margin: 0;
        padding: 0;
        border: 0;
    }
    fieldset {
        padding-block: 0;
    }
    legend {
        padding-bottom: 0.2rem;
    }
}
</style>
