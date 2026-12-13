<script setup lang="ts">
import type { RegionGeometry, RegionMapProps } from "~/types/regions";
import RegionMap from "./RegionMap.vue";

const props = defineProps<RegionMapProps>();
const emit = defineEmits<{ select: [code: string] }>();
const app = useNuxtApp();
const { catalog, fetchCountryCatalog } = useCountryCatalog();
const geometry = useState("region-geometry", () => shallowRef<RegionGeometry | null>(null));
const placeholder = useTemplateRef("placeholder");
const failed = shallowRef(false);
let observer: IntersectionObserver | undefined;

async function loadGeometry() {
    // A static URL import also adds a prefetch for the outlines to the
    // server-rendered lobby, even when the map stays closed.
    const { default: geometryUrl } = await import("~/assets/region-map.json?url");
    const data = await $fetch<RegionGeometry>(geometryUrl, { responseType: "json", timeout: 15_000, retry: 0 });
    if (!Array.isArray(data?.countries) || !Array.isArray(data.land) || !(data.width > 0 && data.height > 0)) throw new Error("Invalid map outlines");
    geometry.value = data;
}

async function loadPreview() {
    failed.value = false;
    try {
        await Promise.all([fetchCountryCatalog(), app.runWithContext(() => callOnce("region-geometry", loadGeometry))]);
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
