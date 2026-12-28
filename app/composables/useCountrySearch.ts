import type { CountryCatalog } from "~/types/regions";
import { countryDisplayName } from "~/utils/countryDisplayName";

export interface CountryRow {
    code: string;
    name: string;
    flag?: { backgroundPosition: string };
}

export type CountrySort = "name" | "code";

function normalize(value: string) {
    return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function useCountrySearch(options: { catalog: () => CountryCatalog; selected: () => Set<string>; single: () => boolean }) {
    const { getFlag } = useCountryFlags();
    const search = ref("");
    const continent = ref("");
    const selectedOnly = ref(false);
    const sortBy = ref<CountrySort>("name");

    const countries = computed(() =>
        options
            .catalog()
            .countries.map((country) => {
                const name = countryDisplayName(country.code, country.name);
                const sprite = getFlag(country.code);
                return {
                    code: country.code,
                    continent: country.continent,
                    name,
                    searchText: normalize([name, country.name, country.code].join(" ")),
                    flag: sprite ? { backgroundPosition: `${sprite.x}px ${sprite.y}px` } : undefined,
                };
            })
            .sort((a, b) => a.name.localeCompare(b.name, "en") || a.code.localeCompare(b.code))
    );
    const results = computed(() => {
        const query = normalize(search.value);
        const matches = countries.value.filter(
            (country) =>
                (!continent.value || country.continent === continent.value) &&
                (options.single() || !selectedOnly.value || options.selected().has(country.code)) &&
                country.searchText.includes(query)
        );
        if (sortBy.value === "code") return matches.sort((a, b) => a.code.localeCompare(b.code));
        // "SE" should offer Sweden before the names that contain those letters.
        const exactCode = query.length === 2 ? matches.findIndex((country) => country.code.toLowerCase() === query) : -1;
        if (exactCode > 0) matches.unshift(...matches.splice(exactCode, 1));
        return matches;
    });

    return { search, continent, selectedOnly, sortBy, countries, results };
}
