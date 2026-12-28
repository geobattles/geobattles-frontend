<template>
    <section class="round-recap" :class="{ 'compact-recap': compact, 'landscape-recap': compactLandscape }" :aria-labelledby="titleId">
        <div v-if="active && ascent !== null" class="return-flight" @click="skip">
            <GameplayCountdownOrbitFlight :ascent="ascent" @cancel="skip" />
            <button type="button" class="skip-ascent" :style="{ animationDuration: ASCENT_MS + 'ms' }" aria-label="Skip reveal">Skip <UiIcon name="arrow" /></button>
        </div>
        <GameplayRoundRecapHeader
            :inert="ascent !== null"
            :round="round"
            :round-count="roundCount"
            :active="active"
            :online="online"
            :compact="compact"
            :phone="phone"
            @leave-lobby="emit('leaveLobby')"
            @connection-target="connectionSlot = $event"
        />

        <div id="midround-map-and-results" class="recap-layout" :inert="ascent !== null">
            <GameplayRoundResultMap
                class="recap-map"
                :active="active"
                :answer="answer"
                :distance="distance"
                :compact="compact"
                @replay="standingsView = 'overall'"
                @connection-target="expandedConnection = $event"
            >
                <template v-if="compact" #compare><GameplayRoundCompareLaunch :round="round" :active="active" compact /></template>
            </GameplayRoundResultMap>
            <div id="midround-results-container" class="recap-inspector">
                <div class="recap-overview">
                    <div class="recap-title">
                        <h1 :id="titleId">Round {{ round }} Results</h1>
                        <GameplayRoundCompareLaunch v-if="!compact" :round="round" :active="active" />
                    </div>
                    <dl class="round-metrics" aria-label="Your round results">
                        <div class="earned-points">
                            <dt><UiIcon name="star" />{{ standingsView === "overall" ? "Total points" : "Round points" }}</dt>
                            <dd>
                                <UiAnimateScore v-if="standingsView === 'overall' && ownStanding" :score="ownStanding.score" :current="ownStanding.current" />
                                <template v-else>{{ points }}</template>
                            </dd>
                        </div>
                        <div>
                            <dt><UiIcon name="pin" />Best distance</dt>
                            <dd>{{ distance || (ownResult ? "No guess" : "Missed round") }}</dd>
                        </div>
                        <div>
                            <dt><UiIcon name="trophy" />{{ compactLandscape ? "Rank" : "Overall rank" }}</dt>
                            <dd>{{ ownStanding?.rank || "—" }}</dd>
                        </div>
                    </dl>
                </div>
                <GameplayRoundStandings
                    :key="'standings-' + roundKey"
                    v-model:view="standingsView"
                    class="recap-standings"
                    :overall="animated"
                    :round="scoredRound"
                    :guesses="results.bestResults"
                    :compact="compact"
                    :highlight="focusId"
                    :revealed="revealed"
                    @update:view="skip"
                />
                <GameplayRoundPowerupChoices
                    v-if="active && snapshot && player.ID && round < roundCount"
                    :key="'powerups-' + roundKey"
                    class="recap-powerups"
                    :compact="compact"
                    :snapshot="snapshot"
                    :player-id="player.ID"
                    :standings="overall"
                    :remaining-ms="powerups.view.remainingMs"
                    :pending="powerups.view.pending"
                    :feedback="powerups.view.feedback"
                    :online="online"
                    :start-pending="request.isStartPending"
                    @use="powerups.use"
                    @retry="powerups.retry"
                />

                <GameplayRoundAdvance
                    :round="round"
                    :round-count="roundCount"
                    :compact="compact"
                    :phone="phone"
                    :active="active"
                    :host="host"
                    :online="online"
                    :snapshot="snapshot"
                />
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { Results } from "~/types/appTypes";
import { ASCENT_MS } from "~/runtime/orbit/flightCamera";
import { formatGuessDistance, hasGuess, rankTotalResults, roundResultPoints, type StandingsView } from "~/utils/resultUtils";

const emit = defineEmits<{ leaveLobby: []; connectionTarget: [element: HTMLElement | null] }>();
const titleId = useId();
const game = useGameMode();
const socket = useWebSocketStore();
const actions = useLobbySocketActions();
const powerups = actions.powerups;
const player = usePlayerInfo();
const request = useRequestState();
const { measurements } = useMobileViewport();
const { lobbySettings, revealedAnswers } = useLobbyState();
const totals = useTotalResults();
const results = useResultsStore();
const emptyResults: Results = {};
const compact = computed(() => {
    const viewport = measurements.value;
    return !!viewport && (viewport.orientation === "portrait" || viewport.layoutWidth <= 1100 || viewport.layoutHeight <= 540);
});
const compactLandscape = computed(() => compact.value && measurements.value?.orientation === "landscape");

const phone = computed(() => (compactLandscape.value ? (measurements.value?.layoutHeight ?? Infinity) <= 540 : (measurements.value?.layoutWidth ?? Infinity) <= 600));
const connectionSlot = shallowRef<HTMLElement | null>(null);
const expandedConnection = shallowRef<HTMLElement | null>(null);
watchEffect(() => emit("connectionTarget", expandedConnection.value ?? connectionSlot.value));
onBeforeUnmount(() => emit("connectionTarget", null));

const snapshot = computed(() => lobbySettings.value);
const active = computed(() => game.modeLogic.currentState === "MID-ROUND" && snapshot.value?.phase === "MID-ROUND");
const round = computed(() => snapshot.value?.currentRound ?? 0);
const roundCount = computed(() => snapshot.value?.conf.numRounds ?? 0);
const roundKey = computed(() => JSON.stringify([snapshot.value?.ID, snapshot.value?.gameId, round.value]));
const standingsView = ref<StandingsView>("overall");
watch(roundKey, () => (standingsView.value = "overall"));
const answer = computed(() => (active.value ? revealedAnswers.value[round.value] : undefined));
const scoredRound = computed(() => snapshot.value?.endResults[round.value] ?? emptyResults);
const overall = computed(() => rankTotalResults(totals.value));
const { focusId, revealed, tally, ascent, skip } = useNuxtApp().$gameRuntime.battleRoyale.reveal;
const animated = useStandingsMotion(
    () => overall.value,
    () => scoredRound.value,
    () => tally.value,
    () => round.value < 2
);
const ownResult = computed(() => scoredRound.value[player.value.ID ?? ""]);
const ownStanding = computed(() => animated.value.find((row) => row.id === player.value.ID));
const points = computed(() => {
    if (standingsView.value === "overall") return ownStanding.value?.score ?? "—";
    return ownResult.value ? roundResultPoints(ownResult.value) : "—";
});
const distance = computed(() => {
    const best = results.bestResults[player.value.ID ?? ""];
    if (best && hasGuess(best) && revealed.value && !revealed.value.has(player.value.ID ?? "")) return "…";
    return best && hasGuess(best) ? formatGuessDistance(best) : "";
});

const online = computed(() => socket.isConnected && socket.isOnline);
const host = computed(() => !!player.value.ID && snapshot.value?.admin === player.value.ID);
</script>

<style scoped>
.round-recap {
    --recap-gutter: clamp(0.75rem, min(2.35vw, 2.4dvh), 2.55rem);
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: var(--gb-viewport-height);
    overflow: clip;
    background:
        linear-gradient(to bottom, #030b1552, #030b1591),
        var(--gb-bg) url("/images/orbit-night.webp") center / cover no-repeat;
    color: var(--gb-text);
}
.return-flight {
    position: absolute;
    inset: 0;
    z-index: 20;
    cursor: pointer;
}
.skip-ascent {
    animation: fade-skip linear both;
    position: absolute;
    top: max(1rem, var(--gb-safe-top));
    right: max(1rem, var(--gb-safe-right));
    display: flex;
    gap: 0.45rem;
    align-items: center;
    min-height: 44px;
    padding-inline: 1.1rem;
    color: var(--gb-text);
    border: 1px solid var(--gb-menu-border);
    border-radius: 99px;
    background: var(--gb-menu-panel);
    font-weight: 720;
    font-size: 0.87rem;
}
.skip-ascent:hover {
    color: var(--gb-accent);
}
@keyframes fade-skip {
    0%,
    85% {
        opacity: 1;
    }
    100% {
        opacity: 0;
    }
}
.recap-layout {
    width: 100%;
    max-width: 112rem;
    margin-inline: auto;
    padding-inline: max(var(--recap-gutter), var(--gb-safe-left)) max(var(--recap-gutter), var(--gb-safe-right));
    display: grid;
    grid-template-columns: minmax(0, 1.24fr) minmax(0, 1fr);
    gap: clamp(0.38rem, 1.4vw, 1.2rem);
    min-height: 0;
    padding-block: var(--recap-gutter) max(var(--recap-gutter), var(--gb-safe-bottom));
}
.recap-inspector {
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    gap: clamp(0.38rem, 1.3dvh, 0.9rem);
    min-width: 0;
    min-height: 0;
    padding: clamp(0.65rem, min(1.6vw, 2dvh), 1.4rem);
    border: 1px solid var(--gb-menu-border);
    border-radius: clamp(0.85rem, 2vw, 1.5rem);
    background: var(--gb-menu-panel);
    box-shadow: 0 12px 40px #01081170;
    backdrop-filter: blur(14px);
}
.recap-overview {
    display: grid;
    min-width: 0;
    gap: clamp(0.33rem, 1.1dvh, 0.78rem);
}
.recap-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    min-width: 0;
}
.recap-powerups {
    grid-row: 2;
}
.recap-standings {
    grid-row: 3;
}
.recap-overview h1 {
    padding-inline: 0.25rem;
    font: 850 clamp(1.6rem, min(2.8vw, 5dvh), 2.6rem) / 1.1 var(--gb-font-display);
    letter-spacing: -0.05em;
}
.round-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin: 0;
    padding: clamp(0.36rem, 1.1dvh, 0.8rem) 0.18rem;
    font-variant-numeric: tabular-nums;
}
.round-metrics div {
    min-width: 0;
    padding-inline: clamp(0.32rem, 1.4vw, 0.9rem);
}
.round-metrics div + div {
    border-inline-start: 1px solid var(--gb-menu-border);
}
.round-metrics dt {
    display: flex;
    align-items: center;
    gap: 0.35em;
    color: var(--gb-muted);
    font-size: clamp(0.61rem, 1.75vw, 0.78rem);
    font-weight: 650;
    line-height: 1.25;
}
.round-metrics dt .ui-icon {
    flex: none;
    color: var(--gb-accent);
}
.round-metrics dd {
    margin: 0.12em 0 0;
    font: 820 clamp(0.87rem, 2.1vw, 1.6rem) / 1.22 var(--gb-font-display);
    letter-spacing: -0.035em;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
}
.earned-points dd {
    color: var(--gb-accent);
}
.compact-recap {
    --recap-gutter: clamp(0.32rem, 1.15vw, 0.65rem);
}
.compact-recap .recap-layout {
    grid-template-columns: minmax(0, 0.46fr) minmax(0, 0.54fr);
    grid-template-rows: clamp(7rem, 29dvh, 16rem) auto minmax(0, 1fr) auto;
    grid-template-areas:
        "map map"
        "metrics metrics"
        "standings standings"
        "powerups advance";
    gap: clamp(0.28rem, 0.8dvh, 0.48rem);
}
.compact-recap .recap-inspector,
.compact-recap .recap-title,
.compact-recap .recap-overview {
    display: contents;
}
.compact-recap .recap-map {
    grid-area: map;
}
.compact-recap .recap-overview h1 {
    @apply sr-only;
}
.compact-recap .round-metrics {
    grid-area: metrics;
    padding: 0.24rem 0.1rem;
    border-radius: 0.72rem;
    border: 1px solid var(--gb-menu-border);
    background: var(--gb-menu-panel);
}
.compact-recap .round-metrics > div {
    padding-inline: clamp(0.3rem, 1.25vw, 0.68rem);
}
.compact-recap .round-metrics dt {
    font-size: clamp(0.61rem, 2.7vw, 0.75rem);
    white-space: nowrap;
}
.compact-recap .round-metrics dd {
    font-size: clamp(0.84rem, 4vw, 1.15rem);
    line-height: 1.15;
}
.compact-recap .recap-standings {
    grid-area: standings;
}
.compact-recap .recap-powerups {
    grid-area: powerups;
    align-self: stretch;
}
.compact-recap .recap-footer {
    grid-area: advance;
    grid-template-rows: minmax(44px, auto);
    align-self: stretch;
}
.compact-recap .recap-layout:not(:has(.recap-powerups)) .recap-footer {
    grid-column: 1 / -1;
}
@media screen(phone-portrait) {
    .compact-recap .recap-layout {
        grid-template-areas: "map map" "standings standings" "powerups advance";
        grid-template-rows: clamp(11rem, (var(--gb-viewport-height) - var(--gb-safe-top) - var(--gb-safe-bottom)) * 0.34, 23rem) minmax(0, 1fr) auto;
    }
    /* Short rosters give the map more room, up to half the area below the header. */
    .compact-recap .recap-layout:not(:has(.standing:nth-child(5))) {
        grid-template-rows: clamp(11rem, 100% - 21.5rem, 50%) minmax(0, 1fr) auto;
    }
    .compact-recap .recap-layout:not(:has(.standing:nth-child(3))) {
        grid-template-rows: clamp(11rem, 100% - 16.5rem, 50%) minmax(0, 1fr) auto;
    }
}
@media screen(phone) {
    .compact-recap .round-metrics {
        display: none;
    }
}
@media (orientation: portrait) and (min-width: 601px) and (min-height: 680px) {
    .compact-recap .round-metrics {
        padding: 0.56rem 0.15rem;
    }
    .compact-recap .round-metrics > div {
        padding-inline: clamp(0.3rem, 2vw, 0.85rem);
    }
    .compact-recap .round-metrics dt {
        font-size: clamp(0.62rem, 3vw, 0.85rem);
    }
    .compact-recap .round-metrics dd {
        font-size: clamp(0.97rem, 4.65vw, 1.42rem);
    }
}
.landscape-recap .recap-layout {
    grid-template-columns: minmax(0, 0.44fr) minmax(0, 0.56fr);
    grid-template-rows: minmax(0, 1fr) auto auto;
    grid-template-areas:
        "map standings"
        "metrics standings"
        "powerups advance";
    gap: 0.32rem;
}
.landscape-recap .round-metrics {
    grid-template-columns: minmax(0, 0.34fr) minmax(0, 0.44fr) minmax(0, 0.22fr);
    padding-block: 0.2rem;
}
.landscape-recap .round-metrics > div {
    padding-inline: clamp(0.28rem, 0.75vw, 0.55rem);
}
.landscape-recap .round-metrics dt {
    font-size: clamp(0.55rem, 1.3vw, 0.66rem);
    white-space: nowrap;
}
.landscape-recap .round-metrics dd {
    font-size: clamp(0.76rem, 1.8vw, 1rem);
    overflow-wrap: normal;
}
@media (max-width: 650px) {
    .landscape-recap .round-metrics dt .ui-icon {
        display: none;
    }
}
/* Short phones: the header joins the map column so the standings use the full height. */
@media screen(phone-landscape) {
    .landscape-recap {
        --recap-gutter: 0.3rem;
        grid-template-columns: minmax(0, 0.22fr) minmax(0, 0.24fr) minmax(0, 0.54fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        grid-template-areas:
            "header header standings"
            "map map standings"
            "powerups advance standings";
        gap: 0.32rem;
        padding: max(var(--recap-gutter), var(--gb-safe-top)) max(var(--recap-gutter), var(--gb-safe-right)) max(var(--recap-gutter), var(--gb-safe-bottom))
            max(var(--recap-gutter), var(--gb-safe-left));
    }
    .landscape-recap .recap-layout {
        display: contents;
    }
    .landscape-recap .recap-layout:not(:has(.recap-powerups)) .recap-footer {
        grid-column: 1 / 3;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .recap-inspector,
    .recap-map,
    .compact-recap :is(.recap-standings, .recap-footer) {
        animation: recap-in 200ms ease-out;
    }
    @keyframes recap-in {
        from {
            opacity: 0.6;
            translate: 0 0.25rem;
        }
    }
}
</style>
