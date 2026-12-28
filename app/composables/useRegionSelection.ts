import type { CountryCatalog, RegionPickerMode } from "~/types/regions";
import { countryDisplayName } from "~/utils/countryDisplayName";

interface RegionSelectionOptions {
    catalog: () => CountryCatalog;
    disabled: () => boolean;
    /** Expanded supported codes. Empty is an invalid Custom selection, never World. */
    codes: Ref<string[]>;
}

export function useRegionSelection({ catalog, disabled, codes }: RegionSelectionOptions) {
    const availableCodes = computed(() => catalog().countries.map((country) => country.code));
    const available = computed(() => new Set(availableCodes.value));
    const selected = computed(() => new Set(codes.value));
    const selectedCount = computed(() => availableCodes.value.filter((code) => selected.value.has(code)).length);
    const isWorld = computed(() => matches(availableCodes.value));
    const selectedContinent = computed(() => catalog().continents.find((continent) => matches(continent.codes)));
    const singleCountry = computed(() => (selected.value.size === 1 ? catalog().countries.find((country) => selected.value.has(country.code)) : undefined));
    const mode = ref<RegionPickerMode>(inferMode());
    // The gallery lists every preset. The other modes narrow it down or list countries.
    const browseAll = ref(mode.value === "world" || mode.value === "continents");
    const choosesCountries = computed(() => !browseAll.value && (mode.value === "country" || mode.value === "custom"));
    const title = computed(() => {
        if (!selectedCount.value) return "No countries selected";
        if (mode.value === "custom") return "Custom selection";
        if (isWorld.value) return "World";
        return selectedContinent.value?.name || (singleCountry.value && countryDisplayName(singleCountry.value.code, singleCountry.value.name)) || "Custom selection";
    });
    let explicitlyEditing = false;
    let customDraft: string[] | undefined;

    function matches(group: string[]) {
        return group.length > 0 && selected.value.size === group.length && group.every((code) => selected.value.has(code));
    }

    function inferMode(): RegionPickerMode {
        if (isWorld.value) return "world";
        if (selectedContinent.value) return "continents";
        if (singleCountry.value) return "country";
        return "custom";
    }

    function select(group: Iterable<string>) {
        const next = new Set(group);
        codes.value = availableCodes.value.filter((code) => next.has(code));
    }

    function isPresetSelected(id: string, group: string[]) {
        return id === "custom" ? mode.value === "custom" && selectedCount.value > 0 && !isWorld.value && !selectedContinent.value : matches(group);
    }

    function choosePreset(id: string) {
        if (id === "world") chooseMode("world", true);
        else if (id === "custom") chooseMode("custom");
        else chooseContinent(id);
    }

    function chooseMode(next: RegionPickerMode, keepGallery = false) {
        if (disabled() || !availableCodes.value.length) return;
        browseAll.value = keepGallery;
        if (next === mode.value) return;
        if (mode.value === "custom") customDraft = [...codes.value];
        explicitlyEditing = true;
        mode.value = next;
        // Opening a chooser keeps the current selection. World is the only mode
        // that selects immediately.
        if (next === "world") codes.value = [...availableCodes.value];
        if (next === "custom" && customDraft) codes.value = customDraft.filter((code) => available.value.has(code));
    }

    function chooseContinent(id: string) {
        if (disabled()) return;
        const continent = catalog().continents.find((item) => item.id === id);
        if (!continent?.codes.length) return;
        chooseMode("continents", browseAll.value);
        codes.value = continent.codes.filter((code) => available.value.has(code));
    }

    function chooseCountry(code: string) {
        if (disabled() || !available.value.has(code)) return;
        explicitlyEditing = true;
        mode.value = "country";
        codes.value = [code];
    }

    function chooseFromList(next: string[]) {
        if (disabled()) return;
        if (mode.value === "country") {
            if (next[0]) chooseCountry(next[0]);
            return;
        }
        // Keep explicit Custom even when its next edit selects one or all countries.
        explicitlyEditing = true;
        select(next);
    }

    function chooseOnMap(code: string) {
        if (disabled()) return;
        const country = catalog().countries.find((item) => item.code === code);
        if (!country) return;
        explicitlyEditing = true;
        if (mode.value === "continents") {
            chooseContinent(country.continent);
        } else if (mode.value === "world" || mode.value === "country") {
            chooseCountry(code);
        } else {
            const next = new Set(codes.value);
            if (!next.delete(code)) next.add(code);
            select(next);
        }
    }

    watch(
        [catalog, codes],
        () => {
            // The catalog or lobby may arrive after setup. Never re-infer a mode
            // the host has opened.
            if (!explicitlyEditing) mode.value = inferMode();
        },
        { deep: true }
    );

    return {
        mode,
        browseAll,
        availableCodes,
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
    };
}
