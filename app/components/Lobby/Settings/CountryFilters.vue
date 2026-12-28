<template>
    <div class="country-filters">
        <button
            ref="trigger"
            class="picker-tool filter-trigger"
            type="button"
            :disabled="disabled"
            :aria-label="activeCount ? `Filters (${activeCount} active)` : 'Filters'"
            :aria-expanded="open"
            :aria-controls="id"
            @click="toggle"
        >
            <UiIcon name="settings" />
            <span>Filters</span>
            <b v-if="activeCount" aria-hidden="true">{{ activeCount }}</b>
        </button>
        <div
            :id="id"
            ref="panel"
            class="filter-popover"
            popover="auto"
            role="group"
            aria-label="Country filters"
            :style="position"
            @toggle="syncOpen"
            @keydown.esc.stop.prevent="close"
        >
            <div class="filter-heading">
                <strong>Filters</strong>
                <button type="button" class="picker-tool" aria-label="Close filters" @click="close"><UiIcon name="close" /></button>
            </div>
            <div v-if="!single" class="filter-view" role="group" aria-label="Show countries">
                <button type="button" class="picker-tool" :aria-pressed="!selectedOnly" @click="selectedOnly = false">All countries</button>
                <button type="button" class="picker-tool" :aria-pressed="selectedOnly" @click="selectedOnly = true">Selected only</button>
            </div>
            <label class="filter-sort">
                <span>Sort by</span>
                <select v-model="sortBy" class="input" aria-label="Sort by">
                    <option value="name">Country name</option>
                    <option value="code">ISO code</option>
                </select>
            </label>
            <label v-if="regions.length" class="filter-sort filter-region">
                <span>Region</span>
                <select v-model="continent" class="input" aria-label="Region">
                    <option value="">All regions</option>
                    <option v-for="region in regions" :key="region.id" :value="region.id">{{ region.name }}</option>
                </select>
            </label>
            <slot />
        </div>
    </div>
</template>

<script setup lang="ts">
import type { CountrySort } from "~/composables/useCountrySearch";
import type { CatalogContinent } from "~/types/regions";

const props = defineProps<{ regions: CatalogContinent[]; single: boolean; disabled: boolean }>();
const emit = defineEmits<{ opening: [] }>();
const selectedOnly = defineModel<boolean>("selectedOnly", { required: true });
const sortBy = defineModel<CountrySort>("sortBy", { required: true });
const continent = defineModel<string>("continent", { required: true });
const id = useId();
const trigger = useTemplateRef("trigger");
const panel = useTemplateRef("panel");
const open = ref(false);
const position = shallowRef<Record<string, string>>({});
const { measurements } = useMobileViewport();
const activeCount = computed(() => Number(!!continent.value) + Number(!props.single && selectedOnly.value) + Number(sortBy.value !== "name"));

function place() {
    const anchor = trigger.value?.getBoundingClientRect();
    if (!anchor?.width || !panel.value) {
        panel.value?.hidePopover();
        return;
    }
    const view = measurements.value;
    if (!view) return;
    const { left, top, width, height } = view.usable;
    const gap = 8;
    const panelWidth = Math.min(268, width - 2 * gap);
    const anchorTop = Math.min(anchor.top, top + height);
    const anchorBottom = Math.max(anchor.bottom, top);
    const above = anchorTop - top - 2 * gap;
    const below = top + height - anchorBottom - 2 * gap;
    const compactLandscape = window.matchMedia(layoutScreens["phone-landscape"]).matches;
    const overlay = Math.max(above, below) < (compactLandscape ? panel.value.scrollHeight + 2 : 96);
    const useBelow = below >= Math.min(panel.value.scrollHeight, 250) || below >= above;
    position.value = {
        width: `${panelWidth}px`,
        left: `${Math.max(left + gap, Math.min(anchor.right - panelWidth, left + width - panelWidth - gap))}px`,
        top: overlay ? `${top + gap}px` : useBelow ? `${anchorBottom + gap}px` : "auto",
        bottom: overlay || useBelow ? "auto" : `${view.layoutHeight - anchorTop + gap}px`,
        maxHeight: `${Math.max(0, overlay ? height - 2 * gap : useBelow ? below : above)}px`,
    };
}

async function toggle() {
    if (!panel.value || props.disabled) return;
    if (panel.value.matches(":popover-open")) {
        close();
        return;
    }
    emit("opening");
    panel.value.showPopover();
    open.value = true;
    place();
    await nextTick();
    panel.value.querySelector<HTMLElement>(".filter-view button[aria-pressed='true'], select")?.focus({ preventScroll: true });
}

function syncOpen() {
    open.value = panel.value?.matches(":popover-open") ?? false;
}

function close() {
    panel.value?.hidePopover();
    trigger.value?.focus({ preventScroll: true });
}

watch(
    [open, measurements],
    ([shown]) => {
        if (shown) place();
    },
    { flush: "post" }
);
watch(open, (shown, _previous, onCleanup) => {
    if (!shown) return;
    const area = trigger.value?.closest("[data-viewport-scroll]");
    area?.addEventListener("scroll", place, { passive: true });
    onCleanup(() => area?.removeEventListener("scroll", place));
});
watch(
    () => props.disabled,
    (disabled) => {
        if (disabled) panel.value?.hidePopover();
    }
);
</script>

<style scoped src="./picker-tool.css"></style>
<style scoped>
.filter-trigger b {
    min-width: 1rem;
    padding: 0.02rem 0.22rem;
    border-radius: 1rem;
    background: #c7f78d;
    color: #103424;
    font: 760 0.65rem/1.3 var(--gb-font-display);
}
.filter-popover {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 0.5rem;
    overflow: auto;
    overscroll-behavior: contain;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.95rem;
    background: var(--gb-surface);
    color: var(--gb-text);
    box-shadow:
        0 14px 36px #00130fc4,
        inset 0 1px #e2ffd020;
}
.filter-popover:popover-open {
    display: grid;
    gap: 0.42rem;
    animation: filter-in 150ms ease-out;
}
@keyframes filter-in {
    from {
        opacity: 0.5;
        transform: translateY(3px);
    }
}
.filter-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    padding-inline-start: 0.2rem;
    font-size: 0.82rem;
}
.filter-heading .picker-tool {
    padding: 0;
}
.filter-view {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.26rem;
}
.filter-view .picker-tool {
    font-size: 0.71rem;
}
.filter-sort {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.5rem;
    padding-inline-start: 0.15rem;
    color: var(--gb-muted);
    font-size: 0.74rem;
}
.filter-sort select {
    height: 44px;
    padding: 0.15rem 0.45rem;
    border-radius: 0.55rem;
    font-size: 0.78rem;
}
/* Larger screens list the regions beside the search instead. */
.filter-region {
    display: none;
}
[data-edit-layout="map"] .filter-region {
    display: grid;
}
@container country-chooser (max-width: 335px) {
    .filter-trigger > span {
        display: none;
    }
    .filter-trigger:not(:has(b)) {
        padding: 0;
    }
}
@media screen(settings-column), screen(phone-landscape) {
    .filter-region {
        display: grid;
    }
}
@media screen(phone-landscape) {
    .filter-popover {
        scrollbar-width: thin;
    }
    .filter-popover:popover-open {
        gap: 4px;
    }
    .filter-trigger b {
        font-size: 0.6875rem;
    }
    @container country-chooser (max-width: 480px) {
        .filter-trigger > span {
            display: none;
        }
    }
}
</style>
