<template>
    <section class="finish-screen" :data-testid="finalResultsReady ? 'match-results' : undefined" aria-label="Completed expedition">
        <header class="finish-topbar">
            <div class="finish-topbar-inner">
                <UiWordmark class="finish-brand" />
                <h1 v-if="champion" class="finish-title">Expedition Complete</h1>
                <SocketConnectionStatus v-if="finished" class="finish-connection" />
                <div ref="controls" class="finish-controls">
                    <UiSoundButton v-if="!compactJourney" class="finish-control" />
                    <button
                        v-if="champion && compactJourney"
                        ref="journeyButton"
                        class="finish-control journey-button"
                        type="button"
                        title="Journey Map"
                        aria-label="Journey Map"
                        aria-haspopup="dialog"
                        :aria-expanded="journeyOpen"
                        @click="journeyOpen = true"
                    >
                        <UiIcon name="map" /><span><span class="journey-prefix">Journey </span>Map</span>
                    </button>
                    <button
                        v-if="ui.fullscreenAvailable"
                        class="finish-control"
                        type="button"
                        :aria-label="ui.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                        @click="ui.toggleFullscreen()"
                    >
                        <UiIcon :name="ui.isFullscreen ? 'shrink' : 'fullscreen'" />
                    </button>
                    <button class="finish-control finish-leave" type="button" aria-label="Leave lobby" @click="emit('leaveLobby')"><UiIcon name="leave" /></button>
                </div>
            </div>
        </header>

        <div v-show="champion" class="finish-layout">
            <div class="finish-overview" :class="{ 'finish-overview-podium': podiumLeads && champion && !champion.solo }">
                <header v-if="champion && (!phone || champion.solo)" class="finish-hero">
                    <div class="finish-identity">
                        <p v-if="lobbySettings?.endedEarly" class="finish-champion-label">Match ended early</p>
                        <p v-else class="finish-champion-label">{{ champion.solo ? "Solo expedition" : champion.leaders.length === 1 ? "Champion" : "Shared champions" }}</p>
                        <ul class="finish-champions" :tabindex="champion.leaders.length > 1 ? 0 : undefined" aria-label="Winning players">
                            <li v-for="leader in champion.leaders" :key="leader.id" :title="leader.name">{{ leader.name }}</li>
                        </ul>
                        <p class="finish-champion-points">
                            <strong>{{ champion.points.toLocaleString() }}</strong> {{ champion.leaders.length > 1 ? "points each" : "points" }}
                        </p>
                    </div>
                    <div class="finish-trophy" aria-hidden="true"><GameplayFinishChampionTrophy /></div>
                </header>
                <div v-show="podiumLeads && champion && !champion.solo" ref="podiumHost" class="finish-podium">
                    <p v-if="phone && lobbySettings?.endedEarly" class="finish-champion-label">Match ended early</p>
                </div>
                <GameplayFinishExpeditionJourney
                    :active="finished && !!champion"
                    :compact="compactJourney"
                    :open="journeyOpen"
                    :round="showLastRound ? lobbySettings?.currentRound : null"
                    @close="closeJourney"
                    @connection-target="emit('connectionTarget', $event)"
                />
            </div>

            <section v-if="champion" class="finish-results" :aria-labelledby="standingsId">
                <div class="finish-results-header">
                    <h2 :id="standingsId">
                        <span class="standings-emblem" aria-hidden="true"><UiIcon name="trophy" /></span
                        ><span :class="{ 'sr-only': hasLastRound }">{{ showLastRound ? `Round ${lobbySettings?.currentRound} results` : "Final Standings" }}</span>
                    </h2>
                    <div v-if="hasLastRound" class="finish-views" role="group" aria-label="Results view">
                        <button type="button" aria-label="Final standings" :aria-pressed="!showLastRound" @click="lastRoundOpen = false">
                            Final<span class="view-suffix"> Standings</span>
                        </button>
                        <button type="button" :aria-pressed="showLastRound" @click="lastRoundOpen = true">Last Round</button>
                    </div>
                    <p v-if="ownResult" class="personal-place">
                        <span>{{ showLastRound ? "Your round" : champion.solo ? "Your score" : "Your result" }}</span>
                        <strong v-if="!champion.solo"
                            >#{{ ownResult.rank }} <small>of {{ showLastRound ? lastRoundRanks.length : rankings.length }}</small></strong
                        >
                        <strong>{{ ownResult.score.toLocaleString() }} <small>pts</small></strong>
                    </p>
                </div>
                <div
                    v-show="!showLastRound"
                    ref="standings"
                    class="finish-standings"
                    :style="{ '--row-count': rowCount }"
                    tabindex="0"
                    role="region"
                    aria-label="Final standings and rematch readiness"
                >
                    <Teleport :to="podiumHost || 'body'" :disabled="!podiumLeads || !podiumHost">
                        <GameplayFinishExpeditionPodium
                            v-if="!champion.solo"
                            :rankings="rankings"
                            :revealed="!ceremony"
                            :compact="phone"
                            :crowned="phone && !lobbySettings?.endedEarly"
                        />
                    </Teleport>
                    <GameplayFinishTotalStatistics :ranked="animatedRankings" />
                    <PwaInstallBanner placement="results" :ready="resultsInstallReady" :match-key="finishedMatch" />
                    <GameplayFinishScoreRace
                        v-if="!ceremony && finalResultsReady && lobbySettings && rankings.length > 1"
                        :key="finishedMatch"
                        :rankings="rankings"
                        :rounds="lobbySettings.endResults"
                        :count="lobbySettings.currentRound"
                    />
                </div>
                <GameplayRoundStandings
                    v-if="showLastRound"
                    :key="finishedMatch"
                    class="finish-last-round"
                    view="round"
                    :overall="rankings"
                    :round="lastRound"
                    :guesses="lastRound"
                    :compact="compactJourney"
                    round-only
                />
            </section>

            <aside v-if="finished && champion" class="finish-staging" aria-label="Next match settings and rematch">
                <div class="finish-next-settings">
                    <LobbySetupDisplaySettings compact>
                        <template #edit>
                            <button
                                v-if="lobby.isPlayerAdmin()"
                                class="finish-control settings-pill-btn"
                                type="button"
                                aria-label="Rematch settings"
                                title="Rematch settings"
                                :disabled="!socket.isConnected || !socket.isOnline || request.isStartPending"
                                @click="lobby.modifySettingsModal = true"
                            >
                                <UiIcon name="settings" />
                                <span class="settings-pill-label">Edit</span>
                            </button>
                        </template>
                    </LobbySetupDisplaySettings>
                </div>
                <footer class="finish-rematch">
                    <LobbyRoomStartGame replay :cue-active="!ceremony">
                        <template #tools>
                            <Teleport :to="controls || 'body'" :disabled="!controls || !phone"><LobbyRoomInviteLink class="finish-invite" /></Teleport>
                        </template>
                    </LobbyRoomStartGame>
                </footer>
            </aside>
        </div>

        <div v-if="!champion" class="finish-pending" role="status">
            <div class="pending-card">
                <UiIcon name="trophy" />
                <h1>Expedition Complete</h1>
                <p><span class="spinner" aria-hidden="true" />Confirming final standings…</p>
            </div>
        </div>
        <LobbySettingsDialog v-model:open="lobby.modifySettingsModal" />
        <GameplayFinishGameWinner v-if="ceremony" :key="ceremony.key" :leaders="ceremony.leaders" :points="ceremony.points" :solo="ceremony.solo" @dismiss="dismissCeremony" />
    </section>
</template>

<script setup lang="ts">
import { rankRoundResults } from "~/utils/resultUtils";

const emit = defineEmits<{ leaveLobby: []; connectionTarget: [element: HTMLElement | null] }>();
const standingsId = useId();
const lobby = useLobbyStore();
const socket = useWebSocketStore();
const ui = useUIManagerStore();
const game = useGameMode();
const request = useRequestState();
const player = usePlayerInfo();
const { lobbySettings, finalResultsReady } = useLobbyState();
const { getPlayerNameFromID } = usePlayerLookup();
const { measurements } = useMobileViewport();
const landscape = computed(() => measurements.value?.orientation === "landscape");
const phone = computed(() => {
    const { layoutWidth = Infinity, layoutHeight = Infinity } = measurements.value ?? {};
    return landscape.value ? layoutHeight <= 540 : layoutWidth <= 600;
});
const podiumLeads = computed(() => landscape.value || phone.value);
const controls = useTemplateRef("controls");
const standings = useTemplateRef("standings");
const podiumHost = useTemplateRef("podiumHost");
const journeyButton = useTemplateRef("journeyButton");
const journeyOpen = ref(false);
const compactJourney = ref(false);
const finishedVisit = ref(0);
const finished = computed(() => game.modeLogic.currentState === "FINISHED" && lobbySettings.value?.phase === "FINISHED");
const { ceremony, champion, rankings, dismiss } = useWinnerCeremony(
    () => lobbySettings.value,
    () => game.modeLogic.currentState,
    () => finalResultsReady.value,
    getPlayerNameFromID
);
// Newcomers join the table without a score, so they need room as well.
const rowCount = computed(() => {
    const scored = new Set(rankings.value.map(({ id }) => id));
    const newcomers = Object.entries(lobbySettings.value?.playerList ?? {}).filter(([id, member]) => !scored.has(id) && (member.connected || member.ready));
    return rankings.value.length + newcomers.length;
});
const finishedMatch = computed(() => {
    const snapshot = lobbySettings.value;
    return snapshot ? JSON.stringify([snapshot.ID, snapshot.gameId ?? finishedVisit.value]) : "";
});
const lastRound = computed(() => {
    const snapshot = lobbySettings.value;
    return snapshot?.endResults[snapshot.currentRound] ?? {};
});
const lastRoundRanks = computed(() => rankRoundResults(lastRound.value));
const hasLastRound = computed(() => lastRoundRanks.value.length > 0);
const lastRoundOpen = ref(false);
const showLastRound = computed(() => lastRoundOpen.value && hasLastRound.value);
watch(finishedMatch, () => (lastRoundOpen.value = false));
const ownResult = computed(() => (showLastRound.value ? lastRoundRanks.value : rankings.value).find(({ id }) => id === player.value.ID));
const finalTally = useScoreAnimation();
const animatedRankings = useStandingsMotion(
    () => rankings.value,
    () => lastRound.value,
    () => finalTally.progress.value,
    () => (lobbySettings.value?.currentRound ?? 0) <= 1
);
watch(
    ceremony,
    (next, previous) => {
        // Prime the previous standings beneath the celebration. Going backwards
        // on dismissal makes the players swap places twice.
        if (next) finalTally.prime();
        else if (previous && finished.value) finalTally.start(100);
        else finalTally.finish();
    },
    { immediate: true }
);
const resultsInstallReady = computed(
    () =>
        finished.value &&
        finalResultsReady.value &&
        !!ownResult.value &&
        !ceremony.value &&
        !journeyOpen.value &&
        !lobby.modifySettingsModal &&
        !lobby.isPlayerReady &&
        !request.isReadyPending &&
        !request.isStartPending &&
        socket.isOnline &&
        socket.isConnected
);
const dismissCeremony = async () => {
    dismiss();
    await nextTick();
    const focused = document.activeElement;
    if (finished.value && standings.value?.getClientRects().length && (!focused || focused === document.body || !focused.getClientRects().length)) {
        standings.value.focus({ preventScroll: true });
    }
};
const closeJourney = async () => {
    journeyOpen.value = false;
    await nextTick();
    if (finished.value) journeyButton.value?.focus({ preventScroll: true });
};
watch(finished, (active) => {
    if (active) finishedVisit.value++;
    else journeyOpen.value = false;
});

let viewport: MediaQueryList | undefined;
const syncViewport = () => (compactJourney.value = viewport?.matches ?? false);
onMounted(() => {
    viewport = window.matchMedia("(orientation: portrait), (max-width: 850px), (max-height: 540px)");
    syncViewport();
    viewport.addEventListener("change", syncViewport);
});
onBeforeUnmount(() => viewport?.removeEventListener("change", syncViewport));
</script>

<style scoped>
.finish-screen {
    --finish-gold: #ffda84;
    --finish-space: clamp(0.625rem, 2.2dvh, 1.65rem);
    --finish-gap: clamp(0.5rem, 1.9dvh, 1.4rem);
    --finish-padding: clamp(0.675rem, 1.75dvh, 1.4rem);
    --finish-radius: clamp(1rem, 1.55vw, 1.4rem);
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: var(--gb-viewport-height);
    overflow: clip;
    background:
        linear-gradient(180deg, #010610c9, #030b154d 42%, #030b15bd),
        url("/images/orbit-night.webp") center / cover no-repeat var(--gb-bg);
    color: var(--gb-text);
    font-variant-numeric: tabular-nums;
}
.finish-topbar {
    padding-top: max(0.55rem, var(--gb-safe-top));
}
.finish-topbar-inner,
.finish-layout {
    width: 100%;
    max-width: 98rem;
    margin-inline: auto;
    padding-inline: max(var(--finish-space), var(--gb-safe-left)) max(var(--finish-space), var(--gb-safe-right));
}
.finish-topbar-inner,
.finish-controls,
.finish-results-header,
.finish-results-header h2,
.personal-place {
    display: flex;
    align-items: center;
}
.finish-topbar-inner {
    gap: clamp(0.5rem, 1.35vw, 1.35rem);
    min-height: 3rem;
}
.finish-topbar-inner .finish-brand {
    font-size: clamp(1rem, 2vw, 1.55rem);
}
.finish-title {
    padding-inline-start: 1em;
    border-left: 1px solid var(--gb-menu-border);
    font-size: clamp(1rem, 1.5vw, 1.35rem);
    font-weight: 750;
}
.finish-connection,
.finish-controls {
    margin-inline-start: auto;
}
.finish-connection + .finish-controls {
    margin-inline-start: 0;
}
.finish-connection.badge-success {
    border-color: transparent;
    background: none;
    color: var(--gb-accent);
}
.finish-controls {
    gap: 0.4rem;
}
.finish-control,
.finish-invite :deep(.btn) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    gap: 0.42rem;
    min-width: 44px;
    min-height: 44px;
    padding: 0.28rem 0.72rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    box-shadow: none;
    color: var(--gb-text);
    font-size: 0.85rem;
    font-weight: 720;
    line-height: 1.15;
}
.finish-control:enabled:hover,
.finish-control[href]:hover,
.finish-invite :deep(.btn:enabled:hover) {
    border-color: var(--gb-text);
    background: var(--gb-raised);
}
.finish-control:disabled {
    opacity: 0.55;
}
.finish-leave {
    color: var(--gb-danger);
}
.finish-layout {
    display: grid;
    grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.06fr);
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-areas:
        "overview standings"
        "overview staging";
    gap: var(--finish-gap);
    min-height: 0;
    padding-block: var(--finish-space) max(var(--finish-space), var(--gb-safe-bottom));
}
.finish-overview {
    grid-area: overview;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--finish-gap);
    min-width: 0;
    min-height: 0;
}
.finish-overview-podium {
    grid-template-rows: auto auto minmax(0, 1fr);
}
.finish-hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    min-height: 0;
    padding-inline: var(--finish-padding);
}
.finish-identity {
    min-width: 0;
    text-shadow: 0 2px 12px #020916;
}
.finish-champion-label {
    color: var(--finish-gold);
    font-size: clamp(0.8rem, 1.3vw, 1rem);
    line-height: 1.25;
    font-weight: 765;
    letter-spacing: -0.02em;
}
.finish-champions {
    max-height: 2.12em;
    padding-block-end: 0.02em;
    margin-block: 0.05em 0.12em;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    font: 890 clamp(2rem, min(4vw, 6.7dvh), 4.5rem) / 1.05 var(--gb-font-display);
    letter-spacing: -0.055em;
    list-style: none;
}
.finish-champions:has(li:nth-child(2)) {
    font-size: clamp(1.38rem, min(3.2vw, 4.5dvh), 2.6rem);
}
.finish-champions li {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}
.finish-champion-points {
    display: flex;
    align-items: baseline;
    gap: 0.32em;
    line-height: 1.2;
    font-size: clamp(0.85rem, 1.4vw, 1.25rem);
    color: var(--gb-text);
    font-weight: 630;
}
.finish-champion-points strong {
    color: var(--gb-accent);
    font-size: 1.35em;
    font-weight: 820;
    letter-spacing: -0.045em;
}
.finish-trophy {
    width: clamp(6.7rem, min(15vw, 20dvh), 14rem);
    aspect-ratio: 1;
    background: radial-gradient(circle, #ffca6238, transparent 70%);
}
.finish-trophy svg {
    width: 100%;
    filter: drop-shadow(0 6px 12px #030b158c);
}
.finish-results,
.finish-staging,
.pending-card {
    display: grid;
    min-width: 0;
    min-height: 0;
    border: 1px solid var(--gb-menu-border);
    border-radius: var(--finish-radius);
    background: var(--gb-menu-panel);
    box-shadow: 0 10px 32px #01081154;
}
.finish-results {
    grid-area: standings;
    grid-template-rows: auto minmax(0, 1fr);
    overflow: hidden;
    container: results / inline-size;
}
.finish-results-header {
    justify-content: space-between;
    gap: 0.42rem;
    padding: var(--finish-padding);
    border-bottom: 1px solid var(--gb-menu-border);
}
.finish-results-header h2 {
    flex: none;
    gap: 0.4em;
    font-weight: 830;
    font-size: clamp(1.06rem, 1.95vw, 1.58rem);
    letter-spacing: -0.045em;
}
.standings-emblem {
    display: inline-grid;
    place-items: center;
    color: var(--finish-gold);
}
.personal-place {
    justify-content: end;
    flex-wrap: wrap;
    gap: 0.15rem 0.52rem;
    color: var(--gb-muted);
    font-size: clamp(0.72rem, 1.05vw, 0.94rem);
    line-height: 1.15;
}
.personal-place strong {
    color: var(--gb-accent);
    font-weight: 790;
    white-space: nowrap;
}
.personal-place small {
    color: var(--gb-muted);
    font-weight: 600;
    font-size: 0.84em;
}
.finish-standings {
    display: flex;
    flex-direction: column;
    container: standings / inline-size;
    min-height: 0;
    padding: 0 var(--finish-padding) var(--finish-padding);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
}
.finish-standings:focus-visible {
    outline-offset: -3px;
}
.finish-standings :deep(.expedition-podium) {
    margin-block: var(--finish-padding) 0.35rem;
}
.finish-standings > :not(.race-space) {
    flex-shrink: 0;
}
.finish-views {
    display: flex;
    flex: none;
    gap: 0.15rem;
    margin-inline-end: auto;
    padding: 1px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-bg);
}
.finish-views button {
    position: relative;
    min-height: 2.5rem;
    padding: 0.2rem clamp(0.6rem, 2.2cqi, 0.95rem);
    border-radius: 999px;
    color: var(--gb-muted);
    font-size: clamp(0.78rem, 2.8cqi, 0.92rem);
    font-weight: 750;
    white-space: nowrap;
}
/* The bar stays slim while the touch area keeps its full height. */
.finish-views button::before {
    content: "";
    position: absolute;
    inset: -0.3rem 0;
}
.finish-views button:hover {
    color: var(--gb-text);
}
.finish-views button[aria-pressed="true"] {
    background: var(--gb-raised);
    color: var(--gb-accent);
    box-shadow: inset 0 0 0 1px #bcfb6466;
}
.finish-views button:focus-visible {
    outline-offset: -2px;
}
.finish-last-round {
    --recap-accent: var(--gb-accent);
    --recap-muted: var(--gb-muted);
    border: 0;
    border-radius: 0;
    background: none;
}
@media (orientation: portrait) and (max-width: 600px), (orientation: landscape) and (max-height: 540px) {
    .finish-results-header:has(.finish-views) {
        padding-block: 0.2rem;
    }
    .finish-views button {
        min-height: 2rem;
    }
    .finish-views button::before {
        inset-block: -0.4rem;
    }
}
@container results (max-width: 460px) {
    .view-suffix {
        display: none;
    }
}
.finish-staging {
    grid-area: staging;
}
.finish-next-settings,
.finish-rematch {
    min-width: 0;
    padding: var(--finish-padding);
}
.finish-next-settings:has(.settings-compact) {
    --compact-settings-padding: var(--finish-padding);
    --compact-settings-radius: calc(var(--finish-radius) - 1px) calc(var(--finish-radius) - 1px) 0 0;
    display: grid;
    padding: 0;
}
.finish-rematch {
    container: rematch / inline-size;
    border-top: 1px solid var(--gb-menu-border);
}
.settings-pill-btn {
    backdrop-filter: blur(8px);
}
.settings-pill-btn,
.finish-invite :deep(.btn) {
    min-width: 38px;
    min-height: 38px;
    padding: 0.22rem 0.7rem;
    font-size: 0.78rem;
}
.finish-pending {
    display: grid;
    place-items: center;
    padding: var(--finish-space);
}
.pending-card {
    justify-items: center;
    gap: 0.75rem;
    padding: clamp(1.2rem, 5.2vw, 3.25rem);
    text-align: center;
}
.pending-card > .ui-icon {
    color: var(--finish-gold);
    font-size: 2.5rem;
}
.pending-card p {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--gb-muted);
    font-size: 0.85rem;
}
@media (max-width: 920px) {
    .finish-title,
    .personal-place > span {
        @apply sr-only;
    }
}
@media (orientation: portrait), (max-width: 850px), (max-height: 540px) {
    .finish-screen {
        --finish-space: clamp(0.4rem, 1.7dvh, 1rem);
        --finish-gap: clamp(0.38rem, 1.45dvh, 0.9rem);
        --finish-padding: clamp(0.45rem, 1.4dvh, 0.95rem);
        --finish-radius: 1rem;
    }
    .finish-topbar {
        padding-top: max(0.25rem, var(--gb-safe-top));
    }
    .finish-topbar-inner {
        min-height: 2.55rem;
        gap: 0.4rem;
    }
    .finish-control,
    .finish-invite :deep(.btn) {
        min-width: 44px;
        min-height: 44px;
        padding-inline: 0.55rem;
        font-size: 0.76rem;
    }
    .finish-overview {
        grid-template-rows: minmax(0, 1fr);
    }
    .finish-identity .finish-champions {
        font-size: clamp(1.32rem, min(6.6vw, 4.6dvh), 2.65rem);
    }
    .finish-champion-label,
    .finish-champion-points {
        font-size: 0.8rem;
    }
    .finish-trophy {
        width: clamp(4.25rem, min(25vw, 12dvh), 7.5rem);
    }
    .finish-invite :deep(.invite-label) {
        display: none;
    }
    .finish-invite :deep(.invite-compact-label) {
        display: inline;
    }
}
@media (orientation: portrait) {
    .finish-screen {
        background-position: 64% center;
    }
    .finish-layout {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        grid-template-areas: "overview" "standings" "staging";
    }
    .finish-overview {
        grid-template-rows: auto;
    }
}
@media (orientation: landscape) and (max-width: 850px) and (min-height: 541px) {
    .finish-layout {
        grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
        grid-template-rows: minmax(0, 1fr) auto;
        grid-template-areas: "overview standings" "staging staging";
    }
    .finish-overview-podium {
        grid-template-rows: minmax(0, 1fr) auto;
    }
    .finish-staging {
        grid-template-columns: inherit;
        align-items: stretch;
        column-gap: 0;
    }
    .finish-next-settings:has(.settings-compact) {
        --compact-settings-radius: calc(var(--finish-radius) - 1px) 0 0 calc(var(--finish-radius) - 1px);
    }
    .finish-rematch {
        display: grid;
        align-content: center;
        padding-inline-start: var(--finish-padding);
        border-top: none;
        border-left: 1px solid var(--gb-menu-border);
    }
}
@media (max-width: 700px) {
    .finish-controls {
        container: actions / inline-size;
        flex: 1;
        justify-content: flex-end;
        gap: 0.3rem;
    }
    .finish-control {
        gap: 0.32rem;
        white-space: nowrap;
    }
    .finish-connection.badge-success {
        padding: 0;
        margin-inline-start: 0;
    }
    .finish-connection.badge-success :deep(.connection-label) {
        @apply sr-only;
    }
    .standings-emblem {
        display: none;
    }
    .finish-results-header h2 {
        font-size: 0.9rem;
    }
    .personal-place {
        font-size: 0.69rem;
    }
}
@container actions (max-width: 330px) {
    .finish-control {
        padding-inline: 0.4rem;
        gap: 0.2rem;
    }
}
@container actions (max-width: 300px) {
    .journey-prefix {
        display: none;
    }
}
@container actions (max-width: 250px) {
    .journey-button span {
        display: none;
    }
}
@container rematch (max-width: 17rem) {
    .finish-invite :deep(.invite-compact-label) {
        display: none;
    }
}
@media (max-width: 485px) {
    .finish-brand :deep(span) {
        @apply sr-only;
    }
    .finish-connection {
        font-size: 0.68rem;
        padding-inline: 0.32rem;
        white-space: normal;
        max-width: 6.25rem;
    }
}
@media (max-width: 360px) {
    .finish-topbar-inner:has(.finish-connection:not(.badge-success)) .finish-brand {
        @apply sr-only;
    }
}

/* Phones in either orientation: the podium names the champion, invite tools
   join the top bar and the standings get the remaining height. */
@media (orientation: landscape) and (max-height: 540px), (orientation: portrait) and (max-width: 600px) {
    .finish-brand :deep(span),
    .finish-connection.badge-success :deep(.connection-label),
    .finish-rematch :deep(.ready-heading h2) {
        @apply sr-only;
    }
    .finish-invite {
        order: -1;
        gap: 2px;
    }
    .finish-podium {
        display: flex;
        flex-direction: column;
        min-height: 0;
    }
    .finish-podium :deep(.expedition-podium) {
        flex: 1;
    }
    .finish-podium > .finish-champion-label {
        text-align: center;
    }
    .finish-standings {
        --head-height: 1.6rem;
        --row-height: 1.8rem;
        --room: calc(100cqh - var(--head-height) - var(--finish-padding) - 1px - var(--row-count) * var(--row-height));
        container-type: size;
        /* A glow at the bottom edge until the last row is reached. */
        background:
            linear-gradient(transparent, var(--gb-surface) 65%) bottom / 100% 3rem no-repeat local,
            linear-gradient(transparent, #bcfb6433) bottom / 100% 1.6rem no-repeat;
    }
    .finish-standings :deep(.place-col) {
        width: 2.8rem;
    }
    /* A short list fills the panel unless the score progression fits below it. */
    .finish-standings :deep(.total-table td) {
        height: var(--row-height);
        padding-block: 0.15rem;
    }
    .finish-standings:not(:has(.install-promotion)) :deep(.total-table td) {
        height: min(2.75rem, var(--row-height) + clamp(0px, (9.2rem - var(--room)) * 999, max(0px, var(--room) / var(--row-count))));
    }
    .finish-standings :deep(.total-table) {
        font-size: 0.83rem;
    }
    .finish-standings :deep(.total-table tbody th) {
        padding-block: 0.15rem;
    }
    .finish-standings :deep(.total-table thead th) {
        height: var(--head-height);
        padding-block: 0;
        z-index: 2;
    }
    .finish-standings :deep(.total-table thead th),
    .finish-standings :deep(.final-readiness),
    .finish-standings :deep(.self-label),
    .personal-place small {
        font-size: 0.7rem;
    }
    .finish-standings :deep(.self-label) {
        flex: none;
    }
    .finish-standings :deep(.final-name) {
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.05;
    }
    @container standings (max-width: 300px) {
        .finish-standings :deep(.total-table) {
            font-size: 0.78rem;
        }
        .finish-standings :deep(.place-col) {
            width: 2.5rem;
        }
        .finish-standings :deep(.score-col) {
            width: 3.3rem;
        }
        .finish-standings :deep(.ready-col) {
            width: 3.6rem;
        }
        .finish-standings :deep(.self-label) {
            @apply sr-only;
        }
    }
    /* The player's own row stays in view while the others scroll. */
    .finish-standings :deep(.own-row > *) {
        position: sticky;
        z-index: 1;
        inset-block: calc(var(--head-height) - 1px) calc(-1 * var(--finish-padding));
        background: color-mix(in srgb, var(--gb-accent) 13%, var(--gb-surface));
    }
    .finish-rematch :deep(.ready-check) {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        column-gap: 0.4rem;
    }
    .finish-rematch :deep(.ready-actions) {
        margin: 0;
    }
    .finish-rematch :deep(.ready-actions > button) {
        min-height: 52px;
        padding-inline: 0.35rem;
        gap: 0.3rem;
    }
    .finish-rematch :deep(.ready-feedback) {
        grid-column: 1 / -1;
    }
    .finish-rematch :deep(.ready-check:has(.has-start) .ready-heading) {
        @apply sr-only;
    }
    .finish-rematch :deep(.has-start) {
        grid-column: 1 / -1;
    }
}
@media (orientation: portrait) and (max-width: 600px) {
    .finish-screen {
        --finish-padding: 0.5rem;
        --finish-gap: 0.45rem;
        --finish-space: 0.6rem;
    }
    .finish-layout {
        padding-block-start: 0.3rem;
    }
    .finish-results-header {
        padding-block: 0.42rem;
    }
    .finish-results-header h2 {
        font-size: 0.95rem;
    }
    .personal-place {
        font-size: 0.8rem;
    }
    .finish-podium {
        height: clamp(6.6rem, 18dvh, 10.5rem);
    }
    /* One settings row: region and rules on the left, the two buttons on the right. */
    .finish-next-settings :deep(.settings-compact) {
        gap: 0.1rem 0.5rem;
        grid-template-areas: "region region tools" "stats rules tools";
        grid-template-columns: auto minmax(0, 1fr) auto;
        padding-block: 0.3rem;
    }
    .finish-next-settings :deep(.settings-compact:has(.compact-rule-chip:nth-child(3))) {
        grid-template-areas: "region region tools" "stats stats tools" "rules rules tools";
    }
    .finish-next-settings :deep(.compact-settings-head) {
        display: contents;
    }
    .finish-next-settings :deep(.compact-region) {
        grid-area: region;
        align-self: end;
    }
    .finish-next-settings :deep(.compact-region-text) {
        display: flex;
        align-items: baseline;
        gap: 0.4rem;
    }
    .finish-next-settings :deep(.compact-region-text strong) {
        font-size: 0.92rem;
    }
    .finish-next-settings :deep(.compact-meta) {
        flex: none;
        font-size: 0.72rem;
    }
    .finish-next-settings :deep(.compact-settings-tools) {
        grid-area: tools;
        gap: 0.3rem;
    }
    .finish-next-settings :deep(.compact-stats) {
        grid-area: stats;
        display: flex;
        gap: 0.55rem;
        padding: 0;
    }
    .finish-next-settings :deep(.compact-stats > div) {
        gap: 0.2rem;
        border: 0;
    }
    /* Icons replace the visible labels here, screen readers still get the text. */
    .finish-next-settings :deep(.compact-stats dt) {
        gap: 0;
        font-size: 0;
    }
    .finish-next-settings :deep(.compact-stats .ui-icon) {
        display: block;
        width: 0.85rem;
        height: 0.85rem;
    }
    .finish-next-settings :deep(.compact-tool-btn .ui-icon) {
        display: none;
    }
    .finish-next-settings :deep(.compact-stats dd),
    .finish-next-settings :deep(.compact-rules) {
        font-size: 0.8rem;
    }
    .finish-next-settings :deep(.compact-rules) {
        grid-area: rules;
        flex-wrap: wrap;
        justify-content: start;
        gap: 0 0.25rem;
    }
    .finish-next-settings :deep(.compact-rule-chip + .compact-rule-chip::before) {
        margin-inline-end: 0.25rem;
    }
    .finish-rematch :deep(.ready-status) {
        font-size: 0.8rem;
    }
    .finish-rematch :deep(.ready-actions > button) {
        font-size: 1rem;
    }
}
@media (orientation: portrait) and (max-width: 340px) {
    .finish-topbar-inner:has(.finish-invite button:nth-child(3)) .finish-brand,
    .finish-next-settings :deep(.compact-meta) {
        @apply sr-only;
    }
    .finish-next-settings :deep(.settings-compact:not(:has(.compact-rule-chip:nth-child(3)))) {
        grid-template-areas: "region rules tools" "stats stats tools";
        grid-template-columns: minmax(0, 1fr) auto auto;
    }
    .finish-next-settings :deep(.compact-rules) {
        font-size: 0.72rem;
    }
    .finish-next-settings .settings-pill-btn .ui-icon {
        display: none;
    }
    .finish-rematch :deep(.ready-actions > button) {
        font-size: 0.88rem;
    }
}

@media (orientation: landscape) and (max-height: 540px) {
    .finish-screen:has(.finish-results) {
        --finish-padding: 0.32rem;
        --finish-gap: 0.32rem;
        grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        grid-template-areas: "tools standings" "overview standings" "staging standings";
        gap: var(--finish-gap);
        padding: max(0.3rem, var(--gb-safe-top)) max(0.35rem, var(--gb-safe-right)) max(0.3rem, var(--gb-safe-bottom)) max(0.35rem, var(--gb-safe-left));
    }
    /* Native sharing adds a sixth 44px tool beside the connection dot. */
    .finish-screen:has(.finish-invite button:nth-child(3)) {
        grid-template-columns: minmax(290px, 0.92fr) minmax(0, 1.08fr);
    }
    .finish-layout {
        display: contents;
    }
    .finish-screen:has(.finish-results) .finish-topbar {
        grid-area: tools;
        padding: 0;
    }
    .finish-topbar-inner {
        padding: 0;
        gap: 0.25rem;
    }
    .finish-brand,
    .finish-title {
        @apply sr-only;
    }
    .finish-connection {
        margin: 0;
        padding: 0;
        font-size: 0.69rem;
    }
    .finish-controls {
        container: actions / inline-size;
        flex: 1;
        justify-content: space-between;
        gap: 2px;
        overflow-x: auto;
        scrollbar-width: thin;
    }
    .finish-results-header h2 {
        font-size: clamp(0.85rem, 2.1vw, 1.05rem);
    }
    .finish-results-header {
        padding: 0.5rem;
    }
    /* Active rules share the line with the round, time and guess counts. */
    .finish-next-settings :deep(.settings-compact) {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.12rem 0.4rem;
    }
    .finish-next-settings :deep(.compact-settings-head) {
        grid-column: 1 / -1;
    }
    .finish-next-settings :deep(.compact-stats) {
        align-items: center;
        padding: 0;
    }
    .finish-next-settings :deep(.compact-stats:last-child) {
        grid-column: 1 / -1;
    }
    .finish-next-settings :deep(.compact-stats dt),
    .finish-next-settings :deep(.compact-rules) {
        font-size: 0.7rem;
    }
    .finish-next-settings :deep(.compact-rules) {
        flex-wrap: wrap;
        gap: 0 0.25rem;
    }
    .finish-next-settings :deep(.compact-rule-chip + .compact-rule-chip::before) {
        margin-inline-end: 0.25rem;
    }
    /* Long rule lists and narrow panels swap the stat labels for icons. */
    .finish-next-settings :deep(.settings-compact:has(.compact-rule-chip:nth-child(3))) {
        grid-template-columns: auto minmax(0, 1fr);
    }
    .finish-next-settings :deep(.compact-stats:has(+ .compact-rules > :nth-child(3))) {
        display: flex;
        gap: 0.5rem;
    }
    .finish-next-settings :deep(.compact-stats:has(+ .compact-rules > :nth-child(3)) > div) {
        border: 0;
    }
    .finish-next-settings :deep(.compact-stats:has(+ .compact-rules > :nth-child(3)) dt) {
        gap: 0;
        font-size: 0;
    }
    .finish-next-settings :deep(.compact-stats:has(+ .compact-rules > :nth-child(3)) .ui-icon) {
        display: block;
        width: 0.85rem;
        height: 0.85rem;
    }
    @container rematch-settings (max-width: 310px) {
        .finish-next-settings :deep(.compact-stats dt) {
            gap: 0;
            font-size: 0;
        }
        .finish-next-settings :deep(.compact-stats .ui-icon) {
            display: block;
            width: 0.85rem;
            height: 0.85rem;
        }
    }
    @container rematch (max-width: 18rem) {
        .finish-rematch :deep(.ready-actions > button) {
            font-size: 0.8rem;
            white-space: normal;
        }
        .finish-rematch :deep(.ready-status .status-dot) {
            display: none;
        }
    }
}
/* Native sharing leaves less room for the map label. */
@container actions (max-width: 355px) {
    .finish-controls:has(.finish-invite button:nth-child(3)) .journey-button span {
        display: none;
    }
}
</style>
