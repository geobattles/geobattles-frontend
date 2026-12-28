<template>
    <div class="guess-map-controls" aria-label="Map camera" @click.stop @pointerdown.stop>
        <div class="map-zoom">
            <button type="button" class="hud-button" aria-label="Zoom map in" title="Zoom in" :disabled="!mapReady" @click="emit('zoom', 1)"><UiIcon name="plus" /></button>
            <button type="button" class="hud-button" aria-label="Zoom map out" title="Zoom out" :disabled="!mapReady" @click="emit('zoom', -1)"><UiIcon name="minus" /></button>
        </div>
        <button type="button" class="hud-button map-reset" aria-label="Reset map view" title="Reset map view" :disabled="!mapReady || isRestoring" @click="emit('reset')">
            <UiIcon name="target" />
        </button>
    </div>
</template>
<script setup lang="ts">
defineProps<{ mapReady: boolean; isRestoring: boolean }>();
const emit = defineEmits<{ zoom: [direction: number]; reset: [] }>();
</script>
<style scoped>
.guess-map-controls {
    position: absolute;
    z-index: 2;
    inset-block-start: 0.5rem;
    inset-inline-end: 0.5rem;
    display: flex;
    flex-direction: column;
    align-items: end;
    gap: 0.38rem;
    pointer-events: auto;
}
.guess-map-controls .hud-button {
    background-color: var(--hud-glass);
    box-shadow: 0 3px 12px #01081170;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
}
.map-zoom {
    display: flex;
    flex-direction: column;
}
.map-zoom > :first-child {
    border-end-start-radius: 0;
    border-end-end-radius: 0;
}
.map-zoom > :last-child {
    border-start-start-radius: 0;
    border-start-end-radius: 0;
    margin-block-start: -1px;
}

.is-compact-map .guess-map-controls {
    inset: auto var(--hud-edge) 2rem auto;
    z-index: 5;
}

.is-landscape-map .guess-map-controls {
    flex-direction: row;
    align-items: center;
}
.is-landscape-map .map-zoom {
    flex-direction: row;
}
.is-landscape-map .map-zoom > :first-child {
    border-radius: 999px 0 0 999px;
}
.is-landscape-map .map-zoom > :last-child {
    margin: 0 0 0 -1px;
    border-radius: 0 999px 999px 0;
}
</style>
