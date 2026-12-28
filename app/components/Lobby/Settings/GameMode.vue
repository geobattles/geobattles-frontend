<template>
    <fieldset>
        <legend class="field-label">Game mode</legend>
        <label class="check-row"><input type="radio" :value="1" v-model="model" />Battle Royale</label
        ><label class="check-row"><input type="radio" :value="2" disabled />Country Battle — not available yet</label>
    </fieldset>
</template>
<script setup lang="ts">
const model = defineModel<number>({ required: true });
</script>

<style scoped>
fieldset {
    display: grid;
    gap: 0.32rem;
    min-width: 0;
    margin: 0;
    border: 0;
    padding: 0;
}
legend {
    margin-bottom: 0.25rem;
    color: var(--gb-muted);
    font-size: 0.8rem;
    font-weight: 720;
}
.check-row {
    min-height: var(--setting-height);
    padding: 0.38rem 0.65rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: var(--setting-radius);
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    font-size: var(--setting-label);
    font-weight: 700;
}
.check-row:has(:checked) {
    border-color: var(--settings-highlight);
    background: var(--gb-raised);
}
.check-row:has(:disabled) {
    cursor: not-allowed;
    color: var(--gb-muted);
    background: transparent;
}
@container chapter (min-width: 480px) {
    fieldset {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0 0.5rem;
    }
    legend {
        grid-column: 1 / -1;
    }
}
</style>
