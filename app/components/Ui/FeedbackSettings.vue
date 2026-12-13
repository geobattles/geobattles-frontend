<script setup lang="ts">
const { preferences, supported, dialog, play, unlock } = useNuxtApp().$feedback;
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
    <UiDialog v-model:open="dialog" class="feedback-dialog" title="Sound and haptics">
        <div class="feedback-options">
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
            <footer>
                <button type="button" class="scenic-button" :disabled="muted && !(supported.haptics && preferences.haptics)" @click="test"><UiIcon name="play" />Test</button>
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
    padding-top: 0.8rem;
    border-top: 1px solid var(--gb-menu-border);
}
@media (prefers-reduced-motion: no-preference) {
    .preference input::before {
        transition: transform 150ms ease;
    }
}
</style>
