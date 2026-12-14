import type { CountryCatalog, RegionGeometry } from "~/types/regions";

// The lobby preview and single-country flights share the same lazy asset.
export const useRegionGeometry = () => {
    const app = useNuxtApp();
    const geometry = useState("region-geometry", () => shallowRef<RegionGeometry | null>(null));

    async function load() {
        const { default: url } = await import("~/assets/region-map.json?url");
        const data = await $fetch<RegionGeometry>(url, { responseType: "json", timeout: 15_000, retry: 0 });
        if (!Array.isArray(data?.countries) || !Array.isArray(data.land) || !(data.width > 0 && data.height > 0)) throw new Error("Invalid map outlines");
        geometry.value = data;
    }

    async function fetchGeometry() {
        if (!geometry.value) await app.runWithContext(() => callOnce("region-geometry", load));
        if (!geometry.value) throw new Error("Map outlines unavailable");
        return geometry.value;
    }

    return { geometry, fetchGeometry };
};

export const useCountryCatalog = () => {
    const app = useNuxtApp();
    const catalog = useState("country_catalog", () => shallowRef<CountryCatalog | null>(null));
    const endpoint = useRuntimeConfig().public.BACKEND_HOST;

    async function load() {
        const response = await fetch(`${endpoint}/countryCatalog`, { signal: AbortSignal.timeout(10_000) });
        if (!response.ok) throw new Error("Country catalog is unavailable");
        const value: CountryCatalog = await response.json();
        if (!validCatalog(value)) throw new Error("Country catalog is invalid");
        catalog.value = value;
    }

    async function fetchCountryCatalog() {
        // The waiting room and editor can mount together. Share their request
        // within this Nuxt app, but allow another attempt after a failure.
        if (!catalog.value) await app.runWithContext(() => callOnce("country_catalog", load));
        if (!catalog.value) throw new Error("Country catalog is unavailable");
        return catalog.value;
    }

    return { catalog, fetchCountryCatalog };
};

function validCatalog(value: CountryCatalog): boolean {
    if (!value || !Array.isArray(value.countries) || !value.countries.length || value.countries.length > 300 || !Array.isArray(value.continents) || !value.scoring) return false;
    const { worldSpanKm, worldHalfKm, minimumHalfKm, perfectMeters } = value.scoring;
    if (![worldSpanKm, worldHalfKm, minimumHalfKm, perfectMeters].every((number) => typeof number === "number" && Number.isFinite(number) && number > 0)) return false;
    if (worldSpanKm > 21000 || minimumHalfKm > worldHalfKm || perfectMeters !== 100) return false;
    const membership = new Map<string, string>();
    for (const country of value.countries) {
        if (
            !country ||
            typeof country.code !== "string" ||
            !/^[A-Z]{2}$/.test(country.code) ||
            membership.has(country.code) ||
            typeof country.name !== "string" ||
            !country.name.trim()
        )
            return false;
        if (
            !country.center ||
            !Number.isFinite(country.center.lat) ||
            Math.abs(country.center.lat) > 90 ||
            !Number.isFinite(country.center.lng) ||
            Math.abs(country.center.lng) > 180
        )
            return false;
        if (!Number.isFinite(country.spanKm) || country.spanKm <= 0 || country.spanKm > worldSpanKm) return false;
        membership.set(country.code, country.continent);
    }
    const grouped = new Set<string>();
    const ids = new Set<string>();
    for (const continent of value.continents) {
        if (
            !continent ||
            !["AF", "AS", "EU", "NA", "OC", "SA"].includes(continent.id) ||
            ids.has(continent.id) ||
            typeof continent.name !== "string" ||
            !continent.name.trim() ||
            !Array.isArray(continent.codes) ||
            !continent.codes.length
        )
            return false;
        ids.add(continent.id);
        for (const code of continent.codes) {
            if (grouped.has(code) || membership.get(code) !== continent.id) return false;
            grouped.add(code);
        }
    }
    return grouped.size === membership.size;
}
