<template>
    <fieldset class="region-picker" :class="{ 'has-country-picker': choosesCountries, 'is-continents': !browseAll && mode === 'continents' }" :disabled="disabled">
        <legend class="sr-only">Playable region</legend>
        <LobbySettingsRegionSummary
            v-if="!choosesCountries || mode === 'country'"
            :title="choosesCountries && !singleCountry ? 'Choose one country' : title"
            :codes="codes"
            :world="isWorld"
            :scene="selectedContinent && continentArtwork[selectedContinent.id]"
            :undecided="choosesCountries && !singleCountry"
            :count="choosesCountries ? undefined : selectedCount"
        />
        <LobbySettingsRegionModes :mode="browseAll ? 'all' : mode" :empty="!catalog.countries.length" @browse="browseAll = true" @choose="chooseMode" />
        <LobbySettingsRegionGallery
            v-if="browseAll || mode === 'continents'"
            v-model:query="galleryQuery"
            v-model:sort="gallerySort"
            :catalog="catalog"
            :continents-only="!browseAll"
            :is-selected="isPresetSelected"
            @choose="choosePreset"
        />
        <div v-if="!browseAll" class="region-workspace" :class="{ 'has-chooser': choosesCountries, 'map-overlay-open': mapOpen }">
            <div v-if="choosesCountries" class="country-panel">
                <LobbySettingsCountries :key="mode" :model-value="codes" :catalog="catalog" :disabled="disabled" :single="mode === 'country'" @update:model-value="chooseFromList">
                    <template #actions>
                        <strong v-if="mode === 'country'" class="country-selection" aria-hidden="true">{{ singleCountry ? title : "Choose one country" }}</strong>
                        <button
                            ref="mapTrigger"
                            type="button"
                            class="picker-tool map-toggle"
                            :aria-controls="mapId"
                            :aria-expanded="mapOpen"
                            aria-label="Show map"
                            @click="openMap"
                        >
                            <UiIcon name="map" /><span>Map</span>
                        </button>
                    </template>
                </LobbySettingsCountries>
            </div>
            <div :id="mapId" class="region-map-panel" @keydown.esc="onMapEscape">
                <div v-if="choosesCountries" class="map-overlay-header">
                    <strong>Map preview</strong>
                    <button ref="mapClose" type="button" class="picker-tool map-toggle" aria-label="Back to countries" @click="closeMap"><UiIcon name="close" /></button>
                </div>
                <LobbySettingsRegionMapPreview class="panel-map" :selected-codes="codes" :mode="mode" :disabled="disabled" @select="chooseOnMap" />
            </div>
        </div>
        <p v-if="!choosesCountries && !selectedCount" class="field-error" role="alert">Choose at least one country.</p>
    </fieldset>
</template>

<script setup lang="ts">
import type { CountryCatalog } from "~/types/regions";
import { continentArtwork } from "~/utils/regionArtwork";

const props = withDefaults(defineProps<{ catalog: CountryCatalog; disabled?: boolean }>(), { disabled: false });
const codes = defineModel<string[]>({ required: true });
const {
    mode,
    browseAll,
    selectedCount,
    selectedContinent,
    singleCountry,
    isWorld,
    choosesCountries,
    title,
    isPresetSelected,
    choosePreset,
    chooseMode,
    chooseFromList,
    chooseOnMap,
} = useRegionSelection({ catalog: () => props.catalog, disabled: () => props.disabled, codes });

// The gallery unmounts while countries are listed. Its search stays for the way back.
const galleryQuery = ref("");
const gallerySort = ref<"featured" | "name" | "countries">("featured");

// Without room for two columns, the map covers the country list on request.
const mapId = useId();
const mapOpen = ref(false);
const mapTrigger = useTemplateRef("mapTrigger");
const mapClose = useTemplateRef("mapClose");
watch([mode, browseAll], () => (mapOpen.value = false));

async function openMap() {
    mapOpen.value = true;
    await nextTick();
    mapClose.value?.focus();
}

async function closeMap() {
    mapOpen.value = false;
    await nextTick();
    mapTrigger.value?.focus({ preventScroll: true });
}

function onMapEscape(event: KeyboardEvent) {
    if (!mapOpen.value || !mapClose.value?.offsetWidth) return;
    event.preventDefault();
    event.stopPropagation();
    void closeMap();
}
</script>

<style scoped src="./picker-tool.css"></style>
<style scoped>
.region-picker {
    display: flex;
    flex-direction: column;
    min-width: 0;
    width: 100%;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    border: 0;
    container: region-picker / inline-size;
}
.region-picker.has-country-picker {
    min-height: 0;
    height: 100%;
}
.region-workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: 0.5rem;
}
.country-panel {
    min-width: 0;
}
/* Frame the whole atlas on entry, not just its northern edge. Keep a usable
   minimum for exceptional heights; the section itself remains scrollable. */
.region-map-panel {
    --region-map-height: clamp(100px, calc(100cqh - 5.6rem), 215px);
    background: var(--gb-surface);
}
.region-workspace.has-chooser {
    position: relative;
    flex: 1 1 0;
    grid-template-rows: minmax(0, 1fr);
    align-items: stretch;
    min-height: 0;
}
.has-chooser .country-panel {
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
}
.has-chooser .region-map-panel {
    display: none;
    min-width: 0;
    min-height: 0;
    padding: 0.45rem;
    overflow: hidden;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.8rem;
}
.has-chooser.map-overlay-open .country-panel {
    visibility: hidden;
}
.has-chooser.map-overlay-open .region-map-panel {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
}
.has-chooser .panel-map {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-height: 0;
}
.map-overlay-header {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding-inline-start: 0.25rem;
    font-size: 0.8rem;
}
.map-toggle {
    background: var(--gb-bg);
}
.map-toggle:enabled:hover {
    border-color: var(--settings-highlight);
    color: var(--gb-accent);
}
.country-selection {
    display: none;
}
@media screen(settings-sheet) {
    .region-map-panel {
        --region-map-height: clamp(120px, calc(100cqh - 6.5rem), 420px);
    }
}
@media (min-height: 541px) {
    @container region-picker (min-width: 600px) {
        .region-workspace.has-chooser {
            grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
        }
        .has-chooser.map-overlay-open .country-panel {
            visibility: visible;
        }
        .has-chooser .region-map-panel,
        .has-chooser.map-overlay-open .region-map-panel {
            position: static;
            display: flex;
            flex-direction: column;
            gap: 0.35rem;
        }
        .map-toggle {
            display: none;
        }
    }
}
@container (max-width: 385px) {
    .map-toggle {
        padding: 0;
    }
    .map-toggle span {
        display: none;
    }
}
/* Phones: the picker fills the open section and only its list or gallery scrolls. */
@media screen(settings-column), screen(phone-landscape) {
    .region-picker {
        height: 100%;
        min-height: 0;
    }
    .region-workspace {
        flex: 1 1 0;
        grid-template-rows: minmax(0, 1fr);
        align-items: stretch;
        min-height: 0;
    }
    .region-map-panel {
        position: relative;
        min-height: 0;
        min-width: 0;
    }
    .panel-map {
        position: relative;
        display: flex;
        flex-direction: column;
        height: 100%;
    }
}
@media screen(settings-column) {
    .region-picker {
        gap: 0.375rem;
    }
}
@media screen(phone-landscape) {
    .region-picker {
        gap: 4px;
    }
    .region-picker.is-continents {
        display: grid;
        grid-template-columns: minmax(0, 43%) minmax(190px, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
    }
    .field-error {
        grid-column: 1 / -1;
    }
    .map-toggle {
        padding: 2px 4px;
    }
    .map-toggle:has(span) {
        padding-inline: 0.625rem;
    }
    .country-selection {
        display: block;
        max-width: 27cqw;
        color: var(--gb-accent);
        font-size: 0.75rem;
        line-height: 1.15;
        overflow-wrap: anywhere;
        text-align: center;
    }
    .map-overlay-header {
        position: absolute;
        bottom: 0.7rem;
        left: 0.7rem;
        z-index: 1;
    }
    .map-overlay-header strong {
        display: none;
    }
    @container region-picker (max-width: 450px) {
        .map-toggle span {
            display: none;
        }
    }
}
[data-edit-layout="map"] .country-selection,
[data-edit-layout="map"] .map-toggle,
[data-edit-layout="map"] .has-chooser .region-map-panel {
    display: none;
}
[data-edit-layout="map"] .has-chooser.map-overlay-open .country-panel {
    visibility: visible;
}
</style>
