<template>
    <section class="round-recap" :class="{ 'compact-recap': compact, 'landscape-recap': compactLandscape }" :aria-labelledby="titleId">
        <div v-if="active && ascent !== null" class="return-flight" @click="skip">
            <GameplayCountdownOrbitFlight :ascent="ascent" @cancel="skip" />
            <button type="button" class="skip-ascent" :style="{ animationDuration: ASCENT_MS + 'ms' }" aria-label="Skip reveal">Skip <UiIcon name="arrow" /></button>
        </div>
        <header class="recap-header" :inert="ascent !== null">
            <div class="recap-header-inner">
                <span class="recap-brand"
                    ><img src="/images/emerald-mark.svg" width="28" height="30" alt="GeoBattles" /><span aria-hidden="true">Geo<b>Battles</b></span></span
                >
                <div class="round-progress">
                    <span :aria-label="'Round ' + round + ' of ' + roundCount"
                        ><span class="round-word">Round </span><b>{{ round }}</b> <span>/ {{ roundCount }}</span></span
                    >
                    <progress v-if="roundCount" :value="round" :max="roundCount" aria-label="Match progress" />
                </div>
                <div v-if="phone" ref="connectionSlot" class="recap-connection" />
                <div class="recap-controls" aria-label="Game controls">
                    <SocketConnectionStatus v-if="active && !online" />
                    <UiSoundButton v-if="!compact || online" class="recap-control recap-audio" />
                    <button
                        v-if="ui.fullscreenAvailable"
                        class="recap-control"
                        type="button"
                        :aria-label="ui.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                        @click="ui.toggleFullscreen()"
                    >
                        <UiIcon :name="ui.isFullscreen ? 'shrink' : 'fullscreen'" />
                    </button>
                    <GameplayLiveEndMatchControl phase="MID-ROUND" />
                    <button class="recap-control recap-leave" type="button" aria-label="Leave lobby" @click="emit('leaveLobby')"><UiIcon name="leave" /></button>
                </div>
            </div>
        </header>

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

                <footer class="recap-footer">
                    <div class="recap-advance">
                        <button v-if="host && round < roundCount" class="next-round" type="button" :disabled="!canAdvance" :aria-busy="advancing" @click="start">
                            <span v-if="advancing" class="spinner" aria-hidden="true" />
                            <span v-if="queued && !advancing && phone" class="queued-copy">{{ advanceLabel }}<small aria-hidden="true">Waiting for players</small></span>
                            <template v-else>{{ compact && startNote && !queued && !advancing ? "Next round unavailable" : advanceLabel }}</template>
                            <UiIcon v-if="!advancing && !queued && canAdvance" name="arrow" />
                        </button>
                        <p v-else class="round-wait" role="status">
                            <UiIcon :name="round >= roundCount ? 'trophy' : 'clock'" />
                            {{
                                round >= roundCount
                                    ? "Waiting for final standings"
                                    : online
                                      ? queued || advancing
                                          ? advanceLabel
                                          : "Waiting for the host"
                                      : "Waiting for connection"
                            }}
                        </p>
                    </div>
                    <p v-if="host && startNote" class="advance-note" :class="{ 'sr-only': phone && !online }" role="status">{{ startNote }}</p>
                </footer>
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
const ui = useUIManagerStore();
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
const connectionSlot = useTemplateRef("connectionSlot");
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
const state = computed(() => snapshot.value?.powerupState);
const queued = computed(() => !!state.value?.startRequested);
const advancing = computed(() => request.isStartPending || !!state.value?.starting);
const advanceLabel = computed(() => (advancing.value ? "Preparing next round…" : queued.value ? "Next round queued" : "Next Round"));
const startNote = computed(() => {
    if (round.value >= roundCount.value) return "";
    if (actions.startUnavailableReason) return actions.startUnavailableReason;
    if (!online.value) return "Reconnect to start the next round.";
    if (powerups.view.pending?.uncertain) return "Resolve the pending choice in Powerups to continue.";
    if (powerups.view.pending) return "Waiting for powerup confirmation.";
    return !state.value || !snapshot.value?.gameId ? "Waiting for round state…" : "";
});
const canAdvance = computed(() => active.value && host.value && round.value < roundCount.value && !startNote.value && !queued.value && !advancing.value);
const start = () => {
    if (canAdvance.value) actions.start();
};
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
.recap-header {
    background: var(--gb-menu-panel);
    border-block-end: 1px solid var(--gb-menu-border);
    padding-block-start: var(--gb-safe-top);
}
.recap-header-inner,
.recap-layout {
    width: 100%;
    max-width: 112rem;
    margin-inline: auto;
    padding-inline: max(var(--recap-gutter), var(--gb-safe-left)) max(var(--recap-gutter), var(--gb-safe-right));
}
.recap-header-inner {
    display: flex;
    align-items: center;
    gap: clamp(0.45rem, 2vw, 1.65rem);
    min-height: 3.65rem;
}
.recap-brand {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 0.43rem;
    font: italic 900 clamp(1rem, 2.45vw, 1.45rem) / 1 var(--gb-font-display);
    letter-spacing: -0.045em;
}
.recap-brand img {
    width: clamp(1.2rem, 2.9vw, 1.65rem);
    height: auto;
}
.recap-brand b,
.round-progress b {
    color: var(--gb-accent);
}
.round-progress {
    display: flex;
    align-items: center;
    gap: clamp(0.5rem, 2vw, 1.25rem);
    padding-inline-start: clamp(0.45rem, 2vw, 1.65rem);
    border-inline-start: 1px solid var(--gb-menu-border);
    font: 750 clamp(0.8rem, 1.52vw, 1rem) / 1 var(--gb-font-display);
    white-space: nowrap;
}
.round-progress b {
    font-size: 1.28em;
    font-variant-numeric: tabular-nums;
}
.round-progress progress {
    appearance: none;
    inline-size: clamp(3rem, 9vw, 7rem);
    block-size: 0.32rem;
    overflow: hidden;
    border: 0;
    border-radius: 1rem;
    background: var(--gb-raised);
    accent-color: var(--gb-accent);
}
.round-progress progress::-webkit-progress-bar {
    background: var(--gb-raised);
}
.round-progress progress::-webkit-progress-value {
    background: var(--gb-accent);
    border-radius: 1rem;
}
.round-progress progress::-moz-progress-bar {
    background: var(--gb-accent);
    border-radius: 1rem;
}
.recap-controls {
    display: flex;
    align-items: center;
    justify-content: end;
    min-width: 0;
    margin-inline-start: auto;
    gap: clamp(0.28rem, 1vw, 0.65rem);
}
.recap-controls :deep(.badge) {
    white-space: nowrap;
}
.recap-control {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 50%;
    background: var(--gb-menu-panel);
}
.recap-control:hover {
    border-color: var(--gb-line);
    background: var(--gb-raised);
}
.recap-leave {
    color: var(--gb-danger);
}
.recap-layout {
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
.recap-footer {
    display: grid;
    gap: 0.28rem;
    min-width: 0;
    text-align: center;
    grid-row: 4;
}
.recap-advance {
    display: flex;
    align-items: stretch;
    gap: 0.35rem;
    min-width: 0;
}
.next-round,
.round-wait {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.58em;
    flex: 1;
    min-width: 0;
    min-height: 52px;
    padding: 0.35rem 0.7rem;
    border: 1px solid var(--gb-scenic-action-border);
    border-radius: 999px;
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
    font: 830 clamp(0.97rem, 2.55vw, 1.18rem) / 1.15 var(--gb-font-display);
    letter-spacing: -0.025em;
}
.next-round:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.next-round:disabled,
.round-wait {
    border-color: var(--gb-menu-border);
    background: var(--gb-surface);
    box-shadow: none;
    color: var(--gb-muted);
    font-size: 0.89rem;
}
.advance-note {
    font-size: 0.7rem;
    line-height: 1.25;
    color: var(--gb-muted);
}
.compact-recap {
    --recap-gutter: clamp(0.32rem, 1.15vw, 0.65rem);
}
.compact-recap .recap-header-inner {
    min-height: 2.75rem;
    gap: clamp(0.32rem, 1.3vw, 0.72rem);
}
.compact-recap .recap-brand {
    font-size: clamp(0.9rem, 2.7vw, 1.16rem);
}
.recap-controls :deep(.end-match-control) {
    inline-size: 44px;
    block-size: 44px;
    border-radius: 999px;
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
.compact-recap .next-round,
.compact-recap .round-wait {
    min-height: 44px;
    padding: 0.25rem 0.55rem;
    font-size: clamp(0.82rem, 2.6vw, 1.04rem);
}
.compact-recap .next-round:disabled,
.compact-recap .round-wait {
    font-size: clamp(0.7rem, 2vw, 0.88rem);
}
@media (orientation: portrait) and (max-width: 600px) {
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
@media (orientation: portrait) and (max-width: 600px), (orientation: landscape) and (max-height: 540px) {
    .compact-recap .round-metrics,
    .recap-header-inner:has(.connection-strip) :is(.round-progress, .recap-brand),
    .recap-header-inner:has(.connection-strip) :deep(.badge),
    .recap-connection :deep(.connection-strip span) {
        @apply sr-only;
    }
    .recap-connection:not(:has(.connection-strip, .connection-failure-pill)) {
        display: none;
    }
    .recap-connection:has(.connection-strip) {
        flex: 1;
        min-width: 0;
    }
    .recap-connection :deep(.game-connection-banner) {
        position: static;
        width: auto;
    }
    .recap-connection :deep(.connection-strip) {
        gap: 0.3rem;
        padding: 0.25rem;
        border: 0;
        background: none;
        box-shadow: none;
        font-size: 0.77rem;
    }
    .queued-copy small {
        display: block;
        margin-top: 0.15rem;
        color: var(--gb-gold);
        font: 650 0.7rem / 1.15 var(--gb-font-display);
    }
    .compact-recap :is(.next-round:disabled, .round-wait) {
        font-size: 0.81rem;
        text-wrap: balance;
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
    .compact-recap .next-round:disabled,
    .compact-recap .round-wait {
        font-size: clamp(0.72rem, 3.2vw, 0.92rem);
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
.landscape-recap .recap-header-inner {
    min-height: 2.6rem;
}
.landscape-recap .recap-brand > span {
    @apply sr-only;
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
@media (max-width: 480px) {
    .compact-recap .round-progress {
        gap: 0.38rem;
        padding-inline-start: 0.4rem;
    }
    .compact-recap .round-progress progress {
        inline-size: clamp(1.5rem, 8vw, 2.8rem);
    }
    .recap-controls :deep(.badge) {
        padding-inline: 0.3rem;
        font-size: 0.65rem;
    }
    .recap-header-inner:has(.badge) .recap-brand > span {
        display: none;
    }
}
@media (max-width: 399px) {
    .recap-brand > span {
        @apply sr-only;
    }
    .recap-header-inner:has(.badge) .round-progress {
        @apply sr-only;
    }
}
@media (min-width: 400px) and (max-width: 520px) {
    .recap-brand > span {
        @apply sr-only;
    }
}
@media (max-width: 360px) {
    .recap-controls .recap-audio {
        display: none;
    }
}
@media (min-height: 480px) {
    .compact-recap .recap-header-inner,
    .compact-recap .next-round,
    .compact-recap .round-wait {
        min-height: 52px;
    }
}
/* Short phones: the header joins the map column so the standings use the full height. */
@media (orientation: landscape) and (max-height: 540px) {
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
    .landscape-recap .recap-header {
        position: relative;
        z-index: 3;
        grid-area: header;
        container: recap-header / inline-size;
        min-width: 0;
        padding: 0;
        border: 0;
        background: none;
    }
    .landscape-recap .recap-header-inner {
        gap: 0.45rem;
        min-height: 44px;
        padding-inline: 0.3rem 0;
    }
    .landscape-recap .round-progress {
        padding: 0;
        border: 0;
    }
    .landscape-recap .round-progress progress {
        @apply sr-only;
    }
    .landscape-recap .recap-layout:not(:has(.recap-powerups)) .recap-footer {
        grid-column: 1 / 3;
    }
    .landscape-recap :is(.next-round, .round-wait) {
        min-height: 52px;
    }
    .landscape-recap .next-round {
        gap: 0.3rem;
        padding-inline: 0.25rem;
        font-size: 0.83rem;
    }
    .landscape-recap .advance-note:not(.sr-only) {
        text-wrap: balance;
    }
}
/* Only the short landscape header is a container. A notch narrows it at any screen width. */
@container recap-header (max-width: 325px) {
    .landscape-recap .recap-brand {
        @apply sr-only;
    }
}
@container recap-header (max-width: 288px) {
    .landscape-recap .round-word {
        @apply sr-only;
    }
    .landscape-recap .recap-header-inner {
        gap: 0.3rem;
    }
}
@container recap-header (max-width: 235px) {
    .landscape-recap .recap-header-inner {
        gap: 0.2rem;
        padding-inline-start: 0;
    }
    .landscape-recap .recap-controls {
        gap: 0;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .next-round {
        transition:
            transform 140ms ease,
            box-shadow 140ms ease;
    }
    .next-round:enabled:active {
        transform: scale(0.98);
    }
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
