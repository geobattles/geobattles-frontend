<template>
    <fieldset class="country-chooser" :disabled="disabled">
        <legend class="sr-only">{{ single ? "Choose one country" : "Choose custom countries" }}</legend>
        <div class="country-toolbar" :class="{ 'has-selection': single }">
            <label class="country-search" data-viewport-field>
                <span class="sr-only">{{ single ? "Choose a country" : "Find countries" }}</span>
                <svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8">
                    <circle cx="10.5" cy="10.5" r="5.75" />
                    <path d="m15 15 5 5" stroke-linecap="round" />
                </svg>
                <input
                    ref="searchInput"
                    :value="search"
                    type="search"
                    class="input"
                    placeholder="Search countries"
                    autocomplete="off"
                    autocorrect="off"
                    autocapitalize="off"
                    spellcheck="false"
                    enterkeyhint="search"
                    :aria-controls="id + '-results'"
                    :aria-describedby="id + '-results-status'"
                    @input="search = ($event.target as HTMLInputElement).value"
                    @keydown.down.prevent="list?.focusRow(0)"
                />
            </label>
            <button v-if="search" type="button" class="picker-tool search-clear" aria-label="Clear country search" @click="clearSearch">
                <UiIcon name="close" />
            </button>
            <LobbySettingsCountryFilters
                v-model:selected-only="selectedOnly"
                v-model:sort-by="sortBy"
                v-model:continent="continent"
                :regions="regions"
                :single="single"
                :disabled="disabled"
                @opening="searchInput?.blur()"
            >
                <button
                    v-if="!single && (search.trim() || continent) && !selectedOnly"
                    class="picker-tool"
                    type="button"
                    :disabled="!selectedMatches.length"
                    @click="removeMatches"
                >
                    Remove {{ selectedMatches.length }} shown
                </button>
            </LobbySettingsCountryFilters>
            <slot name="actions" />
        </div>

        <div v-if="regions.length" class="country-regions" role="group" aria-label="Filter by continent">
            <button type="button" class="picker-tool" :aria-pressed="!continent" @click="continent = ''">All regions</button>
            <button v-for="region in regions" :key="region.id" type="button" class="picker-tool" :aria-pressed="continent === region.id" @click="continent = region.id">
                {{ region.name }}
            </button>
        </div>

        <p :id="id + '-results-status'" class="sr-only" role="status">{{ results.length }} {{ results.length === 1 ? "country" : "countries" }} shown</p>
        <LobbySettingsCountryList :id="id + '-results'" ref="list" :countries="results" :name="id + '-country'" :single="single" :is-selected="isSelected" @choose="choose">
            <template #empty>
                <p class="empty-message">{{ selectedOnly && !selectedCount ? "No countries selected yet." : "No countries match these filters." }}</p>
                <button v-if="search || selectedOnly || continent" type="button" class="picker-tool" @click="resetFilters">Show all countries</button>
            </template>
        </LobbySettingsCountryList>

        <div v-if="!single" class="country-footer">
            <span class="selected-count" role="status">
                <template v-if="selectedCount"
                    ><strong>{{ selectedCount }}</strong> selected</template
                >
                <template v-else>Choose at least one country</template>
            </span>
            <div class="bulk-actions" role="group" aria-label="Bulk country selection">
                <button type="button" class="picker-tool" :disabled="results.length === selectedMatches.length" @click="selectShown">
                    {{ results.length === countries.length ? "Select all " + results.length : "Select " + results.length + " shown" }}
                </button>
                <button type="button" class="picker-tool" aria-label="Clear selection" title="Clear all selected countries" :disabled="!selectedCount" @click="updateSelection([])">
                    Clear
                </button>
            </div>
        </div>
    </fieldset>
</template>

<script setup lang="ts">
import type { CountryCatalog } from "~/types/regions";

const props = withDefaults(defineProps<{ catalog: CountryCatalog; single?: boolean; disabled?: boolean }>(), { single: false, disabled: false });
const model = defineModel<string[]>({ required: true });
const id = useId();
const searchInput = useTemplateRef("searchInput");
const list = useTemplateRef("list");
const selected = computed(() => new Set(model.value));
const { search, continent, selectedOnly, sortBy, countries, results } = useCountrySearch({
    catalog: () => props.catalog,
    selected: () => selected.value,
    single: () => props.single,
});
const regions = computed(() => props.catalog.continents.filter((region) => region.codes.length));
const selectedCount = computed(() => countries.value.filter((country) => selected.value.has(country.code)).length);
const selectedMatches = computed(() => results.value.filter((country) => selected.value.has(country.code)));
const current = computed(() => (selected.value.size === 1 ? countries.value.find((country) => selected.value.has(country.code))?.code : undefined));

function isSelected(code: string) {
    return props.single ? current.value === code : selected.value.has(code);
}

watch(
    [current, searchInput],
    () => {
        searchInput.value?.setCustomValidity(props.single && !current.value ? "Choose one country from the results or map." : "");
    },
    { immediate: true, flush: "post" }
);
watch([search, continent, selectedOnly, sortBy], () => list.value?.scrollToTop());
watch(
    [list, current],
    () => {
        if (props.single && current.value && !search.value && !continent.value) list.value?.revealSelected();
    },
    { flush: "post" }
);

function updateSelection(codes: Iterable<string>) {
    if (props.disabled) return;
    const next = new Set(codes);
    model.value = countries.value.filter((country) => next.has(country.code)).map((country) => country.code);
}

async function choose(code: string) {
    if (props.disabled) return;
    if (props.single) {
        if (current.value !== code) updateSelection([code]);
        return;
    }
    const index = results.value.findIndex((country) => country.code === code);
    const next = new Set(selected.value);
    if (!next.delete(code)) next.add(code);
    updateSelection(next);
    // The row just left the filtered list. Keep focus where it was.
    if (selectedOnly.value) {
        await nextTick();
        list.value?.focusRow(index);
    }
}

function selectShown() {
    updateSelection([...model.value, ...results.value.map((country) => country.code)]);
}

function removeMatches() {
    const shown = new Set(results.value.map((country) => country.code));
    updateSelection(model.value.filter((code) => !shown.has(code)));
}

function clearSearch() {
    search.value = "";
    searchInput.value?.focus();
}

function resetFilters() {
    selectedOnly.value = false;
    continent.value = "";
    clearSearch();
}
</script>

<style scoped src="./picker-tool.css"></style>
<style scoped>
.country-chooser {
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
    min-width: 0;
    min-height: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    container: country-chooser / inline-size;
}
.country-toolbar {
    position: relative;
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.28rem;
}
.country-search {
    position: relative;
    display: block;
    min-width: 0;
    grid-column: 1;
    grid-row: 1;
}
.country-search .input {
    height: 44px;
    padding: 0.18rem 2.85rem 0.18rem 1.85rem;
    border-color: var(--gb-menu-border);
    border-radius: 999px;
    font-size: 1rem;
}
.country-search .input:focus {
    border-color: var(--gb-accent);
    outline: 2px solid var(--gb-accent);
    outline-offset: -2px;
}
.country-search input::-webkit-search-cancel-button {
    display: none;
}
.search-icon {
    position: absolute;
    top: 50%;
    left: 0.62rem;
    width: 15px;
    height: 15px;
    transform: translateY(-50%);
    color: #9dd4be;
    pointer-events: none;
}
.search-clear {
    grid-column: 1;
    grid-row: 1;
    justify-self: end;
    z-index: 1;
    margin-inline-end: 0.15rem;
    padding: 0;
    border-color: transparent;
    background: transparent;
}
.picker-tool:disabled {
    opacity: 0.45;
}
.picker-tool:focus-visible {
    outline: 2px solid #d6ff99;
    outline-offset: -2px;
}
.country-regions {
    display: flex;
    flex: none;
    gap: 0.26rem;
    min-width: 0;
    overflow-x: auto;
    padding: 1px 1px 0.12rem;
    overscroll-behavior-inline: contain;
    scrollbar-width: thin;
}
.country-regions .picker-tool,
.bulk-actions .picker-tool {
    flex: none;
    padding: 0.12rem 0.56rem;
    font-size: 0.69rem;
}
.country-footer {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem;
    min-width: 0;
    padding: 0.24rem 0.42rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.72rem;
    background: var(--gb-bg);
    color: var(--gb-muted);
}
.selected-count {
    flex: 1;
    padding-inline-start: 0.16rem;
    font-size: 0.71rem;
    line-height: 1.2;
}
.selected-count strong {
    color: var(--gb-accent-hover);
    font-size: 0.84rem;
    font-variant-numeric: tabular-nums;
}
.bulk-actions {
    display: flex;
    gap: 0.26rem;
    flex: none;
}
.empty-message {
    margin: 0 0 0.4rem;
}
@media (prefers-reduced-motion: no-preference) {
    .picker-tool {
        transition:
            background-color 140ms,
            border-color 140ms,
            color 140ms;
    }
}
/* Phones: the region choice moves into the filters. */
@media screen(settings-column), screen(phone-landscape) {
    .country-regions {
        display: none;
    }
    .country-search .input:placeholder-shown {
        padding-right: 0.4rem;
    }
}
@media (max-width: 760px) and (orientation: portrait) {
    .country-footer {
        padding: 0 0.125rem 0 0.4rem;
        border: 0;
    }
}
@media screen(phone-landscape) {
    .country-toolbar.has-selection {
        grid-template-columns: minmax(0, 1fr) auto auto auto;
    }
    .country-footer {
        padding-block: 0;
    }
    @container country-chooser (max-width: 480px) {
        .has-selection .search-icon {
            display: none;
        }
        .has-selection .country-search .input {
            padding-left: 0.5rem;
        }
    }
}
@container country-chooser (max-width: 340px) {
    .country-footer {
        padding: 0.2rem 0.3rem;
    }
    .bulk-actions .picker-tool {
        padding-inline: 0.42rem;
        font-size: 0.66rem;
    }
}
[data-edit-layout="map"] .country-regions,
[data-edit-layout="map"] .country-footer {
    display: none;
}
</style>
