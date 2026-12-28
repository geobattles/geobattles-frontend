<template>
    <div class="region-gallery" :class="{ 'is-compact': continentsOnly }">
        <div v-if="!continentsOnly" class="map-catalog-tools">
            <input
                :value="query"
                type="search"
                class="input"
                aria-label="Search maps or regions"
                placeholder="Search maps…"
                autocomplete="off"
                autocorrect="off"
                autocapitalize="off"
                spellcheck="false"
                enterkeyhint="search"
                @input="query = ($event.target as HTMLInputElement).value"
            />
            <select v-model="sort" class="input" aria-label="Sort maps">
                <option value="featured">Featured</option>
                <option value="name">Name</option>
                <option value="countries">Country count</option>
            </select>
        </div>
        <div class="continent-options" role="group" :aria-label="continentsOnly ? 'Continent' : 'Map presets'">
            <button
                v-for="preset in presets"
                :key="preset.id"
                type="button"
                :aria-label="preset.id === 'world' || preset.id === 'custom' ? preset.name + ' map' : preset.name"
                :aria-pressed="isSelected(preset.id, preset.codes)"
                :disabled="preset.id !== 'custom' && !preset.codes.length"
                @click="emit('choose', preset.id)"
            >
                <img v-if="continentArtwork[preset.id]" class="continent-art" :src="continentArtwork[preset.id]" alt="" width="320" height="180" loading="lazy" decoding="async" />
                <span v-else class="continent-art preset-emblem" :class="'preset-' + preset.id" aria-hidden="true">
                    <img v-if="preset.id === 'world'" src="/images/emerald-world.webp" alt="" width="160" height="160" />
                    <UiIcon v-else :name="preset.id === 'custom' ? 'plus' : 'globe'" />
                </span>
                <span class="continent-info"
                    ><strong>{{ preset.name }}</strong
                    ><span class="continent-count">{{ preset.id === "custom" ? "Select specific countries" : preset.codes.length + " countries" }}</span></span
                >
                <UiIcon v-if="isSelected(preset.id, preset.codes)" class="continent-check" name="check" />
            </button>
            <p v-if="!presets.length" class="preset-empty">No maps match your search.</p>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { CountryCatalog } from "~/types/regions";
import { continentArtwork } from "~/utils/regionArtwork";

const props = defineProps<{ catalog: CountryCatalog; continentsOnly: boolean; isSelected: (id: string, codes: string[]) => boolean }>();
const emit = defineEmits<{ choose: [id: string] }>();
const query = defineModel<string>("query", { required: true });
const sort = defineModel<"featured" | "name" | "countries">("sort", { required: true });

const continents = computed(() => {
    const featured = Object.keys(continentArtwork);
    const rank = (id: string) => (featured.includes(id) ? featured.indexOf(id) : featured.length);
    return [...props.catalog.continents].sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
});
const presets = computed(() => {
    if (props.continentsOnly) return continents.value;
    const text = query.value.trim().toLowerCase();
    const world = { id: "world", name: "World", codes: props.catalog.countries.map((country) => country.code) };
    const matches = [world, ...continents.value, { id: "custom", name: "Custom", codes: [] }].filter((preset) => preset.name.toLowerCase().includes(text));
    if (sort.value === "name") matches.sort((a, b) => a.name.localeCompare(b.name));
    if (sort.value === "countries") matches.sort((a, b) => b.codes.length - a.codes.length || a.name.localeCompare(b.name));
    return matches;
});
</script>

<style scoped>
.region-gallery {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: inherit;
}
.map-catalog-tools {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr) minmax(6.2rem, 8.8rem);
    gap: 0.34rem;
}
.map-catalog-tools .input {
    min-width: 0;
    height: 44px;
    padding: 0.2rem 0.55rem;
    border-color: var(--gb-menu-border);
    border-radius: 0.62rem;
    font-size: 1rem;
}
.continent-options {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.35rem;
}
.continent-options button {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0.1rem;
    min-width: 0;
    min-height: 44px;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--gb-menu-border);
    border-radius: 10px;
    background: var(--gb-surface);
    color: var(--gb-text);
    text-align: left;
    font-size: 0.85rem;
    line-height: 1.2;
}
.continent-options button[aria-pressed="true"] {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
    color: var(--gb-accent);
    box-shadow: inset 0 0 0 1px var(--gb-accent);
}
.continent-options button:enabled:hover {
    border-color: var(--gb-line);
    background: var(--gb-raised);
}
.continent-options button:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: 2px;
}
.continent-art {
    display: block;
    width: 100%;
    height: clamp(3rem, 10dvh, 6.25rem);
    object-fit: cover;
}
.preset-emblem {
    display: grid;
    place-items: center;
    background: var(--gb-surface);
}
.preset-emblem img {
    width: clamp(2.4rem, 9dvh, 5.3rem);
    max-width: 100%;
    height: auto;
}
.preset-custom .ui-icon {
    width: 2rem;
    height: 2rem;
    padding: 0.3rem;
    border: 1px dashed #baf89488;
    border-radius: 9px;
    color: #d9ffa0;
}
.preset-empty {
    grid-column: 1 / -1;
    color: var(--gb-muted);
}
.continent-info {
    display: grid;
    gap: 0.2rem;
    padding: 0.38rem 0.5rem;
}
.continent-count {
    color: var(--gb-muted);
    font-size: 0.7rem;
    font-variant-numeric: tabular-nums;
}
.continent-check {
    position: absolute;
    top: 0.35rem;
    right: 0.35rem;
    padding: 2px;
    border-radius: 50%;
    background: #b8f978;
    color: #082e2c;
}
@container region-picker (min-width: 630px) {
    .continent-options {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }
}
@container region-picker (max-width: 450px) {
    .map-catalog-tools {
        grid-template-columns: minmax(0, 1fr) 7.25rem;
    }
}
/* Phones: the cards scroll inside the gallery and their names lie over the artwork. */
@media screen(settings-column), screen(phone-landscape) {
    .region-gallery {
        flex: 1 1 0;
        min-height: 0;
    }
    .continent-options {
        flex: 1 1 0;
        min-height: 0;
        align-content: start;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--gb-line) transparent;
    }
    .continent-options button {
        justify-content: flex-end;
        width: 100%;
    }
    .continent-options button:focus-visible {
        outline-offset: -2px;
    }
    .continent-options button[aria-pressed="true"]:not(:focus-visible) {
        outline: 2px solid var(--gb-accent);
        outline-offset: -2px;
    }
    .continent-art {
        position: absolute;
        inset: 0;
        height: 100%;
    }
    .preset-emblem {
        padding-bottom: 1.15rem;
    }
    .preset-emblem img {
        width: auto;
        height: 100%;
        min-height: 0;
    }
    .continent-info {
        position: relative;
        width: 100%;
        padding: 0.8rem 0.35rem 0.25rem;
        gap: 0;
        background: linear-gradient(transparent, #031422ed 65%);
        text-shadow: 0 1px 3px #000;
    }
}
@media (max-width: 760px) and (orientation: portrait) {
    .continent-options {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-auto-rows: clamp(5.25rem, calc(25% - 0.28rem), 9.5rem);
        gap: 0.375rem;
    }
    .is-compact,
    .is-compact .continent-options {
        flex: none;
    }
    .is-compact .continent-options {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        grid-auto-rows: clamp(4.25rem, 12dvh, 6.5rem);
    }
    .continent-options button {
        font-size: 0.8125rem;
    }
    .preset-emblem {
        padding-bottom: 1.9rem;
    }
    .continent-info {
        padding-inline: 0.5rem;
    }
    .continent-count {
        color: #d5e3ee;
    }
    @container region-picker (max-width: 330px) {
        .preset-custom .ui-icon {
            display: none;
        }
    }
}
@media screen(phone-landscape) {
    .map-catalog-tools {
        grid-template-columns: minmax(0, 1fr) 9rem;
    }
    .map-catalog-tools select.input {
        font-size: 0.875rem;
    }
    /* Rows share the height, so every map is visible without a gap below. */
    .continent-options {
        grid-template-columns: repeat(4, minmax(0, 1fr));
        grid-auto-rows: max(3.5rem, calc(50% - 2px));
        gap: 4px;
        padding: 2px;
    }
    .is-compact .continent-options {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-auto-rows: max(3.5rem, calc((100% - 8px) / 3));
    }
    .continent-options button {
        font-size: 0.74rem;
        border-radius: 8px;
    }
    .continent-count {
        display: none;
    }
    @container region-picker (max-width: 450px) {
        .continent-options {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            grid-auto-rows: max(3.5rem, calc((100% - 8px) / 3));
        }
        /* A cut-off row shows that one column scrolls. */
        .is-compact .continent-options {
            grid-template-columns: minmax(0, 1fr);
            grid-auto-rows: max(3.25rem, calc(100% / 3.5));
        }
    }
}
[data-edit-layout="map"] .map-catalog-tools {
    grid-template-columns: minmax(0, 1fr);
}
[data-edit-layout="map"] .map-catalog-tools select {
    display: none;
}
</style>
