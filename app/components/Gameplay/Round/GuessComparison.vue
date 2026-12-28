<template>
    <section class="guess-comparison" aria-label="Compare guesses">
        <div v-if="rivals.length > 1" class="rival-picker" role="group" aria-label="Compare with">
            <button v-for="rival in rivals" :key="rival.id" type="button" :aria-pressed="rival.id === other?.id" @click="selected = rival.id">
                <UiPlayerAvatar :name="rival.name" :color="rival.color" />{{ rival.name }}
            </button>
        </div>
        <p class="comparison-verdict" role="status">{{ verdict }}</p>
        <div class="comparison-body">
            <figure class="guess-radar">
                <svg viewBox="-1.16 -1.16 2.32 2.32" role="img" :aria-label="radarLabel">
                    <circle v-for="ring in rings" :key="ring.km" :r="ring.radius" class="radar-ring" />
                    <path d="M0-1.02V1.02M-1.02 0H1.02" class="radar-axis" />
                    <text v-for="ring in rings" :key="'label-' + ring.km" x="0.03" :y="-ring.radius + 0.075" class="radar-scale">{{ ring.label }}</text>
                    <text y="-1.05" class="radar-north">N</text>
                    <g v-for="mark in marks" :key="mark.id" :class="{ 'is-dimmed': !mark.featured }" :style="{ color: mark.color }">
                        <line v-if="mark.featured" :x2="mark.x" :y2="mark.y" class="radar-line" />
                        <circle :cx="mark.x" :cy="mark.y" :r="mark.featured ? 0.066 : 0.04" class="radar-guess" />
                        <text v-if="mark.featured" :x="mark.x" :y="mark.y + 0.026" class="radar-initial">{{ mark.initial }}</text>
                    </g>
                    <circle r="0.035" class="radar-answer" />
                </svg>
                <figcaption>Answer in the centre. Each ring is ten times farther.</figcaption>
            </figure>
            <table class="comparison-table">
                <thead>
                    <tr>
                        <td></td>
                        <th v-for="side in sides" :key="side.id" scope="col">
                            <UiPlayerAvatar :name="side.name" :color="side.color" /><span>{{ side.id === player.ID ? "You" : side.name }}</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in rows" :key="row.label">
                        <th scope="row">{{ row.label }}</th>
                        <td v-for="(cell, index) in row.cells" :key="index" :class="{ 'is-better': cell.better }">
                            <UiCountryFlag v-if="cell.flag" :code="cell.flag" />{{ cell.text }}<span v-if="cell.better" class="sr-only"> (better)</span>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { Coordinates, ResultData, Results } from "~/types/appTypes";
import { countryDisplayName } from "~/utils/countryDisplayName";
import { RADAR_RINGS, bearingBetween, compassName, radarPoint, radarRadius } from "~/utils/guessInsight";
import { distanceLabel, formatGuessDistance, guessDistance, hasGuess, roundResultPoints } from "~/utils/resultUtils";

const props = defineProps<{ answer: Coordinates; results: Results }>();
const player = usePlayerInfo();
const { getPlayerNameFromID, getPlayerColorByID } = usePlayerLookup();
const selected = ref<string | null>(null);

type Entry = { id: string; name: string; color: string; result: ResultData; bearing?: number };
const entries = computed<Entry[]>(() =>
    Object.entries(props.results)
        .map(([id, result]) => ({
            id,
            result,
            name: getPlayerNameFromID(id),
            color: getPlayerColorByID(id),
            bearing: hasGuess(result) ? bearingBetween(props.answer, result.location) : undefined,
        }))
        .sort((a, b) => guessDistance(a.result) - guessDistance(b.result) || a.name.localeCompare(b.name))
);
const own = computed(() => entries.value.find(({ id }) => id === player.value.ID));
const rivals = computed(() => entries.value.filter(({ id }) => id !== player.value.ID));
const other = computed(() => rivals.value.find(({ id }) => id === selected.value) ?? rivals.value[0]);
const sides = computed(() => [own.value, other.value].filter((side): side is Entry => !!side));

const rings = RADAR_RINGS.map((km) => ({ km, radius: radarRadius(km * 1000), label: `${km.toLocaleString("en")} km` }));
const marks = computed(() =>
    entries.value
        .filter((entry) => entry.bearing !== undefined)
        .map((entry) => ({
            id: entry.id,
            color: entry.color,
            initial: Array.from(entry.name.trim().toUpperCase())[0] ?? "•",
            featured: sides.value.includes(entry),
            ...radarPoint(entry.result.distance, entry.bearing!),
        }))
        // Featured pins draw last so a crowd never covers them.
        .sort((a, b) => Number(a.featured) - Number(b.featured))
);
const place = (side: Entry) => (side.bearing === undefined || side.result.distance < 1 ? "" : `${formatGuessDistance(side.result)} ${compassName(side.bearing)}`);
const radarLabel = computed(() => sides.value.map((side) => `${side.id === player.value.ID ? "You" : side.name}: ${place(side) || "no guess"} of the answer`).join(". "));

const verdict = computed(() => {
    const [mine, theirs] = [own.value, other.value];
    if (!mine || !theirs) return "No one to compare with this round.";
    const [myGuess, theirGuess] = [hasGuess(mine.result), hasGuess(theirs.result)];
    if (!myGuess && !theirGuess) return "Neither of you placed a pin this round.";
    if (!theirGuess) return `${theirs.name} did not place a pin.`;
    if (!myGuess) return `You did not place a pin. ${theirs.name} landed ${formatGuessDistance(theirs.result)} away.`;
    // The difference has to agree with the two rounded distances shown below it.
    const aMetres = mine.result.distance;
    const bMetres = theirs.result.distance;
    const roundedGap = Math.min(aMetres, bMetres) >= 1000 ? Math.abs(Math.round(aMetres / 1000) - Math.round(bMetres / 1000)) * 1000 : 0;
    const gap = roundedGap || Math.abs(aMetres - bMetres);
    const lead = gap < 1 ? "You landed equally close." : `${mine.result.distance < theirs.result.distance ? "You were" : theirs.name + " was"} ${distanceLabel(gap)} closer.`;
    const [a, b] = [compassName(mine.bearing!), compassName(theirs.bearing!)];
    const sameWay = a === b && Math.min(mine.result.distance, theirs.result.distance) > 25_000;
    return sameWay ? `${lead} You both went too far ${a}.` : lead;
});

type Cell = { text: string; better?: boolean; flag?: string };
const rows = computed(() => {
    const compare = (label: string, text: (side: Entry) => string, score?: (side: Entry) => number, flag?: (side: Entry) => string | undefined) => {
        const values = score ? sides.value.map(score) : [];
        const best = Math.max(...values);
        return {
            label,
            cells: sides.value.map(
                (side, index): Cell => ({ text: text(side), flag: flag?.(side), better: values.length === 2 && values[0] !== values[1] && values[index] === best })
            ),
        };
    };
    const table = [
        compare(
            "Distance",
            ({ result }) => (hasGuess(result) ? formatGuessDistance(result) : "No guess"),
            ({ result }) => -guessDistance(result)
        ),
        compare(
            "Round points",
            ({ result }) => roundResultPoints(result).toLocaleString("en"),
            ({ result }) => roundResultPoints(result)
        ),
        compare("Direction", (side) => (side.bearing === undefined || side.result.distance < 1 ? "—" : `Too far ${compassName(side.bearing)}`)),
    ];
    if (sides.value.some(({ result }) => result.cc))
        table.push(
            compare(
                "Pinned",
                ({ result }) => (result.cc ? countryDisplayName(result.cc) : hasGuess(result) ? "Open water" : "—"),
                undefined,
                ({ result }) => result.cc
            )
        );
    return table;
});
</script>

<style scoped>
.guess-comparison {
    display: grid;
    gap: 0.85rem;
    min-width: 0;
}
.rival-picker {
    display: flex;
    gap: 0.4rem;
    overflow-x: auto;
    padding-block: 3px;
    scrollbar-width: none;
}
.rival-picker button {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 0.4rem;
    min-height: 44px;
    padding-inline: 0.7rem 0.95rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    font-size: 0.83rem;
    font-weight: 720;
    --player-avatar-size: 1.3rem;
}
.rival-picker [aria-pressed="true"] {
    border-color: var(--gb-accent);
    background: #bcfb6415;
    color: var(--gb-accent);
}
.comparison-verdict {
    font-size: 1.05rem;
    font-weight: 760;
    letter-spacing: -0.02em;
    line-height: 1.35;
    overflow-wrap: anywhere;
}
.comparison-body {
    display: grid;
    grid-template-columns: minmax(0, 0.78fr) minmax(0, 1fr);
    align-items: center;
    gap: 1rem 1.4rem;
}
.guess-radar {
    margin: 0;
    text-align: center;
}
.guess-radar svg {
    display: block;
    width: 100%;
    max-width: 17rem;
    margin-inline: auto;
}
.guess-radar figcaption {
    color: var(--gb-muted);
    font-size: 0.75rem;
}
.radar-ring {
    fill: #bddff508;
    stroke: var(--gb-menu-border);
    stroke-width: 0.008;
}
.radar-axis {
    stroke: #bddff526;
    stroke-width: 0.006;
}
.radar-scale {
    fill: var(--gb-muted);
    font-size: 0.066px;
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--gb-surface);
    stroke-width: 0.03;
}
.radar-north {
    fill: var(--gb-text);
    font-size: 0.1px;
    font-weight: 800;
    text-anchor: middle;
}
.radar-line {
    stroke: currentColor;
    stroke-width: 0.018;
    stroke-dasharray: 0.04 0.03;
}
.radar-guess {
    fill: currentColor;
    stroke: var(--gb-bg);
    stroke-width: 0.015;
}
.radar-initial {
    fill: #061624;
    font-size: 0.078px;
    font-weight: 850;
    text-anchor: middle;
}
.radar-answer {
    fill: var(--gb-bg);
    stroke: var(--gb-gold);
    stroke-width: 0.026;
}
.is-dimmed {
    opacity: 0.5;
}
.comparison-table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 0.88rem;
    font-variant-numeric: tabular-nums;
}
.comparison-table :is(th, td) {
    padding: 0.62rem 0.4rem;
    text-align: start;
    vertical-align: middle;
    overflow-wrap: break-word;
    hyphens: auto;
}
.comparison-table thead th:first-child {
    width: 27%;
}
.comparison-table tbody tr {
    border-top: 1px solid var(--gb-menu-border);
}
.comparison-table tbody th {
    color: var(--gb-muted);
    font-size: 0.78rem;
    font-weight: 620;
}
.comparison-table td {
    font-weight: 740;
}
.comparison-table thead th {
    --player-avatar-size: 1.25rem;
    font-weight: 780;
}
.comparison-table thead th span:last-child {
    margin-inline-start: 0.35rem;
}
.comparison-table .country-flag {
    --flag-scale: 0.62;
    margin-inline-end: 0.4rem;
}
.is-better {
    color: var(--gb-accent);
}
/* Short phones: rivals, radar and table share one row under the title. */
@media screen(phone-landscape) {
    .guess-comparison {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: 0.2rem 0.75rem;
    }
    .guess-comparison:has(.rival-picker) {
        grid-template-columns: fit-content(26%) minmax(0, 1fr);
    }
    .rival-picker {
        flex-direction: column;
        grid-row: 1 / -1;
        gap: 0.25rem;
        max-height: calc(var(--dialog-height, 100dvh) - 3.65rem);
        scrollbar-width: thin;
        padding: 2px;
        overflow: hidden auto;
        overscroll-behavior: contain;
    }
    .rival-picker button {
        min-width: 0;
        padding-inline: 0.55rem 0.7rem;
        font-size: 0.78rem;
        text-align: start;
        overflow-wrap: anywhere;
    }
    .comparison-verdict {
        font-size: 0.95rem;
        line-height: 1.25;
    }
    .comparison-body {
        grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr);
        gap: 0.75rem;
    }
    .guess-radar svg {
        max-width: min(17rem, calc(var(--dialog-height, 100dvh) - 6rem));
    }
    .guess-radar figcaption {
        @apply sr-only;
    }
    .radar-scale {
        font-size: 0.115px;
    }
    .comparison-table {
        font-size: 0.82rem;
    }
    .comparison-table :is(th, td) {
        padding: 0.4rem 0.25rem;
    }
    .comparison-table tbody th {
        font-size: 0.72rem;
    }
}
@media (orientation: portrait) and (max-width: 560px) {
    .guess-comparison,
    .comparison-body {
        gap: 0.4rem;
    }
    .comparison-table :is(th, td) {
        padding: 0.36rem 0.2rem;
    }
    .radar-scale {
        font-size: 0.12px;
    }
    .comparison-body {
        grid-template-columns: minmax(0, 1fr);
    }
    .guess-radar svg {
        max-width: min(15rem, 33dvh);
    }
}
</style>
