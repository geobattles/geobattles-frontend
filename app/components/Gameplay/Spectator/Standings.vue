<template>
    <section class="watch-side" aria-labelledby="watch-standings">
        <header class="watch-table-heading">
            <h2 id="watch-standings"><UiIcon name="trophy" />{{ isReviewing ? "Round standings" : finished ? "Final standings" : "Standings" }}</h2>
            <label v-if="isReviewing" class="watch-round-control">
                <span class="sr-only">Select a completed round</span>
                <select v-model.number="selectedRound">
                    <option v-for="round in rounds" :key="round" :value="round">Round {{ round }}</option>
                </select>
            </label>
        </header>
        <div class="watch-table-scroll" role="region" :aria-label="isReviewing ? 'Completed round scores' : 'Settled match scores'" tabindex="0">
            <table>
                <thead>
                    <tr>
                        <th scope="col">Rank</th>
                        <th scope="col">Player</th>
                        <th v-if="isReviewing" scope="col">Distance</th>
                        <th scope="col">{{ isReviewing ? "Points" : "Total" }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in rows" :key="row.id" :data-rank="row.rank">
                        <td>{{ row.rank ?? "—" }}</td>
                        <th scope="row">
                            <span class="watch-player">
                                <UiPlayerAvatar :name="snapshot.playerList[row.id]?.name" :color="snapshot.playerList[row.id]?.color" />
                                <span :title="snapshot.playerList[row.id]?.name">{{ snapshot.playerList[row.id]?.name ?? "Player" }}</span>
                                <span v-if="!snapshot.playerList[row.id]?.connected" class="watch-offline" title="Offline"><span class="sr-only">Offline</span></span>
                            </span>
                        </th>
                        <td v-if="isReviewing">{{ row.distance }}</td>
                        <td class="watch-points">{{ row.score?.toLocaleString("en") ?? "—" }}</td>
                    </tr>
                </tbody>
            </table>
            <p v-if="!rows.length" class="watch-empty">Waiting for the first results</p>
        </div>
    </section>
</template>
<script setup lang="ts">
import type { LobbyInfo, Results } from "~/types/appTypes";
import { formatGuessDistance, hasGuess, rankRoundResults, rankTotalResults } from "~/utils/resultUtils";

const props = defineProps<{ snapshot: LobbyInfo; rounds: number[]; isReviewing: boolean; roundResults: Results | undefined }>();
const selectedRound = defineModel<number>({ required: true });
const finished = computed(() => props.snapshot.phase === "FINISHED");

const rows = computed(() => {
    if (props.isReviewing) {
        const scores = props.roundResults ?? {};
        return rankRoundResults(scores).map((row) => {
            const guess = scores[row.id];
            return { ...row, distance: guess && hasGuess(guess) ? formatGuessDistance(guess) : "No guess" };
        });
    }
    const ranked = rankTotalResults(props.snapshot.totalResults);
    if (ranked.length) return ranked.map((row) => ({ ...row, distance: "" }));
    return Object.keys(props.snapshot.playerList).map((id) => ({ id, rank: undefined, score: undefined, distance: "" }));
});
</script>

<style scoped>
.watch-table-heading,
.watch-player {
    display: flex;
    align-items: center;
    min-width: 0;
}

.watch-points {
    color: var(--gb-accent);
}

.watch-table-heading {
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.26rem 0.65rem;
    border-bottom: 1px solid var(--watch-line);
    background: var(--gb-surface);
}

.watch-offline {
    flex: none;
    inline-size: 0.42rem;
    block-size: 0.42rem;
    border-radius: 50%;
    background: var(--gb-line);
}

.watch-table-heading h2 {
    display: flex;
    align-items: center;
    gap: 0.36rem;
    letter-spacing: -0.03em;
    font: 800 clamp(0.93rem, 2.25vw, 1.28rem) / 1.2 var(--gb-font-display);
}
.watch-table-heading .ui-icon {
    color: var(--gb-gold);
}
.watch-table-heading {
    min-height: 48px;
}
.watch-round-control select {
    min-height: 38px;
    padding: 0.25rem;
    border: 1px solid var(--watch-line);
    border-radius: 0.45rem;
    background: var(--gb-raised);
    font-size: 0.76rem;
}
.watch-table-scroll {
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
}
.watch-table-scroll table {
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0;
    font-size: clamp(0.72rem, 1.6vw, 0.93rem);
    font-variant-numeric: tabular-nums;
}
.watch-table-scroll th,
.watch-table-scroll td {
    padding: 0.42rem clamp(0.26rem, 1vw, 0.68rem);
    border-bottom: 1px solid #bddff521;
    text-align: start;
}
.watch-table-scroll thead th {
    position: sticky;
    inset-block-start: 0;
    background: #122538;
    color: var(--gb-muted);
    font-size: 0.71rem;
}
.watch-table-scroll thead th:first-child {
    width: 3rem;
}
.watch-table-scroll thead th:nth-last-child(2):nth-child(3) {
    width: 5rem;
}
.watch-table-scroll thead th:last-child {
    width: 4.4rem;
}
.watch-table-scroll tr > :last-child,
.watch-table-scroll tr > td:nth-child(3) {
    text-align: end;
    white-space: nowrap;
}
.watch-table-scroll thead th:nth-child(3) {
    text-align: end;
}
.watch-table-scroll tbody tr[data-rank="1"] {
    background: var(--gb-raised);
}
.watch-player {
    gap: 0.34rem;
    --player-avatar-size: clamp(1.45rem, 4vh, 2.4rem);
}
.watch-player > span:nth-child(2) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.watch-points {
    font-weight: 790;
}
.watch-empty {
    padding: 0.7rem;
    font-size: 0.8rem;
    color: var(--gb-muted);
}

@media (max-width: 800px) and (orientation: landscape) {
    .watch-table-scroll thead th:first-child {
        width: 2.55rem;
    }
    .watch-table-scroll thead th:last-child {
        width: 3.3rem;
    }
    .watch-table-scroll thead th:nth-last-child(2):nth-child(3) {
        width: 3.75rem;
    }
    .watch-table-scroll thead th {
        font-size: 0.64rem;
    }
    .watch-table-heading h2 {
        font-size: 0.83rem;
    }

    .watch-table-heading {
        padding-inline: 0.4rem;
    }

    .watch-player {
        --player-avatar-size: 1.35rem;
    }
}
@media (max-width: 360px) {
    .watch-table-scroll thead th:first-child {
        width: 2.65rem;
    }
    .watch-table-scroll thead th:last-child {
        width: 3.4rem;
    }
    .watch-table-scroll thead th:nth-last-child(2):nth-child(3) {
        width: 4rem;
    }
    .watch-table-scroll thead th {
        font-size: 0.66rem;
    }
    .watch-table-heading h2 {
        font-size: 0.85rem;
    }
}

@media (orientation: portrait) {
    .watch-round-control select {
        min-height: 44px;
    }
}
@media (orientation: landscape) and (max-height: 480px) {
    .watch-table-heading {
        min-height: 40px;
    }
    .watch-table-scroll th,
    .watch-table-scroll td {
        padding-block: 0.23rem;
    }

    .watch-layout:not(.has-map) .watch-table-heading {
        min-height: 34px;
    }
    .watch-layout:not(.has-map) .watch-player {
        --player-avatar-size: 1.15rem;
    }
    .watch-layout:not(.has-map) .watch-table-scroll :is(th, td) {
        padding-block: 0.16rem;
    }
}
@media (max-width: 480px) {
    .watch-player {
        --player-avatar-size: 1.55rem;
    }
    .watch-table-scroll th,
    .watch-table-scroll td {
        padding-block: 0.3rem;
        font-size: 0.75rem;
    }
}

@media screen(phone-portrait) {
    .watch-table-heading {
        min-height: 40px;
    }
    .has-map .watch-table-heading {
        min-height: 48px;
    }
    .watch-player {
        --player-avatar-size: 1.35rem;
    }
    .watch-table-scroll th,
    .watch-table-scroll td {
        padding-block: 0.26rem;
    }
}
</style>
