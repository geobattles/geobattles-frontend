import data from "~/assets/country-viewports.json";

/** Public outline only; east < west denotes an antimeridian crossing. */
export type CountryViewport = { north: number; south: number; west: number; east: number };

/** Both cameras require exactly one distinct, supported country. */
function singleCountry(codes: readonly string[] = []) {
    const distinct = [...new Set(codes)];
    const code = distinct[0];
    if (distinct.length !== 1 || !code || !Object.hasOwn(data.countries, code)) return null;
    return code as keyof typeof data.countries;
}

export function getCountryViewport(codes?: readonly string[]): CountryViewport | null {
    const code = singleCountry(codes);
    return code ? { ...data.countries[code] } : null;
}

export function getCountryFlightCenter(codes?: readonly string[]) {
    const code = singleCountry(codes);
    if (!code) return;
    const { west, east, north, south } = data.countries[code];
    const center = data.flightCenters[code];
    const width = ((east - west + 360) % 360) * Math.cos((center.lat * Math.PI) / 180);
    return { code, ...center, span: Math.max(north - south, width) };
}
