<template>
    <div class="map-toolbar">
        <span class="map-hover" aria-hidden="true">{{ label }}</span>
        <div class="map-actions">
            <button type="button" class="map-control map-zoom" aria-label="Zoom out" title="Zoom out" :disabled="disabled || !canZoomOut" @click="emit('zoom', 1.5)">−</button>
            <button type="button" class="map-control map-zoom" aria-label="Zoom in" title="Zoom in" :disabled="disabled || !canZoomIn" @click="emit('zoom', 1 / 1.5)">+</button>
            <button type="button" class="map-control" aria-label="Fit selection" :disabled="disabled || !canFit" @click="emit('fit')">Fit</button>
            <button type="button" class="map-control map-reset" aria-label="Reset map" title="Reset map" :disabled="disabled || !canReset" @click="emit('reset')">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                    <path d="M4 10a8 8 0 1 1 1.8 7M4 4v6h6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </button>
        </div>
    </div>
</template>

<script setup lang="ts">
defineProps<{ label?: string; disabled?: boolean; canZoomOut: boolean; canZoomIn: boolean; canFit: boolean; canReset: boolean }>();
const emit = defineEmits<{ zoom: [factor: number]; fit: []; reset: [] }>();
</script>

<style scoped>
.map-toolbar {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    min-width: 0;
    margin-top: 0.35rem;
}
.map-hover {
    min-width: 0;
    color: var(--gb-muted);
    font-size: 0.75rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.map-actions {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    justify-content: flex-end;
    max-width: 100%;
    gap: 0.2rem;
    margin-left: auto;
}
.map-control {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    padding: 0.35rem 0.5rem;
    border: 1px solid var(--gb-line);
    border-radius: 999px;
    background: var(--gb-surface);
    color: var(--gb-text);
    font-size: 0.75rem;
    font-weight: 600;
}
.map-control:enabled:hover {
    background: var(--gb-raised);
}
.map-control:disabled {
    color: var(--gb-muted);
    opacity: 0.5;
}
.map-control:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: 1px;
}
.map-zoom {
    padding: 0;
    font-size: 1.25rem;
    font-weight: 400;
}
@media (max-width: 760px) {
    .map-hover {
        display: none;
    }
    .map-actions {
        position: relative;
        gap: 0;
        flex-wrap: nowrap;
    }
    .map-actions::before {
        content: "";
        position: absolute;
        inset: 6px 0;
        border: 1px solid var(--gb-line);
        border-radius: 7px;
        background: var(--gb-surface);
        pointer-events: none;
    }
    .map-control {
        position: relative;
        width: 44px;
        height: 44px;
        padding: 0;
        border: 0;
        background: transparent;
        font-size: 12px;
    }
    .map-control:enabled:hover {
        background: transparent;
        color: var(--gb-accent);
    }
    .map-control:focus-visible {
        outline-offset: -2px;
    }
    .map-zoom {
        font-size: 18px;
    }
    .map-reset svg {
        width: 16px;
        height: 16px;
    }
}
/* Phones: the controls float over the map. */
@media screen(settings-column), screen(phone-landscape) {
    .map-toolbar {
        position: absolute;
        right: 0.25rem;
        bottom: 0.25rem;
        margin: 0;
    }
    .map-hover {
        display: none;
    }
}
</style>
