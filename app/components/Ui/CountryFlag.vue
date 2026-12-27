<template>
    <span v-if="getFlag(code)" class="country-flag" aria-hidden="true"><span :style="{ backgroundPosition: getFlagBackgroundPosition(code) }" /></span>
    <UiIcon v-else name="globe" />
</template>
<script setup lang="ts">
defineProps<{ code: string }>();
const { getFlag, getFlagBackgroundPosition } = useCountryFlags();
</script>
<style scoped>
.country-flag {
    display: inline-block;
    flex: none;
    inline-size: calc(32px * var(--flag-scale, 1));
    block-size: calc(24px * var(--flag-scale, 1));
    overflow: hidden;
    border-radius: calc(4px * var(--flag-scale, 1));
    vertical-align: middle;
}
/* The sprite uses fixed 32 by 24 cells. Scale the cell, never the sheet. */
.country-flag > span {
    display: block;
    width: 32px;
    height: 24px;
    transform: scale(var(--flag-scale, 1));
    transform-origin: 0 0;
    background-image: url("/images/flags32.webp");
}
</style>
