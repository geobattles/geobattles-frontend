// generate-region-map emits absolute M/L/Z paths with even-odd fill.
// Share the decoder between the offline camera generator and the flight.
export function countryRings(paths: { d: string }[]): [number, number][][] {
    return paths.flatMap(({ d }) =>
        d
            .split("Z")
            .filter(Boolean)
            .map((path) =>
                path
                    .slice(1)
                    .split("L")
                    .map((pair) => {
                        const comma = pair.indexOf(",");
                        return [Number(pair.slice(0, comma)), Number(pair.slice(comma + 1))] as [number, number];
                    })
            )
    );
}
