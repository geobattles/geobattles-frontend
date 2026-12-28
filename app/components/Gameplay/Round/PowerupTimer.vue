<template>
    <span class="choice-time"><UiIcon name="clock" /><span class="sr-only">Choice time left </span>{{ seconds }}s</span>
</template>
<script setup lang="ts">
defineProps<{ seconds: number }>();
</script>
<style scoped>
.choice-time {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 0.33em;
    border-radius: 999px;
    padding: 0.2rem 0.46rem;
    background: #ffca621c;
    color: var(--gb-gold);
    font-size: clamp(0.72rem, 2vw, 0.86rem);
    font-weight: 750;
    font-variant-numeric: tabular-nums;
}
.choice-time .ui-icon {
    display: var(--powerup-clock-display, inline-block);
}
</style>
