<template>
    <article id="match-debrief" class="match-debrief" aria-labelledby="debrief-title" tabindex="-1">
        <header class="debrief-heading">
            <h2 id="debrief-title">
                {{ journalDate(match.completedAt) }}<span>{{ journalTime(match.completedAt) }}</span>
            </h2>
            <p class="match-mode">Battle Royale · {{ match.rounds.length }} {{ match.rounds.length === 1 ? "round" : "rounds" }}</p>
        </header>
        <dl class="match-totals">
            <div>
                <dt>Match score</dt>
                <dd data-testid="journal-debrief-match-score">{{ journalNumber(match.totalScore) }} <small>pts</small></dd>
            </div>
            <div>
                <dt>Final place</dt>
                <dd>
                    {{ match.rank }} <small>/ {{ match.participants }}</small>
                </dd>
            </div>
            <div>
                <dt>Guesses made</dt>
                <dd>{{ totalAttempts }}</dd>
            </div>
        </dl>
        <section class="score-overview" aria-labelledby="score-overview-title">
            <div class="chart-heading">
                <h3 id="score-overview-title">Round scores</h3>
                <span>Includes bonuses and penalties</span>
            </div>
            <svg class="score-chart" viewBox="0 12 640 72" preserveAspectRatio="none" role="img" :aria-label="scoreDescription">
                <path d="M0 48H640" stroke="var(--gb-line)" stroke-width="1" />
                <g v-for="(round, index) in match.rounds" :key="round.round">
                    <rect
                        v-if="!round.missed"
                        :x="(index + 0.5) * chartStep - barWidth / 2"
                        :y="round.score >= 0 ? 48 - barHeight(round.score) : 48"
                        :width="barWidth"
                        :height="Math.max(1, barHeight(round.score))"
                        :fill="round.score < 0 ? 'var(--gb-coral)' : 'var(--gb-accent)'"
                        :opacity="round.round === selectedRound ? 1 : 0.55"
                        rx="2"
                    >
                        <title>Round {{ round.round }}: {{ journalNumber(round.score) }} points</title>
                    </rect>
                </g>
            </svg>
            <div v-if="match.rounds.length <= 16" class="chart-labels" aria-hidden="true">
                <span v-for="round in match.rounds" :key="round.round" :class="{ 'active-label': round.round === selectedRound }">{{ round.round }}</span>
            </div>
        </section>
        <div class="round-picker" role="group" aria-label="Choose a round to review">
            <button
                v-for="round in match.rounds"
                :key="round.round"
                type="button"
                :aria-pressed="round.round === selectedRound"
                aria-controls="round-debrief"
                @click="selectRound(round.round)"
            >
                <span>Round {{ String(round.round).padStart(2, "0") }}</span
                ><small>{{ round.missed ? "Missed round" : journalDistance(round.distanceMeters) }}</small>
            </button>
        </div>
        <section v-if="activeRound" id="round-debrief" class="round-detail" aria-labelledby="round-title">
            <div class="round-heading">
                <h3 id="round-title">Round {{ String(activeRound.round).padStart(2, "0") }}</h3>
                <div class="round-distance">
                    <strong>{{ activeRound.missed ? "Missed round" : journalDistance(activeRound.distanceMeters) }}</strong
                    ><span v-if="!activeRound.missed">{{
                        activeRound.bestAttempt === null ? "Round ended without a guess" : `Closest: attempt ${activeRound.bestAttempt} of ${activeRound.attempts.length}`
                    }}</span>
                </div>
            </div>
            <RoundTrace :round="activeRound" :active-attempt="activeAttempt" />
            <div class="answer-location">
                <span>Answer coordinates</span><strong>{{ journalCoordinates(activeRound.answer) }}</strong>
            </div>
            <div v-if="activeRound.attempts.length" class="attempt-table-wrap" role="region" aria-label="Guess debrief; review your attempts">
                <!-- Keep table semantics when narrow screens stack the cells of each attempt. -->
                <table class="attempt-table" role="table">
                    <caption>
                        Select an attempt to trace it on the map.
                    </caption>
                    <thead role="rowgroup">
                        <tr>
                            <th scope="col">Attempt</th>
                            <th scope="col">Your coordinates</th>
                            <th scope="col">Distance</th>
                            <th scope="col">Base score</th>
                        </tr>
                    </thead>
                    <tbody role="rowgroup">
                        <tr v-for="attempt in activeRound.attempts" :key="attempt.attempt" role="row" :class="{ 'selected-attempt': attempt.attempt === activeAttempt }">
                            <th scope="row" role="rowheader">
                                <button type="button" :aria-pressed="activeAttempt === attempt.attempt" @click="activeAttempt = attempt.attempt">
                                    <span class="column-label" aria-hidden="true">Attempt</span>
                                    {{ String(attempt.attempt).padStart(2, "0") }}<span v-if="attempt.attempt === activeRound.bestAttempt" class="closest">Closest</span>
                                </button>
                            </th>
                            <td role="cell"><span class="column-label" aria-hidden="true">Your coordinates</span>{{ journalCoordinates(attempt.guess) }}</td>
                            <td role="cell"><span class="column-label" aria-hidden="true">Distance</span>{{ journalDistance(attempt.distanceMeters) }}</td>
                            <td role="cell"><span class="column-label" aria-hidden="true">Base score</span>{{ journalNumber(attempt.baseScore) }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p v-else-if="!activeRound.missed" class="no-guess-note">You made no guesses this round. It won’t count toward your closest guess.</p>
            <dl v-if="!activeRound.missed" class="round-score">
                <div>
                    <dt>Base score</dt>
                    <dd>{{ journalNumber(activeRound.baseScore) }}</dd>
                </div>
                <div>
                    <dt>Bonuses / penalties</dt>
                    <dd>{{ activeRound.bonusScore > 0 ? "+" : "" }}{{ journalNumber(activeRound.bonusScore) }}</dd>
                </div>
                <div>
                    <dt>Round total</dt>
                    <dd data-testid="journal-round-total">{{ journalNumber(activeRound.score) }} <small>pts</small></dd>
                </div>
            </dl>
        </section>
        <footer class="debrief-footer">
            <span>Lobby {{ match.lobbyId }}</span
            ><span>Players who tie share the same place.</span>
        </footer>
    </article>
</template>

<script setup lang="ts">
import type { JournalMatch } from "~/types/journal";
import RoundTrace from "./RoundTrace.vue";
import { journalCoordinates, journalDate, journalDistance, journalNumber, journalTime } from "./format";

const props = defineProps<{ match: JournalMatch; initialRound?: number; navigationRevision?: number }>();
const selectedRound = ref(1);
const activeAttempt = ref<number | null>(null);
const activeRound = computed(() => props.match.rounds.find((round) => round.round === selectedRound.value));
const totalAttempts = computed(() => props.match.rounds.reduce((total, round) => total + round.attempts.length, 0));
const chartStep = computed(() => 640 / props.match.rounds.length);
const barWidth = computed(() => Math.min(60, chartStep.value * 0.6));
const scoreScale = computed(() => Math.max(1, ...props.match.rounds.map((round) => Math.abs(round.score))));
const barHeight = (score: number) => (Math.abs(score) / scoreScale.value) * 32;
const scoreDescription = computed(
    () => `${props.match.rounds.map((round) => `Round ${round.round}, ${round.missed ? "missed" : `${round.score} points`}.`).join(" ")} Penalties extend below zero.`
);
const selectRound = (round: number) => {
    selectedRound.value = round;
    activeAttempt.value = activeRound.value?.bestAttempt ?? null;
};
// Repeated shortcuts must override a round selected locally, even with the same target props.
watch(
    () => [props.match.gameId, props.initialRound, props.navigationRevision] as const,
    () => selectRound(props.match.rounds.find((round) => round.round === props.initialRound)?.round ?? 1),
    { immediate: true }
);
</script>

<style scoped>
.match-debrief {
    --inset: clamp(1rem, 2.5vw, 1.5rem);
    container-type: inline-size;
    min-width: 0;
    background: var(--journal-panel);
    border: 1px solid var(--journal-line);
    border-radius: var(--journal-radius);
    overflow: hidden;
    overflow-wrap: anywhere;
}
.debrief-heading,
.match-totals,
.score-overview,
.round-detail,
.debrief-footer {
    padding: var(--inset);
}
.debrief-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.4rem 1rem;
}
.match-mode {
    color: var(--gb-muted);
    font-size: 0.85rem;
    font-weight: 600;
}
.debrief-heading h2 {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.25rem 0.8rem;
    font-size: clamp(1.35rem, 2.5vw, 1.65rem);
}
.debrief-heading h2 span {
    font-size: 0.85rem;
    letter-spacing: 0;
    font-weight: 500;
    color: var(--gb-muted);
}
.match-totals div:first-child dd,
.round-score div:last-child dd {
    color: var(--gb-accent);
}
.match-totals {
    margin: 0;
    display: grid;
    grid-template-columns: 1.4fr 1fr 1fr;
    gap: 1rem;
    padding-top: 0;
    border-bottom: 1px solid var(--journal-line);
}
dt {
    color: var(--gb-muted);
    font-size: 0.8rem;
}
dd {
    margin: 0.25rem 0 0;
    font-size: clamp(1.25rem, 3vw, 1.7rem);
    font-weight: 750;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
}
dd small {
    font-size: 0.8rem;
    color: var(--gb-muted);
    letter-spacing: 0;
    font-weight: 400;
}
.score-overview {
    padding-bottom: 0.5rem;
}
.chart-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
}
.chart-heading h3 {
    font-size: 1rem;
}
.chart-heading span {
    color: var(--gb-muted);
    font-size: 0.8rem;
}
.score-chart {
    display: block;
    width: 100%;
    height: 4.5rem;
    margin-top: 0.5rem;
}
.chart-labels {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    text-align: center;
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
    color: var(--gb-muted);
}
.active-label {
    color: var(--gb-text);
    font-weight: 800;
}
.round-picker {
    display: flex;
    gap: 0.5rem;
    max-height: 16rem;
    overflow: auto;
    flex-wrap: wrap;
    padding: 0.5rem var(--inset);
    margin-bottom: calc(var(--inset) - 0.5rem);
    scroll-padding-block: 0.5rem;
}
.round-detail {
    border-top: 1px solid var(--journal-line);
}
.round-picker button {
    border: 1px solid var(--gb-line);
    color: var(--gb-text);
    background: var(--gb-bg);
    border-radius: var(--gb-radius);
    padding: 0.6rem 0.8rem;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    text-align: left;
    min-height: 52px;
    flex: 0 1 auto;
    font-size: 0.875rem;
    font-weight: 650;
}
.round-picker button small {
    color: var(--gb-muted);
    font-weight: 500;
    font-size: 0.78rem;
}
.round-picker button:hover,
.attempt-table th button:hover {
    background: var(--gb-raised);
    border-color: var(--gb-muted);
}
.round-picker button[aria-pressed="true"] {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
}
.round-picker button[aria-pressed="true"] small {
    color: var(--gb-accent);
}
button:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: 3px;
}
.round-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 1.25rem;
}
.round-heading h3 {
    font-size: 1.6rem;
}
.round-distance {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    text-align: right;
}
.round-distance strong {
    font-size: 1.35rem;
    font-weight: 750;
    color: var(--gb-accent);
    font-variant-numeric: tabular-nums;
}
.round-distance span {
    color: var(--gb-muted);
    font-size: 0.8rem;
}
.answer-location {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
    font-size: 0.8rem;
    padding: 0.9rem 0 1.25rem;
    color: var(--gb-muted);
}
.answer-location strong {
    font-weight: 500;
    color: var(--gb-text);
    font-variant-numeric: tabular-nums;
}
.attempt-table-wrap {
    overflow: hidden;
    border: 1px solid var(--gb-line);
    border-radius: var(--gb-radius);
}
.attempt-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.8rem;
}
.column-label {
    display: none;
}
.attempt-table caption {
    padding: 0.75rem 1rem;
    text-align: left;
    color: var(--gb-muted);
    font-size: 0.75rem;
    caption-side: bottom;
    background: var(--gb-bg);
}
.attempt-table thead {
    background: var(--gb-raised);
    color: var(--gb-muted);
}
.attempt-table th,
.attempt-table td {
    padding: 0.7rem 0.75rem;
    text-align: right;
}
.attempt-table th:first-child {
    text-align: left;
}
.attempt-table thead th {
    font-weight: 500;
}
.attempt-table tbody tr {
    border-top: 1px solid var(--gb-line);
}
.attempt-table td {
    font-variant-numeric: tabular-nums;
    color: var(--gb-text);
}
.attempt-table th button {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: transparent;
    border: 1px solid var(--gb-line);
    color: var(--gb-text);
    border-radius: var(--gb-radius);
    padding: 0.5rem 0.65rem;
    min-height: 44px;
    min-width: 44px;
}
.closest {
    color: var(--gb-accent);
    font-size: 0.75rem;
    font-weight: 600;
}
.attempt-table th button[aria-pressed="true"] {
    border-color: var(--gb-accent);
}
.selected-attempt {
    background: var(--gb-raised);
}
.no-guess-note {
    color: var(--gb-muted);
    line-height: 1.7;
    font-size: 0.85rem;
    padding: 1rem;
    background: var(--gb-bg);
    border-radius: var(--gb-radius);
}
.round-score {
    margin: 1.2rem 0 0;
    display: grid;
    grid-template-columns: 1fr 1.3fr 1fr;
    gap: 1rem;
}
.round-score dd {
    font-size: 1.2rem;
}
.round-score > div:last-child {
    text-align: right;
}
.debrief-footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.78rem;
    color: var(--gb-muted);
    border-top: 1px solid var(--journal-line);
    padding-top: 1rem;
    padding-bottom: 1rem;
}
@container (max-width: 38rem) {
    .attempt-table {
        display: flex;
        flex-direction: column;
    }
    .attempt-table caption {
        display: block;
        order: 1;
    }
    .attempt-table thead {
        position: absolute;
        width: 1px;
        height: 1px;
        clip-path: inset(50%);
        overflow: hidden;
    }
    .attempt-table tbody {
        display: block;
    }
    .attempt-table tbody tr {
        display: grid;
        gap: 0.4rem;
        padding: 0.75rem;
    }
    .attempt-table tbody tr:first-child {
        border-top: 0;
    }
    .attempt-table th,
    .attempt-table td {
        padding: 0;
    }
    .attempt-table td {
        display: flex;
        flex-wrap: wrap;
        gap: 0.1rem 0.6rem;
        justify-content: space-between;
    }
    .attempt-table th button {
        width: 100%;
        font-weight: 700;
    }
    .column-label {
        display: inline;
    }
    td .column-label {
        color: var(--gb-muted);
    }
    .closest {
        margin-left: auto;
    }
}
@container (max-width: 34rem) {
    .debrief-heading h2,
    .round-heading h3,
    .round-distance strong,
    .match-totals dd,
    .round-score dd {
        font-size: 1.125rem;
    }
    .chart-heading,
    .debrief-heading,
    .debrief-footer {
        row-gap: 0.125rem;
    }
    .score-chart {
        height: 3rem;
    }
    .round-heading {
        gap: 0.5rem;
        margin-bottom: 0.75rem;
    }
    .round-distance {
        text-align: left;
    }
    .match-totals,
    .round-score {
        grid-template-columns: minmax(0, 1fr);
        gap: 0.125rem;
    }
    .match-totals > div,
    .round-score > div {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.5rem;
    }
    .round-picker button {
        flex: 1 1 6rem;
        padding: 0.375rem 0.5rem;
    }
}
@media (max-width: 800px) {
    .match-debrief {
        --inset: 0.875rem;
        scroll-margin-top: max(0.75rem, var(--gb-safe-top));
    }
}
@container (max-width: 21rem) {
    .chart-labels:has(:nth-child(11)) span:nth-child(odd) {
        visibility: hidden;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .score-chart rect {
        transition: opacity 200ms ease-out;
        transform-origin: 0 48px;
        animation: reveal-score 320ms cubic-bezier(0.25, 0.75, 0.35, 1);
    }
    .round-picker button,
    .attempt-table button,
    .attempt-table tr {
        transition:
            background-color 140ms,
            border-color 140ms;
    }
}
@keyframes reveal-score {
    from {
        transform: scaleY(0);
    }
}
</style>
