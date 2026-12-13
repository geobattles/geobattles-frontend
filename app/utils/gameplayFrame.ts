import type { CountryViewport } from "./countryViewport";

// Google Maps uses a 256px Web Mercator world at zoom 0. Fit both axes
// in CSS pixels and take the midpoint in projected space, including across 180°.
export function countryCamera(bounds: CountryViewport, width: number, height: number) {
    const radians = Math.PI / 180;
    const mercator = (latitude: number) => Math.asinh(Math.tan(latitude * radians));
    const north = mercator(bounds.north);
    const south = mercator(bounds.south);
    const span = bounds.east - bounds.west + (bounds.east < bounds.west ? 360 : 0);
    const midpoint = bounds.west + span / 2;
    const center = {
        lat: Math.atan(Math.sinh((north + south) / 2)) / radians,
        lng: midpoint > 180 ? midpoint - 360 : midpoint,
    };
    const padding = 32;
    const scaleX = (width - 2 * padding) / (256 * (span / 360));
    const scaleY = (height - 2 * padding) / (256 * ((north - south) / (2 * Math.PI)));
    const zoom = Math.floor(Math.log2(Math.max(1, Math.min(scaleX, scaleY))));
    return { center, zoom: Math.min(21, zoom) };
}

/** Pure one-shot ownership; no SDK objects, timers or listeners. */
export const createGameplayFrame = () => {
    type Frame = { key: string; bounds: CountryViewport | null; isCurrent: () => boolean };
    let pending: Frame | null = null;
    let appliedKey: string | null = null;
    return {
        request(key: string, bounds: CountryViewport | null, isCurrent: () => boolean) {
            if (!isCurrent() || key === appliedKey) return false;
            pending = { key, bounds, isCurrent };
            return true;
        },
        apply(visible: boolean, frame: (bounds: CountryViewport | null) => void) {
            const current = pending;
            if (!current) return false;
            if (!current.isCurrent()) {
                pending = null;
                return false;
            }
            if (!visible) return false;
            frame(current.bounds);
            if (pending === current) {
                appliedKey = current.key;
                pending = null;
            }
            return true;
        },
        // Cleanup invalidates deferred work, not a healthy same-round camera.
        clear() {
            pending = null;
        },
        reset() {
            pending = null;
            appliedKey = null;
        },
    };
};
