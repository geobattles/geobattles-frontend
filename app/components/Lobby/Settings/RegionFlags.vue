<template>
    <span v-if="visibleCodes.length" class="region-flags" aria-hidden="true">
        <span v-for="code in visibleCodes" :key="code" :style="{ backgroundPosition: getFlagBackgroundPosition(code) }" />
    </span>
    <UiIcon v-else name="map" />
</template>

<script setup lang="ts">
const props = defineProps<{ codes: string[] }>();
const flags = useCountriesFlagMap();
const { getFlagBackgroundPosition } = useCountryActions();
const visibleCodes = computed(() => props.codes.filter((code) => flags.value.has(code)).slice(0, 3));
</script>

<style scoped>
.region-flags {
    display: inline-flex;
    flex: none;
}
.region-flags > span {
    width: 32px;
    height: 24px;
    border-radius: 4px;
    background-image: url("/images/flags32.webp");
    box-shadow:
        0 0 0 2px var(--gb-surface),
        inset 0 0 0 1px #fff2;
}
.region-flags > span + span {
    margin-inline-start: -16px;
}
</style>
