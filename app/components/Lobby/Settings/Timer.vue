<template>
    <div class="timer-setting">
        <LobbySettingsNumberStepper
            input-id="round-timer-seconds"
            label="Time in seconds"
            :model-value="draft"
            :min="minimum"
            :max="maximum"
            @update:model-value="setTime"
            @focusout="restoreInvalidTime"
        />
        <div class="timer-presets" role="group" aria-label="Round time presets">
            <button v-for="seconds in presets" :key="seconds" type="button" :aria-pressed="draft === seconds" @click="setTime(seconds)">{{ seconds }}s</button>
        </div>
    </div>
</template>

<script setup lang="ts">
const model = defineModel<number>({ required: true });
const draft = ref(model.value);
const minimum = 20;
const maximum = 200;
const presets = [30, 60, 90, 120];
const validDraft = computed(() => Number.isInteger(draft.value) && draft.value >= minimum && draft.value <= maximum);

watch(model, (value) => {
    draft.value = value;
});
function setTime(value: number) {
    draft.value = value;
    if (validDraft.value) model.value = value;
}
function restoreInvalidTime() {
    if (!validDraft.value) draft.value = model.value;
}
</script>

<style scoped>
.timer-setting {
    container: timer-editor / inline-size;
    display: grid;
    gap: 0.35rem;
    min-width: 0;
    padding: var(--setting-padding) 0;
}
.timer-setting > .number-setting {
    padding: 0;
}
.timer-presets {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.3rem;
    max-width: 18rem;
}
.timer-presets button {
    min-width: 36px;
    min-height: 44px;
    padding-inline: 0.3rem;
    border: 1px solid var(--gb-line);
    border-radius: 999px;
    background: var(--gb-bg);
    color: var(--gb-text);
    font-size: 0.85rem;
    font-weight: 740;
    font-variant-numeric: tabular-nums;
}
.timer-presets button:enabled:hover {
    background: var(--gb-line);
}
.timer-presets button[aria-pressed="true"],
.timer-presets button[aria-pressed="true"]:enabled:hover {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
}
.timer-presets button:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: 2px;
}
@media screen(settings-column) {
    .timer-presets {
        max-width: none;
    }
}
@container chapter (min-width: 480px) {
    .timer-setting {
        grid-template-columns: 1fr 0.8fr;
        align-items: center;
        gap: 0.75rem;
    }
}
[data-edit-layout] .timer-setting {
    grid-template-columns: minmax(0, 1fr);
}
[data-edit-layout] .timer-presets {
    display: none;
}
@container timer-editor (max-width: 200px) {
    .timer-presets {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
