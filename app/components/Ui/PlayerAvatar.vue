<template>
    <span class="player-avatar" :style="{ '--player-color': color }" aria-hidden="true">
        <svg viewBox="0 0 60 78" fill="currentColor" focusable="false">
            <path d="M30 74C21 64 3 47 3 31a27 27 0 1 1 54 0C57 47 39 64 30 74Z" />
        </svg>
        <b>{{ initial }}</b>
    </span>
</template>

<script setup lang="ts">
const props = defineProps<{ color?: string; name?: string }>();
const initial = computed(() => Array.from(props.name?.trim().toUpperCase() ?? "")[0] ?? "•");
</script>

<style scoped>
.player-avatar {
    position: relative;
    display: inline-grid;
    place-items: center;
    flex: none;
    inline-size: var(--player-avatar-size, 1em);
    block-size: var(--player-avatar-size, 1em);
    color: color-mix(in srgb, var(--player-color, var(--gb-accent)), white 46%);
    container-type: inline-size;
}
.player-avatar svg {
    display: block;
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 2px 3px #01061055);
}
.player-avatar b {
    position: absolute;
    top: 39%;
    left: 50%;
    transform: translate(-50%, -50%);
    font: 850 39cqw/1 var(--gb-font-display);
    color: #061624;
}
@media (forced-colors: active) {
    .player-avatar b {
        color: Canvas;
    }
}
</style>
