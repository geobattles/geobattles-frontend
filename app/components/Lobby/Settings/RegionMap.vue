<template>
    <figure class="region-map" :class="{ 'is-readonly': readonly, 'is-dragging': dragging, 'is-disabled': disabled }">
        <div class="map-stage">
            <svg
                ref="canvas"
                :tabindex="readonly && !disabled ? 0 : undefined"
                @keydown="previewKey"
                class="map-canvas"
                :viewBox="viewBox"
                preserveAspectRatio="xMidYMid meet"
                :role="readonly ? 'img' : 'group'"
                :aria-labelledby="`${id}-title`"
                :aria-describedby="`${id}-keys`"
                @pointerdown="gestures.start"
                @pointermove="gestures.move"
                @pointerup="gestures.end"
                @pointercancel="gestures.cancel"
                @lostpointercapture="gestures.cancel"
                @wheel="wheelZoom"
                @click.capture="gestures.guardClick"
            >
                <title :id="`${id}-title`">{{ readonly ? "Selected playable region" : "Choose a playable region" }}</title>
                <desc :id="`${id}-keys`">
                    {{
                        readonly
                            ? "Highlighted countries are in play. Drag to pan, scroll, pinch or use the plus and minus keys to zoom. Press 0 to restore the preview. Tap a country to zoom to it."
                            : "Drag to pan; scroll, pinch or use the zoom buttons to zoom. Swipe outside the map to scroll the page. Arrow keys browse countries; Enter or Space selects. Native country and continent controls offer the same choices. Tab leaves the map."
                    }}
                </desc>
                <g v-for="offset in wrapOffsets" :key="`land-${offset}`" :transform="`translate(${offset} 0)`" aria-hidden="true" class="map-backdrop">
                    <path v-for="(path, index) in geography.land" :key="index" :d="path" fill-rule="evenodd" />
                </g>
                <g v-for="offset in wrapOffsets" :key="`grid-${offset}`" :transform="`translate(${offset} 0)`" aria-hidden="true" class="map-grid">
                    <path d="M0 128H1024M0 256H1024M0 384H1024M256 0V512M512 0V512M768 0V512" vector-effect="non-scaling-stroke" />
                </g>
                <g
                    v-for="country in mapCountries"
                    :key="country.code"
                    :data-country="country.code"
                    class="map-country"
                    :class="{ 'is-selected': selected.has(country.code), 'is-hovered': !disabled && !dragging && (inspected || hovered) === country.code }"
                    :role="readonly ? undefined : 'button'"
                    :tabindex="readonly ? undefined : !disabled && activeCode === country.code ? 0 : -1"
                    :aria-label="readonly ? undefined : actionLabel(country.code)"
                    :aria-pressed="readonly ? undefined : selected.has(country.code)"
                    :aria-disabled="disabled || undefined"
                    :aria-hidden="readonly || undefined"
                    @pointerenter="hoverCountry($event, country.code)"
                    @pointerleave="hoverCountry($event, '')"
                    @focus="focusCountry(country.code, $event)"
                    @click="choose(country.code, $event)"
                    @keydown="navigate(country.code, $event)"
                >
                    <title>{{ readonly ? available.get(country.code)?.name : actionLabel(country.code) }}</title>
                    <g v-for="offset in wrapOffsets" :key="offset" :transform="`translate(${offset} 0)`">
                        <path v-for="(path, index) in country.paths" :key="index" :d="path.d" fill-rule="evenodd" vector-effect="non-scaling-stroke" />
                    </g>
                </g>
            </svg>
            <span v-if="readonly && hoverLabel && !dragging" class="country-label">{{ hoverLabel }}</span>
            <button v-if="readonly && explored" type="button" class="restore-view" aria-label="Reset map" title="Reset map" :disabled="disabled" @click="restorePreview">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M4 10a8 8 0 1 1 1.8 7M4 4v6h6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </button>
        </div>
        <template v-if="!readonly">
            <LobbySettingsRegionMapControls
                :label="hoverLabel"
                :disabled="disabled"
                :can-zoom-out="isZoomed"
                :can-zoom-in="!isClosest"
                :can-fit="selected.size > 0"
                :can-reset="isMoved"
                @zoom="camera.zoom"
                @fit="fitSelection"
                @reset="resetMap"
            />
            <p class="map-hint"><span class="map-desktop-hint">Drag to pan · scroll to zoom</span><span class="map-touch-hint">Swipe to pan · pinch to zoom</span></p>
        </template>
        <figcaption class="sr-only">Country outlines · imagery coverage varies.</figcaption>
    </figure>
</template>

<script setup lang="ts">
import type { CountryCatalog, RegionGeometry, RegionMapProps } from "~/types/regions";
import { countryDisplayName } from "~/utils/countryDisplayName";

const props = defineProps<RegionMapProps & { catalog: CountryCatalog; geography: RegionGeometry }>();
const emit = defineEmits<{ select: [code: string] }>();
const id = useId();
const canvas = useTemplateRef("canvas");
// A readonly preview returns to its original view until the player moves it.
const explored = ref(false);
const inspected = ref("");
const hovered = ref("");
const activeCode = ref("");
let pointerSelection = false;

const shapes = new Map(props.geography.countries.map((country) => [country.code, country]));
const available = computed(() => new Map(props.catalog.countries.map((country) => [country.code, { ...country, name: countryDisplayName(country.code, country.name) }])));
const selected = computed(() => new Set(props.selectedCodes.filter((code) => available.value.has(code))));
const mapCountries = computed(() =>
    [...available.value.values()]
        .sort((a, b) => a.name.localeCompare(b.name, "en") || a.code.localeCompare(b.code, "en"))
        .flatMap((country) => {
            const shape = shapes.get(country.code);
            return shape ? [shape] : [];
        })
);
const hoverLabel = computed(() => available.value.get(inspected.value || hovered.value)?.name);

const camera = useRegionCamera(canvas, props.geography, () => {
    const focus = shapes.get(inspected.value);
    if (props.readonly && !explored.value) restorePreview();
    else if (focus) camera.frame(focus.bounds);
    else return false;
    return true;
});
const { viewBox, wrapOffsets, isZoomed, isMoved, isClosest } = camera;
const gestures = useRegionMapGestures({
    canvas,
    camera,
    isDisabled,
    onPress: () => {
        if (!props.readonly) return;
        inspected.value = "";
        hovered.value = "";
    },
    onDrag: () => {
        if (props.readonly) explored.value = true;
    },
});
const { dragging } = gestures;
watch(dragging, (active) => {
    if (active) hovered.value = "";
});

function hoverCountry(event: PointerEvent, code: string) {
    if (event.pointerType !== "touch" && !dragging.value) hovered.value = code;
}

function actionLabel(code: string) {
    const country = available.value.get(code);
    if (!country) return code;
    if (props.mode === "continents") {
        const continent = props.catalog.continents.find((item) => item.id === country.continent);
        return `Select ${continent?.name || country.name} via ${country.name}`;
    }
    return `${props.mode === "custom" ? "Toggle" : "Select"} ${country.name}`;
}

function isDisabled(event: Event) {
    // Native fieldsets disable the equivalent buttons/selects, but not SVG nodes.
    return !!props.disabled || !!(event.currentTarget as Element | null)?.closest("fieldset:disabled, [inert]");
}

function choose(code: string, event: Event) {
    if (isDisabled(event)) return;
    if (props.readonly) {
        const country = shapes.get(code);
        if (!country) return;
        explored.value = true;
        inspected.value = code;
        camera.frame(country.bounds);
        return;
    }
    activeCode.value = code;
    // Local toggles keep the user's camera; native preset controls still fit.
    pointerSelection = true;
    emit("select", code);
    void nextTick(() => {
        pointerSelection = false;
    });
}

function resetMap() {
    hovered.value = "";
    camera.reset();
}

function fitSelection() {
    const countries = mapCountries.value.filter((country) => selected.value.has(country.code));
    const firstSelected = countries[0];
    if (!firstSelected) return;
    // Keep the single Tab entry inside the fitted selection without moving focus.
    if (!countries.some((country) => country.code === activeCode.value)) activeCode.value = firstSelected.code;
    if (selected.value.size === available.value.size) resetMap();
    else camera.frameAll(countries.map((country) => country.bounds));
}

function restorePreview() {
    explored.value = false;
    inspected.value = "";
    hovered.value = "";
    if (props.mode === "world" || !selected.value.size) resetMap();
    else fitSelection();
}

function previewKey(event: KeyboardEvent) {
    if (!props.readonly || isDisabled(event) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "0") restorePreview();
    else if (["+", "=", "-"].includes(event.key)) {
        explored.value = true;
        inspected.value = "";
        camera.zoom(event.key === "-" ? 1.5 : 1 / 1.5);
    } else return;
    event.preventDefault();
}

function wheelZoom(event: WheelEvent) {
    if (!event.deltaY || isDisabled(event)) return;
    const { width } = camera.view.value;
    if (!camera.zoomByWheel(event)) return;
    event.preventDefault();
    if (props.readonly && width !== camera.view.value.width) {
        explored.value = true;
        inspected.value = "";
    }
}

function focusCountry(code: string, event: FocusEvent) {
    if (props.readonly || isDisabled(event)) return;
    activeCode.value = code;
    // Do not refit on pointer focus during a pan or a country toggle.
    if (gestures.isPressed() || !(event.target as Element).matches(":focus-visible")) return;
    const bounds = shapes.get(code)?.bounds;
    if (bounds && isMoved.value && !camera.isInFrame(bounds)) camera.frame(bounds);
}

async function navigate(code: string, event: KeyboardEvent) {
    if (props.readonly || isDisabled(event)) return;
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        choose(code, event);
        return;
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const countries = mapCountries.value;
    const index = countries.findIndex((country) => country.code === code);
    const direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? countries.length - 1 : (index + direction + countries.length) % countries.length;
    const next = countries[nextIndex];
    if (!next) return;
    activeCode.value = next.code;
    if (isZoomed.value) camera.frame(next.bounds);
    await nextTick();
    canvas.value?.querySelector<SVGGElement>(`[data-country="${next.code}"]`)?.focus({ preventScroll: true });
}

watch([() => props.disabled, () => props.readonly], gestures.clear);
watch(
    [() => props.mode, () => props.selectedCodes.join(","), mapCountries, () => props.readonly],
    (value, previous) => {
        explored.value = false;
        inspected.value = "";
        if (!mapCountries.value.some((country) => country.code === activeCode.value)) {
            const firstSelected = mapCountries.value.find((country) => selected.value.has(country.code));
            activeCode.value = firstSelected?.code || mapCountries.value[0]?.code || "";
        }
        if (pointerSelection && !props.readonly) return;
        const modeChanged = value[0] !== previous?.[0];
        if (props.mode === "world" && (modeChanged || props.readonly)) resetMap();
        else if (props.readonly || props.mode === "continents" || (props.mode === "country" && selected.value.size === 1) || (props.mode === "custom" && modeChanged)) {
            if (selected.value.size) fitSelection();
            else if (props.readonly) resetMap();
        }
    },
    { immediate: true }
);
</script>

<style scoped>
.region-map {
    margin: 0;
    min-width: 0;
}
.map-stage {
    position: relative;
    flex: 1 1 0;
    /* Owners that size the map set the height or make the figure a column. */
    height: var(--region-map-height, clamp(128px, 15vw, 190px));
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--gb-line);
    border-radius: var(--gb-radius);
    background: radial-gradient(ellipse at 48% 42%, #184660, #0b293f 60%, #071a2c);
    box-shadow: inset 0 0 40px #04142655;
}
.map-stage::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 28px #02112455;
    pointer-events: none;
}
.map-canvas {
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
    /* Keep both fingers on the map even when a pinch starts with a vertical drag. */
    touch-action: none;
}
.map-backdrop {
    fill: #38576b;
    pointer-events: none;
}
.map-grid {
    fill: none;
    stroke: #ccdecf;
    stroke-width: 0.6;
    stroke-dasharray: 2 6;
    opacity: 0.16;
    pointer-events: none;
}
.map-country {
    cursor: pointer;
    outline: none;
}
.map-country path {
    fill: #7195a7;
    stroke: #102f40;
    stroke-width: 0.65;
    stroke-linejoin: round;
}
.map-country.is-selected path {
    fill: var(--gb-accent);
    stroke: #325742;
}
.map-country.is-hovered path {
    fill: var(--gb-accent-end);
    stroke: var(--gb-text);
    stroke-width: 1;
}
.map-country:focus-visible path {
    fill: var(--gb-accent-end);
    stroke: var(--gb-text);
    stroke-width: 2;
}
.map-country.is-selected:focus-visible path {
    fill: var(--gb-accent-hover);
}
.map-country.is-selected.is-hovered path {
    fill: #ffda78;
}
.map-country[aria-disabled="true"] {
    cursor: default;
}
.is-dragging .map-canvas,
.is-dragging .map-country {
    cursor: grabbing;
}
.is-disabled .map-canvas {
    touch-action: auto;
    cursor: default;
}
.is-readonly:not(.is-dragging) .map-country {
    cursor: help;
}
.map-hint {
    margin: 0.3rem 0 0.1rem;
    color: var(--gb-muted);
    font-size: 0.7rem;
    line-height: 1.45;
    text-wrap: pretty;
}
.map-touch-hint {
    display: none;
}
@media (pointer: coarse) {
    .map-desktop-hint {
        display: none;
    }
    .map-touch-hint {
        display: inline;
    }
}
.country-label,
.restore-view {
    position: absolute;
    z-index: 1;
    background: #061625e8;
    color: var(--gb-text);
    border: 1px solid #ffffff36;
    border-radius: 999px;
}
.country-label {
    bottom: 0.5rem;
    left: 0.5rem;
    max-width: calc(100% - 4.5rem);
    padding: 0.32rem 0.7rem;
    font-size: 0.8rem;
    font-weight: 700;
    pointer-events: none;
}
.restore-view {
    display: grid;
    place-items: center;
    bottom: 0.4rem;
    right: 0.4rem;
    width: 44px;
    height: 44px;
    cursor: pointer;
}
.restore-view:hover {
    color: var(--gb-accent);
}
.map-canvas:focus-visible,
.restore-view:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: -3px;
}
@media screen(settings-column), screen(phone-landscape) {
    .map-hint {
        display: none;
    }
}
</style>
