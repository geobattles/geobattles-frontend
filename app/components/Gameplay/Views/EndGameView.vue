<template>
    <section class="finish-screen" :data-testid="finalResultsReady ? 'match-results' : undefined" aria-label="Completed expedition">
        <header class="finish-topbar">
            <div class="finish-topbar-inner">
                <UiWordmark class="finish-brand" />
                <h1 v-if="champion" class="finish-title">Expedition Complete</h1>
                <SocketConnectionStatus v-if="finished" class="finish-connection" />
                <div class="finish-controls">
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
            <div class="finish-overview" :class="{ 'finish-overview-podium': landscape && champion && !champion.solo }">
                <header v-if="champion" class="finish-hero">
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
                    <div class="finish-trophy" aria-hidden="true"><GameplayChampionTrophy /></div>
                </header>
                <div v-show="landscape && champion && !champion.solo" ref="podiumHost" class="finish-podium" />
                <GameplayExpeditionJourney
                    :active="finished && !!champion"
                    :compact="compactJourney"
                    :open="journeyOpen"
                    @close="closeJourney"
                    @connection-target="emit('connectionTarget', $event)"
                />
            </div>

            <section v-if="champion" class="finish-results" aria-labelledby="standingsId">
                <div class="finish-results-header">
                    <h2 :id="standingsId">
                        <span class="standings-emblem" aria-hidden="true"><UiIcon name="trophy" /></span><span>Final Standings</span>
                    </h2>
                    <p v-if="ownResult" class="personal-place">
                        <span>{{ champion.solo ? "Your score" : "Your result" }}</span>
                        <strong v-if="!champion.solo"
                            >#{{ ownResult.rank }} <small>of {{ rankings.length }}</small></strong
                        >
                        <strong>{{ ownResult.score.toLocaleString() }} <small>pts</small></strong>
                    </p>
                </div>
                <div ref="standings" class="finish-standings" tabindex="0" role="region" aria-label="Final standings and rematch readiness">
                    <Teleport :to="podiumHost || 'body'" :disabled="!landscape || !podiumHost">
                        <GameplayExpeditionPodium v-if="!champion.solo" :rankings="rankings" :revealed="!ceremony" :compact="landscape" />
                    </Teleport>
                    <GameplayTotalStatistics :ranked="animatedRankings" />
                    <details v-if="lastRoundHasModifiers" :key="finishedMatch" class="last-round-points">
                        <summary>Round {{ lobbySettings?.currentRound }} points <UiIcon name="chevron-up" /></summary>
                        <GameplayRoundStandings view="round" :overall="rankings" :round="lastRound" :guesses="lastRound" :compact="compactJourney" round-only />
                    </details>
                    <PwaInstallBanner placement="results" :ready="resultsInstallReady" :match-key="finishedMatch" />
                    <GameplayScoreRace
                        v-if="!ceremony && finalResultsReady && lobbySettings && rankings.length > 1"
                        :key="finishedMatch"
                        :rankings="rankings"
                        :rounds="lobbySettings.endResults"
                        :count="lobbySettings.currentRound"
                    />
                </div>
            </section>

            <aside v-if="finished && champion" class="finish-staging" aria-label="Next match settings and rematch">
                <div class="finish-next-settings">
                    <LobbyDisplaySettings compact>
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
                    </LobbyDisplaySettings>
                </div>
                <footer class="finish-rematch">
                    <LobbyStartGame replay :cue-active="!ceremony">
                        <template #tools>
                            <LobbyInviteLink class="finish-invite" />
                        </template>
                    </LobbyStartGame>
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
        <GameplayGameWinner v-if="ceremony" :key="ceremony.key" :leaders="ceremony.leaders" :points="ceremony.points" :solo="ceremony.solo" @dismiss="dismissCeremony" />
    </section>
</template>

<script setup lang="ts">
import { roundPowerupEffects } from "~/utils/roundPowerups";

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
const ownResult = computed(() => rankings.value.find(({ id }) => id === player.value.ID));
const finishedMatch = computed(() => {
    const snapshot = lobbySettings.value;
    return snapshot ? JSON.stringify([snapshot.ID, snapshot.gameId ?? finishedVisit.value]) : "";
});
const lastRound = computed(() => {
    const snapshot = lobbySettings.value;
    return snapshot?.endResults[snapshot.currentRound] ?? {};
});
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
const lastRoundHasModifiers = computed(() => {
    const snapshot = lobbySettings.value;
    return (
        !!snapshot &&
        (roundPowerupEffects(snapshot, snapshot.currentRound, "APPLIED").length > 0 || Object.values(lastRound.value).some((row) => row.placeScr || row.dblScr || row.duelScr))
    );
});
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
.last-round-points {
    --recap-accent: var(--gb-accent);
    --recap-muted: var(--gb-muted);
    margin-block: 0.55rem;
}
.last-round-points summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    padding-inline: 0.78rem;
    border-radius: var(--gb-radius);
    background: var(--gb-raised);
    color: var(--gb-text);
    cursor: pointer;
    font-size: 0.87rem;
    font-weight: 720;
}
.last-round-points:not([open]) summary .ui-icon {
    rotate: 180deg;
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
/* On short phones the champion and ranked table already cover the podium.
   Leave space to see the other players' rematch status. */
@media (orientation: portrait) and (max-height: 650px) {
    .finish-standings :deep(.expedition-podium) {
        display: none;
    }
}
@media (orientation: landscape) and (max-width: 850px), (orientation: landscape) and (max-height: 540px) {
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
@media (orientation: landscape) and (max-height: 435px) {
    .finish-screen {
        --finish-padding: 0.375rem;
        --finish-space: 0.35rem;
        --finish-gap: 0.35rem;
    }
    .finish-topbar-inner {
        min-height: 36px;
    }
    .finish-hero {
        padding-inline: 0.25rem;
        gap: 0.2rem;
    }
    .finish-trophy {
        width: min(9vw, 18dvh);
    }
    .finish-identity .finish-champions {
        font-size: clamp(1rem, 4.85dvh, 1.4rem);
        max-height: 1.1em;
    }
    .finish-champion-label,
    .finish-champion-points {
        font-size: 0.69rem;
    }
    .finish-results-header h2 {
        font-size: clamp(0.85rem, 2.1vw, 1rem);
    }
}
</style>
