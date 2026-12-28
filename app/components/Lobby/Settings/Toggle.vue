<template>
    <label class="check-row toggle-setting">
        <input type="checkbox" v-model="model" />
        <span class="toggle-track" aria-hidden="true"><span></span></span>
        <span class="toggle-copy"
            ><span class="toggle-label">{{ label }}</span
            ><small v-if="description" class="field-help">{{ description }}</small></span
        >
    </label>
</template>
<script setup lang="ts">
defineProps<{ label: string; description?: string }>();
const model = defineModel<boolean>({ required: true });
</script>

<style scoped>
.toggle-setting {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
    min-height: var(--setting-height);
    padding: 0.42rem 0.65rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: var(--setting-radius);
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    font-size: var(--setting-label);
    cursor: pointer;
    transition: border-color 140ms ease;
}
.toggle-setting:has(input:checked) {
    border-color: var(--settings-highlight);
    background: var(--gb-raised);
}
.toggle-setting:has(input:focus-visible) {
    outline: 2px solid var(--gb-accent);
    outline-offset: 2px;
}
.toggle-setting:has(input:disabled) {
    background: transparent;
    color: var(--gb-muted);
    cursor: not-allowed;
}
.toggle-setting > input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
}
input:disabled ~ span {
    opacity: 0.55;
}
.toggle-track {
    order: 1;
    display: flex;
    align-items: center;
    flex: 0 0 38px;
    height: 22px;
    padding: 2px;
    border: 1px solid var(--gb-line);
    border-radius: 999px;
    background: var(--gb-bg);
    transition:
        background-color 150ms ease,
        border-color 150ms ease;
}
.toggle-track > span {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--gb-muted);
    transition:
        transform 150ms ease,
        background-color 150ms ease;
}
input:checked + .toggle-track {
    border-color: var(--gb-accent);
    background: var(--gb-accent);
}
input:checked + .toggle-track > span {
    transform: translateX(16px);
    background: var(--gb-bg);
}
.toggle-copy {
    min-width: 0;
}
.toggle-label {
    color: var(--gb-text);
    font-weight: 740;
}
.field-help {
    display: block;
    margin-top: 0.1rem;
    font-size: 0.8rem;
}
</style>
