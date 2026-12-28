<template>
    <div class="region-selection" role="status" aria-live="polite" aria-atomic="true">
        <UiIcon v-if="undecided" name="map" />
        <img v-else-if="world" src="/images/emerald-world.webp" alt="" width="160" height="160" />
        <img v-else-if="scene" :key="scene" class="selection-scene" :src="scene" alt="" width="320" height="180" />
        <LobbySettingsRegionFlags v-else :codes="codes" />
        <span class="selection-label"
            ><span v-if="!undecided">Current selection</span><strong>{{ title }}</strong></span
        >
        <span v-if="count !== undefined" class="country-total">{{ count }} {{ count === 1 ? "country" : "countries" }}</span>
    </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; codes: string[]; world: boolean; scene?: string; undecided: boolean; count?: number }>();
</script>

<style scoped>
.region-selection {
    display: flex;
    align-items: center;
    flex: none;
    flex-wrap: wrap;
    gap: 0.2rem 0.75rem;
    min-height: 50px;
    padding: 0.35rem 0.6rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 10px;
    background: var(--gb-surface);
}
.has-country-picker .region-selection {
    min-height: 38px;
    padding-block: 0.3rem;
}
.region-selection > svg {
    color: #c9f797;
}
.region-selection > img {
    flex: none;
    height: 2.75rem;
    width: auto;
}
.selection-scene {
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: 0.4rem;
}
.selection-label {
    display: grid;
    min-width: 0;
    flex: 1 1 6rem;
    gap: 0.1rem;
    color: var(--gb-muted);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
}
.selection-label strong {
    color: var(--gb-accent);
    font-size: 0.9rem;
    overflow-wrap: anywhere;
}
.country-total {
    padding: 0.2rem 0.45rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-bg);
    color: var(--gb-text);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
}
/* Phones: the highlighted card and the footer show the selection. */
@media screen(settings-column), screen(phone-landscape) {
    .region-selection,
    .has-country-picker .region-selection {
        position: absolute;
        width: 1px;
        height: 1px;
        min-height: 0;
        overflow: hidden;
        clip-path: inset(50%);
        padding: 0;
        border: 0;
    }
}
[data-edit-layout="map"] .region-selection {
    display: none;
}
</style>
