<template>
    <section class="spectator-view" aria-labelledby="watch-title">
        <header class="watch-header">
            <UiWordmark class="watch-brand" />
            <div class="watch-header-state">
                <h1 id="watch-title" class="watch-tag"><UiIcon name="eye" />Spectating</h1>
                <span class="watch-count"
                    >{{ snapshot.numPlayers }} {{ snapshot.numPlayers === 1 ? "player" : "players" }} <span>{{ snapshot.spectatorCount ?? 0 }} watching</span></span
                >
            </div>
            <button class="watch-leave btn btn-quiet" type="button" aria-label="Leave lobby" title="Leave lobby" @click="emit('leaveLobby')">
                <UiIcon name="leave" /><span>Leave</span>
            </button>
        </header>
        <div ref="connectionSlot" class="watch-connection" />

        <div class="watch-layout" :class="{ 'has-map': isReviewing && answer && roundResults }">
            <section class="watch-main" aria-label="Match view">
                <header class="watch-nav">
                    <div class="watch-switch" role="group" aria-label="Spectator view">
                        <button type="button" :aria-pressed="!isReviewing" @click="view = 'live'">Match</button>
                        <button type="button" :aria-pressed="isReviewing" :disabled="!rounds.length" @click="view = 'results'">Round results</button>
                    </div>
                    <span v-if="playing && roundDeadline !== null" class="watch-clock" :aria-label="countdown + ' seconds remaining'"><UiIcon name="clock" />{{ clockLabel }}</span>
                </header>
                <GameplaySpectatorRoundMap v-if="isReviewing && answer && roundResults" :answer="answer" :results="roundResults" :players="snapshot.playerList" />
                <div v-else class="watch-scenery">
                    <img class="watch-earth" src="/images/orbit-night.webp" width="1586" height="992" alt="" />
                    <div class="watch-story">
                        <span class="watch-phase"><span :class="{ 'phase-live': playing }" />{{ phaseLabel }}</span>
                        <h2>{{ snapshot.conf.name }}</h2>
                        <p>
                            {{
                                playing
                                    ? "The map and scores appear when this round ends."
                                    : finished
                                      ? "Review the completed rounds and final scores."
                                      : "Waiting for the host to start the next round."
                            }}
                        </p>
                    </div>
                </div>
            </section>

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

            <footer class="watch-progress">
                <div>
                    <p>
                        <strong>Round {{ snapshot.currentRound }} of {{ snapshot.conf.numRounds }}</strong
                        ><span>{{ rounds.length }} complete</span>
                    </p>
                    <progress :value="rounds.length" :max="snapshot.conf.numRounds" aria-label="Completed rounds" />
                </div>
                <p class="watch-next" role="status"><UiIcon name="users" />{{ finished ? "Waiting for a rematch seat" : "You can play when a seat opens" }}</p>
            </footer>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { LobbyInfo } from "~/types/appTypes";
import { formatGuessDistance, hasGuess, rankRoundResults, rankTotalResults } from "~/utils/resultUtils";

const props = defineProps<{ snapshot: LobbyInfo }>();
const emit = defineEmits<{ leaveLobby: []; connectionTarget: [target: HTMLElement | null] }>();
const connectionSlot = useTemplateRef("connectionSlot");
watch(connectionSlot, (slot) => emit("connectionTarget", slot), { flush: "post" });
onBeforeUnmount(() => emit("connectionTarget", null));
const { roundDeadline } = useLobbyState();
const playing = computed(() => props.snapshot.phase === "PLAYING");
const finished = computed(() => props.snapshot.phase === "FINISHED");
const phaseLabel = computed(() => (playing.value ? "Round in progress" : finished.value ? (props.snapshot.endedEarly ? "Match ended early" : "Match complete") : "Between rounds"));
const { countdown } = useTimer(() => playing.value);
const clockLabel = computed(() => `${Math.floor(countdown.value / 60)}:${String(countdown.value % 60).padStart(2, "0")}`);
const rounds = computed(() =>
    Object.keys(props.snapshot.revealedAnswers ?? {})
        .map(Number)
        .sort((a, b) => b - a)
);
const view = ref<"live" | "results" | null>(null);
const requestedRound = ref(0);
const selectedRound = computed({
    get: () => (rounds.value.includes(requestedRound.value) ? requestedRound.value : (rounds.value[0] ?? 0)),
    set: (round: number) => (requestedRound.value = round),
});
const isReviewing = computed(() => (view.value === "results" || (view.value === null && props.snapshot.phase === "MID-ROUND")) && !!rounds.value.length);
const answer = computed(() => props.snapshot.revealedAnswers?.[selectedRound.value]);
const roundResults = computed(() => props.snapshot.endResults[selectedRound.value]);
const rows = computed(() => {
    if (isReviewing.value) {
        const scores = roundResults.value ?? {};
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
.spectator-view {
    --watch-edge: clamp(0.65rem, 1.9vw, 1.7rem);
    --watch-line: var(--gb-menu-border);
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr);
    height: var(--gb-viewport-height);
    overflow: clip;
    padding-inline: var(--gb-safe-left) var(--gb-safe-right);
    padding-block: var(--gb-safe-top) var(--gb-safe-bottom);
    background: var(--gb-bg);
    color: var(--gb-text);
}
.watch-header,
.watch-header-state,
.watch-brand,
.watch-tag,
.watch-nav,
.watch-clock,
.watch-table-heading,
.watch-player {
    display: flex;
    align-items: center;
    min-width: 0;
}
.watch-header {
    justify-content: space-between;
    gap: 0.45rem;
    padding: clamp(0.45rem, 1.8dvh, 1.25rem) var(--watch-edge);
    background: var(--gb-surface);
}
.watch-brand {
    flex: none;
    font-size: clamp(1rem, 2vw, 1.65rem);
}
.watch-tag,
.watch-clock,
.watch-points {
    color: var(--gb-accent);
}
.watch-header-state {
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.12rem 0.65rem;
}
.watch-tag {
    gap: 0.35rem;
    border: 1px solid var(--watch-line);
    border-radius: 999px;
    padding: 0.24rem 0.56rem;
    background: var(--gb-raised);
    font-size: 0.76rem;
    font-weight: 760;
}
.watch-count {
    display: flex;
    gap: 0.62rem;
    color: var(--gb-muted);
    font-size: 0.75rem;
    white-space: nowrap;
}
.watch-count span {
    border-inline-start: 1px solid var(--watch-line);
    padding-inline-start: 0.55rem;
}
.watch-leave {
    flex: none;
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: 50%;
    border-color: var(--gb-menu-border);
    color: var(--gb-danger);
}
.watch-leave span {
    display: none;
}
.watch-connection {
    padding-inline: var(--watch-edge);
}
.watch-layout {
    display: grid;
    grid-template: minmax(0, 1fr) auto / minmax(0, 1.55fr) minmax(0, 1fr);
    gap: var(--watch-edge);
    min-height: 0;
    padding: var(--watch-edge);
}
.watch-main,
.watch-side {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-height: 0;
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--watch-line);
    border-radius: clamp(0.85rem, 1.65vw, 1.6rem);
    background: var(--gb-surface);
}
.watch-nav,
.watch-table-heading {
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.26rem 0.65rem;
    border-bottom: 1px solid var(--watch-line);
    background: var(--gb-surface);
}
.watch-switch {
    display: inline-flex;
    min-width: 0;
    border: 1px solid var(--watch-line);
    border-radius: 999px;
    padding: 2px;
    background: var(--gb-bg);
}
.watch-switch button {
    min-height: 40px;
    border-radius: inherit;
    padding: 0.1rem clamp(0.48rem, 1.35vw, 0.9rem);
    font-size: clamp(0.71rem, 2vw, 0.85rem);
    font-weight: 720;
    white-space: nowrap;
}
.watch-switch button[aria-pressed="true"] {
    background: var(--gb-accent);
    color: var(--gb-on-accent);
}
.watch-switch button:disabled {
    opacity: 0.52;
}
.watch-clock {
    gap: 0.3rem;
    font: 800 clamp(0.87rem, 2.4vw, 1.16rem) / 1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
}
.watch-scenery {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: end;
    min-height: 0;
    overflow: hidden;
    background: var(--gb-bg);
}
.watch-earth,
.watch-scenery::after {
    position: absolute;
    inset: 0;
    z-index: -1;
}
.watch-earth {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 56% 46%;
}
.watch-scenery::after {
    content: "";
    background: linear-gradient(0deg, #030b15f7, #030b15cc 19%, transparent 67%);
}
.watch-story {
    min-width: 0;
    padding: clamp(0.7rem, 3vw, 2.6rem);
}
.watch-story h2 {
    margin-block: 0.46rem 0.28rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 840 clamp(1.38rem, min(4vw, 8dvh), 4.875rem) / 1.05 var(--gb-font-display);
    letter-spacing: -0.04em;
}
.watch-story p {
    color: var(--gb-muted);
    font-size: clamp(0.76rem, 1.5vw, 0.96rem);
}
.watch-phase {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--gb-text);
    font-size: 0.72rem;
    font-weight: 740;
}
.watch-phase span,
.watch-offline {
    flex: none;
    inline-size: 0.42rem;
    block-size: 0.42rem;
    border-radius: 50%;
    background: var(--gb-line);
}
.watch-phase .phase-live {
    background: var(--gb-accent);
    box-shadow: 0 0 0.55rem #a5e879af;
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
.watch-progress {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.45rem clamp(0.7rem, 3vw, 2rem);
    min-width: 0;
    padding: 0.55rem 0.72rem;
    border: 1px solid var(--watch-line);
    border-radius: 1rem;
    background: var(--gb-surface);
}
.watch-progress p {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.15rem 0.55rem;
    font-size: clamp(0.68rem, 1.65vw, 0.86rem);
}
.watch-progress p span {
    color: var(--gb-muted);
}
.watch-progress progress {
    display: block;
    width: 100%;
    height: 0.27rem;
    margin-block-start: 0.34rem;
    border: 0;
    border-radius: 1rem;
    overflow: hidden;
    accent-color: var(--gb-accent);
    background: var(--gb-raised);
}
.watch-progress progress::-webkit-progress-bar {
    background: var(--gb-raised);
}
.watch-progress progress::-webkit-progress-value {
    background: var(--gb-accent);
}
.watch-progress .watch-next {
    flex-wrap: nowrap;
    color: var(--gb-text);
}
@media (max-width: 800px) and (orientation: landscape) {
    .watch-layout {
        grid-template-columns: minmax(0, 1.1fr) minmax(16rem, 1fr);
    }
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
    .watch-nav,
    .watch-table-heading {
        padding-inline: 0.4rem;
    }
    .watch-story {
        padding: 0.75rem;
    }
    .watch-story p {
        font-size: 0.72rem;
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
    .watch-layout {
        grid-template: minmax(0, 1.12fr) minmax(0, 1fr) auto / minmax(0, 1fr);
    }
    .watch-progress {
        grid-template-columns: minmax(0, 1fr);
    }
    .watch-round-control select,
    .watch-switch button {
        min-height: 44px;
    }
}
@media (orientation: landscape) and (max-height: 480px) {
    .watch-layout {
        --watch-edge: 0.36rem;
    }
    .watch-header {
        padding-block: 0.12rem;
    }
    .watch-table-heading,
    .watch-switch button {
        min-height: 40px;
    }
    .watch-table-scroll th,
    .watch-table-scroll td {
        padding-block: 0.23rem;
    }
    .watch-progress {
        padding-block: 0.35rem;
    }
}
/* While a round runs, the progress strip sits under the picture so all the standings fit. */
@media (orientation: landscape) and (max-height: 480px) {
    .watch-layout:not(.has-map) .watch-side {
        grid-column: 2;
        grid-row: 1 / -1;
    }
    .watch-layout:not(.has-map) .watch-progress {
        grid-column: 1;
        grid-row: 2;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.2rem;
    }
    .watch-layout:not(.has-map) .watch-progress progress {
        margin-block-start: 0.2rem;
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
    .watch-brand :deep(> span) {
        display: none;
    }
    .watch-count {
        gap: 0.42rem;
        font-size: 0.72rem;
    }
    .watch-header {
        padding: 0.4rem var(--watch-edge);
        gap: 0.75rem;
    }
    .watch-header-state {
        flex-direction: column;
        align-items: start;
        margin-inline-end: auto;
    }
    .watch-tag {
        border: 0;
        padding: 0;
        background: none;
        font-size: 0.85rem;
    }
    .watch-leave {
        width: auto;
        border-radius: 999px;
        padding-inline: 0.72rem;
        font-size: 0.78rem;
    }
    .watch-leave span {
        display: inline;
    }
    .watch-player {
        --player-avatar-size: 1.55rem;
    }
    .watch-table-scroll th,
    .watch-table-scroll td {
        padding-block: 0.3rem;
        font-size: 0.75rem;
    }
}
/* Phone upright: the roster gets the height its rows need and the picture takes the rest.
   Once a round is revealed the map takes its own shape and the roster scrolls below it. */
@media (orientation: portrait) and (max-width: 600px) {
    .watch-layout {
        grid-template-rows: minmax(9.25rem, 1fr) minmax(0, max-content) auto;
    }
    .watch-layout.has-map {
        grid-template-rows: auto minmax(0, 1fr) auto;
    }
    .has-map :deep(.revealed-map svg:not(.ui-icon)) {
        height: auto;
        aspect-ratio: 2 / 1;
        max-height: 32dvh;
    }
    .watch-story {
        padding: 0.6rem 0.75rem;
    }
    .watch-story h2 {
        margin-block: 0.3rem 0.15rem;
    }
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
    .watch-progress {
        gap: 0.25rem;
        padding-block: 0.4rem;
    }
    .watch-progress progress {
        margin-block-start: 0.2rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .watch-main,
    .watch-side {
        animation: watch-enter 200ms ease-out;
    }
    @keyframes watch-enter {
        from {
            opacity: 0;
        }
        to {
            opacity: 1;
        }
    }
}
</style>
