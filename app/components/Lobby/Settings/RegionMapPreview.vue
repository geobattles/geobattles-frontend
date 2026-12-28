<script setup lang="ts">
import type { RegionMapProps } from "~/types/regions";
import RegionMap from "~/components/Lobby/Settings/RegionMap.vue";

const props = defineProps<RegionMapProps>();
const emit = defineEmits<{ select: [code: string] }>();
const { catalog, fetchCountryCatalog } = useCountryCatalog();
const { geometry, fetchGeometry } = useRegionGeometry();
const placeholder = useTemplateRef("placeholder");
const failed = shallowRef(false);
let observer: IntersectionObserver | undefined;

async function loadPreview() {
    failed.value = false;
    try {
        await Promise.all([fetchCountryCatalog(), fetchGeometry()]);
    } catch {
        failed.value = true;
    }
}

onMounted(() => {
    if (!placeholder.value) return;
    // On small screens the picker mounts a hidden map behind "Show map".
    if (!window.IntersectionObserver) return void loadPreview();
    observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer?.disconnect();
        void loadPreview();
    });
    observer.observe(placeholder.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <RegionMap v-if="geometry && catalog" v-bind="props" :catalog="catalog" :geography="geometry" @select="emit('select', $event)" />
    <div v-else ref="placeholder" class="map-placeholder" role="status">
        <template v-if="failed">
            Map preview unavailable.
            <button type="button" class="btn btn-secondary" :disabled="disabled" @click="loadPreview">Retry map</button>
        </template>
        <template v-else>Loading map…</template>
    </div>
</template>

<style scoped>
.map-placeholder {
    display: flex;
    flex: 1;
    min-height: 5rem;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    font-size: 0.85rem;
}
</style>
