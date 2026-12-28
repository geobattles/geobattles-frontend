<template>
    <div class="view-switch" role="group" :aria-label="label">
        <button
            v-for="option in options"
            :key="option.value"
            type="button"
            :aria-label="option.suffix ? `${option.label} ${option.suffix}` : undefined"
            :aria-pressed="modelValue === option.value"
            :aria-controls="controls"
            :disabled="option.disabled"
            @click="emit('update:modelValue', option.value)"
        >
            {{ option.label }}<span v-if="option.suffix" class="view-suffix">&nbsp;{{ option.suffix }}</span>
        </button>
    </div>
</template>
<script setup lang="ts" generic="View extends string">
// Two or three views of the same panel. Owners size it with the custom properties
// below and may hide the optional suffix with --view-suffix: none.
defineProps<{ modelValue: View; label: string; options: readonly { value: View; label: string; suffix?: string; disabled?: boolean }[]; controls?: string }>();
// Pressing the current view is also reported, so an owner can pin a view it chose itself.
const emit = defineEmits<{ "update:modelValue": [view: View] }>();
</script>
<style scoped>
.view-switch {
    display: flex;
    flex: none;
    gap: 0.15rem;
    padding: var(--view-switch-inset, 0.15rem);
    border: 1px solid var(--view-switch-line, var(--gb-menu-border));
    border-radius: 999px;
    background: var(--gb-bg);
}
button {
    position: relative;
    min-height: var(--view-switch-height, 44px);
    padding: 0.2rem var(--view-switch-padding, 0.75rem);
    border-radius: 999px;
    color: var(--view-switch-color, var(--gb-muted));
    font-size: var(--view-switch-font, 0.85rem);
    font-weight: 750;
    white-space: nowrap;
}
/* A slim bar keeps its full touch area. */
button::before {
    content: "";
    position: absolute;
    inset: min(0px, (var(--view-switch-height, 44px) - 44px) / 2) 0;
}
button[aria-pressed="false"]:enabled:hover {
    color: var(--gb-text);
}
button[aria-pressed="true"] {
    background: var(--view-switch-fill, var(--gb-raised));
    color: var(--view-switch-ink, var(--gb-accent));
    box-shadow: var(--view-switch-ring, inset 0 0 0 1px #bcfb6466);
}
button:focus-visible {
    outline-offset: -2px;
}
button:disabled {
    opacity: 0.52;
}
.view-suffix {
    display: var(--view-suffix, inline);
}
</style>
