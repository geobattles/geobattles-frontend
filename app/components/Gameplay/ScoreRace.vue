<script setup lang="ts">
import type { Results } from "~/types/appTypes";
import { roundResultPoints, type RankedResult } from "~/utils/resultUtils";

const props = defineProps<{ rankings: RankedResult[]; rounds: Record<number, Results>; count: number }>();
const { getPlayerNameFromID, getPlayerColorByID } = usePlayerLookup();
const selected = ref(props.count);
const round = computed(() => Math.min(props.count, Math.max(1, selected.value)));
const x = (n: number) => (100 * n) / props.count;

// Only draw verified histories. An incomplete recovery snapshot, or a match
// ended mid-round, must never invent a lead change or invent a zero score.
const race = computed(() => {
    if (props.count < 2 || props.rankings.length < 2 || Object.keys(props.rounds).length < props.count) return;
    const series = props.rankings.map(({ id }) => ({ id, color: getPlayerColorByID(id), name: getPlayerNameFromID(id), values: [0] }));
    let low = 0;
    let high = 0;
    for (let i = 1; i <= props.count; i++) {
        const archive = props.rounds[i];
        if (!archive) return;
        for (const line of series) {
            const result = archive[line.id];
            const total = line.values[i - 1]! + (result ? roundResultPoints(result) : 0);
            line.values.push(total);
            low = Math.min(low, total);
            high = Math.max(high, total);
        }
    }
    if (low === high || series.some((line, i) => line.values.at(-1) !== props.rankings[i]!.score)) return;
    const y = (score: number) => 94 - ((score - low) / (high - low)) * 88;
    const data = series.map((line) => ({
        ...line,
        points: line.values.map((total, i) => x(i) + "," + y(total)).join(" "),
    }));
    return { data, y };
});
const standings = computed(() => race.value?.data.map(({ name, color, values }) => ({ name, color, total: values[round.value]! })).sort((a, b) => b.total - a.total) ?? []);
const leader = computed(() => standings.value[0]);
const gap = computed(() => (leader.value?.total ?? 0) - (standings.value[1]?.total ?? 0));
const details = computed(() => standings.value.map(({ name, total }) => name + " " + total.toLocaleString()).join(", "));
const ticks = computed(() => {
    const interval = Math.ceil(props.count / 6);
    return Array.from({ length: props.count + 1 }, (_, n) => n).filter((n) => n === 0 || (props.count - n) % interval === 0);
});
function inspect(event: PointerEvent) {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    selected.value = Math.max(1, Math.min(props.count, Math.round(((event.clientX - rect.left) * props.count) / rect.width)));
}
</script>

<template>
    <div v-if="race && leader" class="race-space">
        <section class="race" aria-label="Score progression">
            <header>
                <h3>Score progression</h3>
                <div class="controls">
                    <button type="button" aria-label="Previous round scores" :disabled="round === 1" @click="selected = round - 1"><UiIcon name="arrow" /></button>
                    <span>Round {{ round }}</span>
                    <button type="button" aria-label="Next round scores" :disabled="round === count" @click="selected = round + 1"><UiIcon name="arrow" /></button>
                </div>
            </header>
            <p aria-live="polite" aria-atomic="true">
                <template v-if="gap"
                    ><i :style="{ background: leader.color }" /><strong>{{ leader.name }}</strong> leads by {{ gap.toLocaleString() }} pts</template
                >
                <template v-else>Tied for first at {{ leader.total.toLocaleString() }} pts</template>
                <span class="sr-only">After round {{ round }}. {{ details }}</span>
            </p>
            <div class="chart" aria-hidden="true" @pointerdown="inspect">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                    <line v-for="tick in ticks" :key="tick" :x1="x(tick)" :x2="x(tick)" y1="0" y2="100" />
                    <line x1="0" x2="100" :y1="race.y(0)" :y2="race.y(0)" />
                    <line :x1="x(round)" :x2="x(round)" y1="0" y2="100" class="cursor" />
                    <polyline v-for="line in race.data" :key="line.id" :points="line.points" :stroke="line.color" />
                </svg>
                <i v-for="line in race.data" :key="line.id" :style="{ left: x(round) + '%', top: race.y(line.values[round]!) + '%', background: line.color }" />
                <span v-for="tick in ticks" :key="tick" :class="{ active: tick === round }" :style="{ left: x(tick) + '%' }">{{ tick ? "R" + tick : "Start" }}</span>
            </div>
        </section>
    </div>
</template>

<style scoped>
/* This space collapses first. A large roster always gets priority. */
.race-space {
    flex: 1;
    min-height: 0;
    container: race / size;
}
.race {
    display: none;
}
@container race (min-height: 146px) and (min-width: 290px) {
    .race {
        display: grid;
        grid-template-rows: auto auto 1fr;
        height: min(100%, 19rem);
        margin: 0;
        padding: clamp(0.24rem, 4cqh, 1.3rem) 0.35rem 0;
        font-size: clamp(0.77rem, 2cqw, 0.96rem);
    }
}
header,
.controls,
p,
button {
    display: flex;
    align-items: center;
}
header {
    justify-content: space-between;
}
h3 {
    font-weight: 780;
    letter-spacing: -0.02em;
    font-size: 1.04em;
}
.controls {
    font-variant-numeric: tabular-nums;
    font-weight: 720;
}
button {
    border-radius: 50%;
    width: 44px;
    height: 44px;
    justify-content: center;
}
button:enabled:hover {
    color: var(--gb-accent);
    background: var(--gb-raised);
}
button:first-child {
    transform: rotate(180deg);
}
button:disabled {
    opacity: 0.33;
}
p {
    color: var(--gb-muted);
    font-weight: 580;
    gap: 0.32rem;
    white-space: nowrap;
    min-width: 0;
}
strong {
    color: var(--gb-text);
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
}
i {
    flex: none;
    display: block;
    width: 0.68rem;
    height: 0.68rem;
    border-radius: 50%;
    border: 1.5px solid var(--gb-bg);
}
.chart {
    position: relative;
    margin: clamp(0.28rem, 4cqh, 1rem) 1.35rem 1.4rem;
    cursor: crosshair;
}
.chart svg {
    width: 100%;
    height: 100%;
    position: absolute;
    inset: 0;
    overflow: visible;
}
line,
polyline {
    vector-effect: non-scaling-stroke;
}
line {
    stroke: var(--gb-menu-border);
    stroke-width: 1;
}
.cursor {
    stroke: var(--gb-muted);
    stroke-dasharray: 3 4;
}
polyline {
    fill: none;
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.chart i,
.chart span {
    position: absolute;
    translate: -50% -50%;
    pointer-events: none;
}
.chart span {
    top: calc(100% + 0.8rem);
    color: var(--gb-muted);
    font-size: 0.84em;
    font-weight: 680;
}
.chart span.active {
    color: var(--gb-text);
}
@media (prefers-reduced-motion: no-preference) {
    .chart {
        animation: trace 1.1s cubic-bezier(0.25, 0.68, 0.3, 1) 0.18s both;
    }
    @keyframes trace {
        from {
            clip-path: inset(-1rem 100% -2rem -2rem);
        }
        to {
            clip-path: inset(-1rem -2rem -2rem -2rem);
        }
    }
}
</style>
