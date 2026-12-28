import type { RegionPickerMode } from "~/types/regions";
import { continentArtwork } from "~/utils/regionArtwork";

// What the next match looks like, described for the waiting room, the rematch panel
// and the rules dialog. The server's lobby settings stay the only source.
export function useMatchSetup({ shortRules = false } = {}) {
    const lobby = useLobbyStore();
    const { catalog, fetchCountryCatalog } = useCountryCatalog();
    const { getFlag } = useCountryFlags();
    const conf = computed(() => lobby.lobbySettings?.conf);
    const worldCodes = computed(() => catalog.value?.countries.map((country) => country.code) ?? []);
    const codes = computed(() => (conf.value?.ccList.length ? [...new Set(conf.value.ccList)] : worldCodes.value));
    const coverage = computed<RegionPickerMode>(() => {
        if (!conf.value?.ccList.length || sameCountries(codes.value, worldCodes.value)) return "world";
        return codes.value.length === 1 ? "country" : "custom";
    });
    const region = computed(() => {
        const picked = conf.value?.ccList ?? [];
        if (picked.length === 1) return countryDisplayName(picked[0]!, getFlag(picked[0]!)?.name);
        if (picked.length && !catalog.value) return `${codes.value.length} countries`;
        return regionLabel(picked, catalog.value);
    });
    const artwork = computed(() => {
        if (coverage.value !== "custom") return undefined;
        const continent = catalog.value?.continents.find((entry) => sameCountries(codes.value, entry.codes));
        return continent ? continentArtwork[continent.id] : undefined;
    });
    const modeLabel = computed(() => (conf.value?.mode === 1 ? "Battle Royale" : "Country Battle"));
    const rules = computed(() => {
        const { dynLives, placeBonus, powerups } = conf.value ?? {};
        return [dynLives && "Dyn. lives", placeBonus && "Bonus", powerups?.[0] && (shortRules ? "×2" : "Double score"), powerups?.[1] && "Duel"].filter(
            (rule): rule is string => !!rule
        );
    });
    onMounted(() => {
        void fetchCountryCatalog().catch(() => {
            /* Existing settings remain readable while the catalog is unavailable. */
        });
    });
    return { conf, codes, coverage, region, artwork, modeLabel, rules };
}
