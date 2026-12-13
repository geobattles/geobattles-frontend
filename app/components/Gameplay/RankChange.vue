<script setup lang="ts">
defineProps<{ movement: number }>();
</script>
<template>
    <span class="rank-change" :class="{ down: movement < 0 }">
        <span class="sr-only">{{ movement > 0 ? "Up" : "Down" }} </span>
        <span aria-hidden="true">{{ movement > 0 ? "▲" : "▼" }}</span
        >{{ Math.abs(movement) }}
    </span>
</template>
<style scoped>
.rank-change {
    color: var(--gb-accent);
    font-size: 0.77em;
    font-weight: 780;
    white-space: nowrap;
}
.rank-change.down {
    color: var(--gb-coral);
}
@media (prefers-reduced-motion: no-preference) {
    .rank-change {
        animation: rise 450ms ease-out both;
    }
    @keyframes rise {
        from {
            opacity: 0;
            translate: 0 0.4em;
        }
    }
}
</style>
