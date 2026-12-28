<script setup lang="ts">
// Keep frame-by-frame updates inside the number. Re-rendering the keyed list on
// each tick would cancel the players' in-flight FLIP transitions.
const props = defineProps<{ score: number; current?: () => number; grouped?: boolean }>();
const shown = computed(() => {
    const value = props.current?.() ?? props.score;
    return props.grouped ? value.toLocaleString("en-US") : value;
});
</script>

<template>
    <span class="score-value" :aria-label="String(score)">{{ shown }}</span>
</template>

<style scoped>
.score-value {
    font-variant-numeric: tabular-nums;
}
</style>
