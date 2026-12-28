<template>
    <div class="region-modes" role="group" aria-label="Region type">
        <button type="button" :aria-pressed="mode === 'all'" @click="emit('browse')">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7">
                <path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z" />
            </svg>
            <span>All</span>
        </button>
        <button
            v-for="option in options"
            :key="option.id"
            type="button"
            :aria-label="option.label"
            :aria-pressed="mode === option.id"
            :disabled="empty"
            @click="emit('choose', option.id)"
        >
            <UiIcon :name="option.icon" /><span>{{ option.label }}</span>
        </button>
    </div>
</template>

<script setup lang="ts">
import type { RegionPickerMode } from "~/types/regions";

defineProps<{ mode: RegionPickerMode | "all"; empty: boolean }>();
const emit = defineEmits<{ browse: []; choose: [mode: RegionPickerMode] }>();
const options: Array<{ id: RegionPickerMode; label: string; icon: string }> = [
    { id: "world", label: "World", icon: "globe" },
    { id: "continents", label: "Continents", icon: "map" },
    { id: "country", label: "Country", icon: "pin" },
    { id: "custom", label: "Custom", icon: "fullscreen" },
];
</script>

<style scoped>
.region-modes {
    display: grid;
    flex: none;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    width: 100%;
    gap: 0.2rem;
    padding: 0.16rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.8rem;
    background: var(--gb-bg);
}
.region-modes button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.32rem;
    min-width: 44px;
    min-height: 44px;
    padding: 0.22rem 0.3rem;
    border: 1px solid transparent;
    border-radius: 0.62rem;
    background: transparent;
    color: var(--gb-muted);
    font-size: 0.74rem;
    font-weight: 720;
    white-space: nowrap;
}
.region-modes svg {
    width: 0.88rem;
    height: 0.88rem;
    flex: none;
}
.region-modes button:enabled:hover {
    background: var(--gb-raised);
    color: var(--gb-text);
}
.region-modes button[aria-pressed="true"],
.region-modes button[aria-pressed="true"]:enabled:hover {
    border-color: var(--settings-highlight);
    background: var(--gb-raised);
    color: var(--gb-accent);
}
.region-modes button:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: 2px;
}
@container region-picker (max-width: 560px) {
    .region-modes {
        grid-template-columns: 0.65fr 0.9fr 1.35fr 1fr 1fr;
    }
}
@container region-picker (max-width: 450px) {
    .region-modes button {
        flex-direction: column;
        gap: 0.1rem;
        padding: 0.18rem 0.1rem;
        font-size: clamp(0.6875rem, 3.3cqw, 0.75rem);
    }
    .region-modes svg {
        width: 0.82rem;
        height: 0.82rem;
    }
}
@media screen(phone-landscape) {
    .region-modes {
        grid-column: 1 / -1;
        padding: 1px;
    }
    .region-modes button {
        padding: 2px 4px;
        font-size: 0.74rem;
    }
}
[data-edit-layout="map"] .region-modes {
    display: none;
}
</style>
