<template>
    <div
        id="gameplay_container"
        ref="gameplayRoot"
        class="gameplay-container"
        :class="{ 'is-compact-game': compactViewport, 'is-landscape-game': landscapeLayout, 'is-tight-game': tightLayout, 'has-full-map': mapModal }"
        :style="viewportStyle"
    >
        <GameplayMapGooglePanorama class="google-panorama" :inert="mapModal" />
        <GameplayMapPanoramaLoading :inert="mapModal" :active="playing" :round="roundKey" :quiet="mapRecovery?.visible" />
        <div v-if="compactViewport" class="mobile-edge-scrims" aria-hidden="true" />
        <div class="gameplay-chrome" :inert="mapModal">
            <GameplayLiveMenu
                ref="menu"
                :players="playerCount"
                :compact="compactViewport"
                :scores-open="scoreboardVisible"
                :scoreboard-id="scoreboardId"
                :can-return-to-start="canReturnToStart"
                @toggle-scores="toggleScores()"
                @leave-lobby-clicked="emit('leaveLobby')"
                @return-to-start="returnToStart()"
            >
                <section v-if="!compactViewport" class="round-hud" aria-label="Round status">
                    <div class="round-hud-content">
                        <p class="round-label">
                            <span>Round</span> <strong>{{ round }}</strong
                            ><span class="round-total"> / {{ roundCount }}</span>
                        </p>
                        <SocketConnectionStatus class="round-connection" />
                    </div>
                    <progress class="match-progress" :value="round" :max="Math.max(1, roundCount)" aria-label="Match progress" />
                </section>
                <div v-else class="compact-top-pills">
                    <div class="compact-round-cluster" aria-label="Round status">
                        <span class="compact-round-badge">
                            <img src="/images/emerald-mark.svg" width="16" height="17" alt="" aria-hidden="true" />
                            <span>
                                <span class="sr-only">Round </span>R<strong>{{ round }}</strong
                                >/{{ roundCount }}
                            </span>
                        </span>
                        <div ref="compactTimerHost" class="compact-timer-host" />
                    </div>
                    <div ref="headerScoresHost" class="header-scores-host" />
                </div>
            </GameplayLiveMenu>
            <Teleport :to="scoresHost || 'body'" :disabled="!scoresHost">
                <div class="gameplay-scores" :class="{ 'is-compact-scores': compactViewport, 'is-in-map': mapModal }">
                    <div v-if="compactViewport" class="round-score-strip">
                        <button
                            ref="scoresButton"
                            class="hud-button compact-scores-btn"
                            :class="{ 'is-active': scoreboardVisible, 'has-standing': tightLayout && ownStanding }"
                            type="button"
                            :aria-label="scoreToggleLabel"
                            :title="isScoreboardPeek ? 'Expand scores' : 'Compact scores'"
                            :aria-controls="scoreboardId"
                            :aria-expanded="!isScoreboardPeek"
                            @click="toggleScores"
                        >
                            <UiIcon name="trophy" />
                            <span v-if="tightLayout && ownStanding" class="own-standing" aria-hidden="true">
                                <template v-if="ownStanding.rank"
                                    ><strong>#{{ ownStanding.rank }}</strong> {{ ownStanding.distance }}</template
                                >
                                <template v-else>No guess</template>
                            </span>
                            <span v-else-if="playerCount > 1" class="scores-btn-count" aria-hidden="true">{{ playerCount }}</span>
                        </button>
                    </div>
                    <!-- Tucked scores stay rendered so rival guesses are still announced. -->
                    <aside
                        v-show="scoreboardVisible || scoresTucked"
                        :id="scoreboardId"
                        class="gameplay-scoreboard"
                        :class="{ 'scores-expanded': scoresExpanded, 'is-peek-drawer': isScoreboardPeek && !scoresTucked, 'is-tucked': scoresTucked }"
                        :aria-labelledby="scoreTitleId"
                    >
                        <header v-if="!compactViewport" class="scoreboard-header">
                            <h2 :id="scoreTitleId">Round scores</h2>
                            <div class="scoreboard-tools">
                                <button
                                    class="hud-button"
                                    type="button"
                                    :title="scoresExpanded ? 'Compact scores' : 'Expand scores'"
                                    :aria-label="scoresExpanded ? 'Compact scores' : 'Expand scores'"
                                    :aria-expanded="scoresExpanded"
                                    @click="scoresExpanded = !scoresExpanded"
                                >
                                    <UiIcon :name="scoresExpanded ? 'shrink' : 'fullscreen'" />
                                </button>
                                <button class="hud-button" type="button" aria-label="Hide round scores" title="Hide round scores" @click="closeScores">
                                    <UiIcon name="close" />
                                </button>
                            </div>
                        </header>
                        <header v-else-if="!isScoreboardPeek" class="compact-drawer-header">
                            <h2 :id="scoreTitleId">Round {{ round }} standings</h2>
                            <div class="compact-drawer-actions">
                                <span class="drawer-count">{{ playerCount }} {{ playerCount === 1 ? "player" : "players" }}</span>
                                <button class="drawer-close" type="button" aria-label="Compact round scores" title="Compact round scores" @click="collapseExpandedScores">
                                    <UiIcon name="close" />
                                </button>
                            </div>
                        </header>
                        <h2 v-else :id="scoreTitleId" class="sr-only">Round scores</h2>
                        <div
                            ref="scoreboardBody"
                            class="scoreboard-body"
                            :tabindex="scoresTucked ? undefined : 0"
                            :role="scoresTucked ? undefined : 'region'"
                            :aria-label="scoresTucked ? undefined : isScoreboardPeek ? 'Round scores, press Enter to expand' : 'Player scores'"
                            @click="onPeekClick"
                            @keydown.enter.self="onPeekClick"
                        >
                            <GameplayBattleRoyaleLiveStatistics v-if="game.currentMode === 'BattleRoyale'" :compact="compactViewport" :peek="isScoreboardPeek" player-hooks />
                            <GameplayCountryBattleLiveStatistics v-else />
                        </div>
                    </aside>
                </div>
            </Teleport>
        </div>
        <div v-show="playing && !compactViewport" class="street-timer-slot" :class="{ 'clear-of-scores': scoreboardVisible }">
            <Teleport :to="timerHost || 'body'" :disabled="!timerHost">
                <GameplayLiveRoundTimer
                    v-show="playing"
                    ref="roundTimer"
                    :compact="compactViewport"
                    :seconds="roundDeadline === null ? null : countdown"
                    :duration="fullRoundTime"
                />
            </Teleport>
        </div>
        <GameplayLiveGuessMapPanel
            ref="guessMap"
            :class="{ 'map-scores-open': mapModal && scoreboardVisible }"
            :mode="mapMode"
            :fullscreen="mapModal"
            :compact="compactViewport"
            :landscape="landscapeLayout"
            :playing="playing"
            :seconds="countdown"
            :lives="lives"
            :can-return-to-start="canReturnToStart"
            @open="openMap"
            @close="closeMap"
            @expand="toggleMapSize"
            @return-to-start="returnToStart()"
        />
        <p v-if="google.mapStatus === 'ready' && google.panoramaStatus === 'ready'" data-testid="maps-ready" class="sr-only">Map initialized and landscape available</p>
        <Teleport :to="connectionTarget || 'body'" :disabled="!mapModal || !connectionTarget">
            <div v-if="playing && countdown > 0 && countdown <= 5" class="last-seconds" aria-hidden="true" />
            <GameplayLiveDuelNotice class="live-duel-notice" :challengers="challengers" :round="round" :compact="compactViewport" />
            <GameplayMapRecovery ref="mapRecovery" class="gameplay-map-recovery" panorama :active="playing" />
        </Teleport>
    </div>
</template>
<script setup lang="ts">
import { formatGuessDistance, guessDistance, hasGuess, type LiveGuessFeedback } from "~/utils/resultUtils";

const emit = defineEmits<{ leaveLobby: []; connectionTarget: [target: HTMLElement | null] }>();
const game = useGameMode();
const ui = useUIManagerStore();
const google = useGoogleStore();
const player = usePlayerInfo();
const results = useResultsStore();
const { preferences: display } = useNuxtApp().$display;
const livePowerups = useLivePowerupIndicators();
const { getPlayerNameFromID } = usePlayerLookup();
const { lobbySettings, roundDeadline } = useLobbyState();
const playing = computed(() => game.modeLogic.currentState === "PLAYING");
const challengers = computed(() => (playing.value ? (livePowerups.value.get(player.value.ID ?? "")?.attackers.map(getPlayerNameFromID) ?? []) : []));
const round = computed(() => lobbySettings.value?.currentRound ?? 0);
const roundCount = computed(() => lobbySettings.value?.conf.numRounds ?? 0);
const playerCount = computed(() => Object.keys(lobbySettings.value?.playerList ?? {}).length);
const roundKey = computed(() => JSON.stringify([lobbySettings.value?.ID, lobbySettings.value?.gameId, round.value]));
const lives = computed(() => ("getUserLives" in game.modeLogic ? game.modeLogic.getUserLives(player.value.ID || "") : 0));
const canReturnToStart = computed(() => game.currentMode === "BattleRoyale" && "returnToStart" in game.modeLogic);
const returnToStart = () => {
    if ("returnToStart" in game.modeLogic) game.modeLogic.returnToStart();
};

const compactViewport = ref(false);
const landscapeLayout = computed(() => compactViewport.value && !ui.isVertical);
const viewportStyle = useViewportFit(() => compactViewport.value && !landscapeLayout.value);
let viewportQuery: MediaQueryList | undefined;
let tinyQuery: MediaQueryList | undefined;
const tinyViewport = ref(false);
const updateViewport = () => {
    compactViewport.value = viewportQuery?.matches ?? false;
    tinyViewport.value = tinyQuery?.matches ?? false;
};
const tightLayout = computed(() => compactViewport.value && (display.interface === "compact" || (display.interface === "auto" && tinyViewport.value)));
const mapRecovery = useTemplateRef<{ visible: boolean }>("mapRecovery");
const guessMap = useTemplateRef<{
    surface: HTMLElement | null;
    scoresHost: HTMLElement | null;
    timerHost: HTMLElement | null;
    focusLauncher: () => void;
    focusClose: () => void;
}>("guessMap");
const menu = useTemplateRef<{ focusScores: () => void; menuOpen: boolean; closeMenu: (restoreFocus?: boolean) => void }>("menu");
const gameplayRoot = useTemplateRef("gameplayRoot");
const headerScoresHost = useTemplateRef("headerScoresHost");
const compactTimerHost = useTemplateRef("compactTimerHost");
const mapPreference = ref<"closed" | "compact" | "expanded" | null>(null);
const mapMode = computed(() => {
    const preference = mapPreference.value ?? (compactViewport.value ? "closed" : "compact");
    return compactViewport.value && preference !== "closed" ? "expanded" : preference;
});
const mapModal = computed(() => playing.value && compactViewport.value && mapMode.value === "expanded");
const timerHost = computed(() => {
    if (!playing.value) return null;
    if (compactViewport.value) return (mapModal.value ? guessMap.value?.timerHost : compactTimerHost.value) ?? null;
    return mapMode.value === "expanded" ? (guessMap.value?.timerHost ?? null) : null;
});
const roundTimer = useTemplateRef<{ draw: (remainingMs: number, expiryProgress: number) => void }>("roundTimer");
const { countdown, fullRoundTime } = useTimer(
    () => playing.value,
    (remainingMs, expiryProgress) => roundTimer.value?.draw(remainingMs, expiryProgress)
);
const scoresHost = computed(() => {
    if (mapModal.value) return guessMap.value?.scoresHost ?? null;
    if (compactViewport.value) return headerScoresHost.value ?? null;
    return null;
});
const connectionTarget = computed(() => (mapModal.value ? guessMap.value?.surface : gameplayRoot.value) ?? null);
watch(connectionTarget, (target) => emit("connectionTarget", target), { flush: "post" });

const scoreboardId = useId();
const scoreTitleId = useId();
const scoreboardBody = useTemplateRef("scoreboardBody");
const desktopScoresOpen = ref(true);
const mobileExpanded = ref(false);
const scoresTucked = computed(() => tightLayout.value && !mobileExpanded.value);
const scoreboardVisible = computed(() => (compactViewport.value ? !scoresTucked.value : desktopScoresOpen.value));
const scoresButton = useTemplateRef("scoresButton");
const isScoreboardPeek = computed(() => compactViewport.value && !mobileExpanded.value);
const scoresExpanded = ref(false);

const ownStanding = computed(() => {
    const own = game.currentMode === "BattleRoyale" && player.value.ID ? results.liveResults[player.value.ID] : undefined;
    if (!own) return null;
    if (!hasGuess(own)) return { rank: 0, distance: "" };
    const members = lobbySettings.value?.playerList ?? {};
    const ahead = Object.entries(results.liveResults).filter(([id, other]) => members[id] && hasGuess(other) && guessDistance(other) < guessDistance(own));
    return { rank: ahead.length + 1, distance: formatGuessDistance(own) };
});
const scoreToggleLabel = computed(() => {
    const label = `${mobileExpanded.value ? "Compact" : "Expand"} round scores (${playerCount.value} ${playerCount.value === 1 ? "player" : "players"})`;
    if (!tightLayout.value || !ownStanding.value) return label;
    return ownStanding.value.rank ? `${label}. You are number ${ownStanding.value.rank}, ${ownStanding.value.distance} away` : `${label}. You have not guessed yet`;
});

const closeScores = () => {
    desktopScoresOpen.value = false;
    void nextTick(() => menu.value?.focusScores());
};
const collapseExpandedScores = () => {
    mobileExpanded.value = false;
    (tightLayout.value ? scoresButton.value : scoreboardBody.value)?.focus({ preventScroll: true });
};
const toggleScores = () => {
    if (!compactViewport.value) {
        if (desktopScoresOpen.value) closeScores();
        else desktopScoresOpen.value = true;
        return;
    }
    menu.value?.closeMenu();
    mobileExpanded.value = !mobileExpanded.value;
};
const onPeekClick = () => {
    if (!isScoreboardPeek.value) return;
    mobileExpanded.value = true;
};

const openMap = async () => {
    menu.value?.closeMenu();
    mapPreference.value = compactViewport.value ? "expanded" : "compact";
    await nextTick();
    if (playing.value && mapMode.value !== "closed" && !mapModal.value) guessMap.value?.focusClose();
};
const closeMap = async () => {
    mapPreference.value = "closed";
    await nextTick();
    if (playing.value && mapMode.value === "closed" && !document.querySelector("dialog[open]")) guessMap.value?.focusLauncher();
};
const toggleMapSize = () => {
    mapPreference.value = mapMode.value === "expanded" ? "compact" : "expanded";
};
watch(scoresHost, (target) => {
    // Reparenting the roster resets its scroll offset.
    const scrollTop = scoreboardBody.value?.scrollTop ?? 0;
    void nextTick(() => {
        if (scoresHost.value === target && scoreboardBody.value) scoreboardBody.value.scrollTop = scrollTop;
    });
});
watch(mapModal, (modal, _previous, onCleanup) => {
    if (!modal) return;
    const frame = requestAnimationFrame(() => guessMap.value?.focusClose());
    onCleanup(() => cancelAnimationFrame(frame));
});

const onOverlayKeydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !playing.value || document.querySelector("dialog[open]")) return;
    if (event.key === "Escape") {
        const inMap = !!guessMap.value?.surface?.contains(document.activeElement);
        if (menu.value?.menuOpen) menu.value.closeMenu(true);
        else if (compactViewport.value && mobileExpanded.value) collapseExpandedScores();
        else if (mapModal.value || (inMap && mapMode.value !== "closed")) void closeMap();
        else if (!compactViewport.value && scoreboardVisible.value) closeScores();
        else return;
        event.preventDefault();
        event.stopPropagation();
        return;
    }
    if (!mapModal.value || event.key !== "Tab") return;
    const panel = guessMap.value?.surface;
    if (!panel) return;
    const controls = Array.from(panel.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, summary, [tabindex]")).filter(
        (element) =>
            element.tabIndex >= 0 &&
            !element.matches(':disabled, [aria-disabled="true"]') &&
            element.getClientRects().length &&
            getComputedStyle(element).visibility === "visible" &&
            !element.closest("[inert]")
    );
    const first = controls[0];
    const last = controls.at(-1);
    if (first && last && (!panel.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last))) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
    }
};

const onGuess = (event: CustomEvent<LiveGuessFeedback>) => {
    if (!playing.value || event.detail.playerId !== player.value.ID) return;
    if (mapModal.value && lives.value > 0 && (roundDeadline.value ?? 0) - Date.now() > 15_000) void closeMap();
};
const resetRoundPanels = () => {
    menu.value?.closeMenu();
    mapPreference.value = null;
    desktopScoresOpen.value = true;
    mobileExpanded.value = false;
    scoresExpanded.value = false;
};
watch(roundKey, resetRoundPanels);
watch(
    () => game.modeLogic.currentState,
    (phase) => {
        if (phase !== "PLAYING" && phase !== "STARTING") resetRoundPanels();
    }
);
watch(
    [() => google.isPanoramaInitialized, compactViewport],
    ([initialized, compact]) => {
        if (initialized) google.setPanoramaControlsLeft(compact);
    },
    { immediate: true, flush: "post" }
);
watch(
    () => google.isMapInitialized,
    (initialized) => {
        if (initialized) ui.mountingProcess();
    },
    { flush: "post" }
);
onMounted(() => {
    viewportQuery = window.matchMedia("(max-width: 850px), (max-width: 1100px) and (pointer: coarse), (max-height: 520px)");
    tinyQuery = window.matchMedia("(max-width: 369.98px), (max-height: 379.98px)");
    updateViewport();
    viewportQuery.addEventListener("change", updateViewport);
    tinyQuery.addEventListener("change", updateViewport);
    document.addEventListener("keydown", onOverlayKeydown, true);
    ui.on("liveGuess", onGuess);
    if (google.isMapInitialized) ui.mountingProcess();
});
onBeforeUnmount(() => {
    viewportQuery?.removeEventListener("change", updateViewport);
    tinyQuery?.removeEventListener("change", updateViewport);
    document.removeEventListener("keydown", onOverlayKeydown, true);
    ui.off("liveGuess", onGuess);
    ui.detach();
});
</script>

<style>
.last-seconds {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 12;
    box-shadow: inset 0 0 clamp(28px, 6vmin, 74px) #ff3d3773;
}
@media (prefers-reduced-motion: no-preference) {
    .last-seconds {
        animation: edge-beat 1s ease-in-out infinite;
    }
    @keyframes edge-beat {
        0%,
        26% {
            opacity: 0.95;
        }
        15% {
            opacity: 0.58;
        }
        66%,
        90% {
            opacity: 0.2;
        }
    }
}
.gameplay-container {
    --round-accent: var(--gb-accent);
    --hud-edge: clamp(0.75rem, 1.65vw, 1.8rem);
    --hud-left: max(var(--hud-edge), var(--gb-safe-left));
    --hud-right: max(var(--hud-edge), var(--gb-safe-right));
    --hud-bottom: max(3rem, calc(var(--gb-safe-bottom) + 2.6rem));
    --hud-header: calc(3.75rem + var(--gb-safe-top));
    --hud-panel-top: calc(var(--hud-header) + var(--hud-edge));
    --hud-glass: var(--gb-menu-panel);
    --hud-border: var(--gb-menu-border);
    --hud-shadow: 0 6px 20px #01081160;
    --timer-diameter: clamp(4.5rem, 6vw, 5.5rem);
    --gameplay-height: min(var(--gb-viewport-height), var(--visible-height, var(--gb-viewport-height)));
    position: relative;
    isolation: isolate;
    inline-size: 100%;
    block-size: var(--gameplay-height);
    overflow: clip;
    background: var(--gb-bg);
    color: var(--gb-text);
}
.gameplay-container .google-panorama {
    position: absolute;
    inset: var(--hud-header) var(--gb-safe-right) var(--gb-safe-bottom) var(--gb-safe-left);
}
.mobile-edge-scrims {
    position: absolute;
    z-index: 4;
    inset: 0;
    pointer-events: none;
    mask-image: linear-gradient(to top, transparent var(--street-attribution-space), black calc(var(--street-attribution-space) + 1.5rem));
    background:
        radial-gradient(ellipse 20rem 8rem at right bottom, #030b15a8, transparent), linear-gradient(to bottom, #030b1566, transparent min(22%, 7rem)),
        linear-gradient(to top, #030b1566, transparent min(32%, 10rem));
}
.gameplay-chrome {
    position: absolute;
    z-index: 7;
    inset: 0;
    pointer-events: none;
}
.live-duel-notice {
    position: absolute;
    z-index: 7;
    inset: var(--hud-panel-top) auto auto var(--hud-left);
    max-inline-size: min(19rem, 32vw);
}
.is-compact-game .live-duel-notice {
    inset: auto auto var(--mobile-notice-bottom) 50%;
    translate: -50% 0;
    max-inline-size: min(17rem, calc(100% - var(--hud-left) - var(--hud-right)));
}
.is-landscape-game:not(.has-full-map) .live-duel-notice {
    inset: var(--hud-panel-top) auto auto 50%;
    translate: -50% 0;
    max-inline-size: min(16rem, 36vw);
}
.is-map-modal .live-duel-notice {
    inset: auto auto var(--mobile-notice-bottom) 50%;
    translate: -50% 0;
}
.street-timer-slot {
    --street-center: calc(50% + (var(--gb-safe-left) - var(--gb-safe-right)) / 2);
    position: absolute;
    z-index: 6;
    inset-block-start: var(--hud-panel-top);
    inset-inline-start: var(--street-center);
    translate: -50% 0;
    pointer-events: none;
}
.gameplay-container .hud-button {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    min-inline-size: 44px;
    min-block-size: 44px;
    padding-inline: 0.54rem;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
    color: var(--gb-text);
    line-height: 1;
}
.gameplay-container .hud-button:enabled:hover {
    border-color: var(--gb-muted);
    background: var(--gb-raised);
}
.gameplay-container .hud-button:disabled {
    opacity: 0.51;
}
.gameplay-container .hud-button .ui-icon {
    width: 1.15rem;
    height: 1.15rem;
}
.gameplay-container :is(button, [tabindex]):focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: -3px;
}
.gameplay-container .round-hud {
    display: flex;
    align-items: center;
    gap: clamp(0.66rem, 1.4vw, 1.45rem);
    min-inline-size: 0;
    pointer-events: none;
}
.round-hud-content {
    display: flex;
    align-items: center;
    gap: clamp(0.5rem, 1.2vw, 1.1rem);
    flex: none;
}
.round-label {
    color: var(--gb-text);
    white-space: nowrap;
    font: 760 clamp(0.875rem, 1.24vw, 1.1rem) / 1.1 var(--gb-font-display);
    letter-spacing: -0.035em;
    font-variant-numeric: tabular-nums;
}
.round-label strong {
    margin-inline: 0.12em;
    color: var(--round-accent);
    font-size: 1.3em;
    font-weight: 850;
    line-height: 0.9;
}
.round-total {
    color: var(--gb-muted);
    font-weight: 650;
}
.gameplay-container .round-connection {
    width: fit-content;
    border-color: transparent;
    border-radius: 999px;
    padding: 0.18rem 0.5rem;
    font-size: 0.68rem;
    line-height: 1.2;
}
.gameplay-container .match-progress {
    display: block;
    inline-size: clamp(1.5rem, 8vw, 6.4rem);
    block-size: 0.33rem;
    border: 0;
    border-radius: 999px;
    appearance: none;
    color: var(--round-accent);
    background: #a6d8ff2b;
}
.match-progress::-webkit-progress-bar {
    border-radius: 999px;
    background: #a6d8ff2b;
}
.match-progress::-webkit-progress-value {
    border-radius: 999px;
    background: currentColor;
}
.match-progress::-moz-progress-bar {
    border-radius: 999px;
    background: currentColor;
}
.gameplay-scoreboard {
    position: absolute;
    inset: var(--hud-panel-top) var(--hud-right) auto auto;
    display: flex;
    flex-direction: column;
    inline-size: clamp(20.5rem, 35vw, 26rem);
    max-block-size: min(18.5rem, 40dvh, calc(var(--gameplay-height) - var(--hud-panel-top) - var(--hud-bottom)));
    min-inline-size: 0;
    overflow: hidden;
    border: 1px solid var(--hud-border);
    border-radius: 1.15rem;
    background: var(--hud-glass);
    box-shadow: var(--hud-shadow);
    pointer-events: auto;
}
.gameplay-scoreboard.scores-expanded {
    max-block-size: min(65dvh, calc(var(--gameplay-height) - var(--hud-panel-top) - 10rem));
}
.scoreboard-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.22rem 0.42rem 0.22rem 1rem;
    border-block-end: 1px solid var(--hud-border);
}
.scoreboard-header h2,
.compact-drawer-header h2 {
    color: var(--gb-text);
    font: 810 1.025rem / 1.25 var(--gb-font-display);
    letter-spacing: -0.035em;
}
.scoreboard-tools {
    display: flex;
}
.gameplay-container .scoreboard-tools .hud-button:not(:hover) {
    background: transparent;
    border-color: transparent;
    color: var(--gb-muted);
}
.scoreboard-body {
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
}

/* Street controls float above attribution. Only the open map reserves a footer. */
.gameplay-container.is-compact-game {
    --hud-edge: clamp(0.45rem, 2.2vw, 0.85rem);
    --hud-header: calc(3.25rem + var(--gb-safe-top));
    --hud-panel-top: calc(var(--hud-header) + 0.35rem);
    --hud-bottom: max(0.35rem, var(--gb-safe-bottom));
    --hud-dock-height: calc(4.375rem + var(--gb-safe-bottom));
    --street-attribution-space: calc(max(21px, 1.3125rem) + var(--gb-safe-bottom));
    --mobile-notice-bottom: calc(var(--hud-dock-height) + 2rem);
    --mobile-roster-width: min(21rem, calc(100% - var(--hud-left) - var(--hud-right)));
    --mobile-roster-height: min(16rem, 42dvh);
}
.gameplay-container.is-compact-game .google-panorama {
    inset: var(--gb-safe-top) var(--gb-safe-right) var(--gb-safe-bottom) var(--gb-safe-left);
}
.compact-top-pills {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 0.38rem;
    min-inline-size: 0;
    pointer-events: none;
}
.compact-round-cluster {
    display: inline-flex;
    align-items: center;
    gap: 0.32rem;
    flex: none;
    pointer-events: auto;
}
.compact-round-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    min-block-size: 38px;
    padding: 0.2rem 0.55rem 0.2rem 0.42rem;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
    box-shadow: var(--hud-shadow);
    color: var(--gb-muted);
    font: 740 0.75rem / 1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.compact-round-badge img {
    inline-size: 0.95rem;
    block-size: auto;
    flex: none;
}
.compact-round-badge strong {
    color: var(--round-accent);
    font-size: 1.15em;
    font-weight: 900;
}
.compact-timer-host {
    display: flex;
    align-items: center;
    flex: none;
}
@media (min-width: 375px) {
    .compact-timer-host {
        position: absolute;
        inset-inline-start: 50%;
        translate: -50% 0;
    }
}
.header-scores-host {
    flex: 1;
    min-inline-size: 0;
    pointer-events: none;
}
.gameplay-scores.is-compact-scores {
    position: static;
    pointer-events: none;
}
.is-compact-scores .round-score-strip {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-inline-size: 0;
    pointer-events: none;
}
.gameplay-container .compact-scores-btn {
    position: relative;
    gap: 0.24rem;
    box-shadow: var(--hud-shadow);
    pointer-events: auto;
}
.gameplay-container .compact-scores-btn.is-active {
    border-color: #bcfb6480;
    color: var(--round-accent);
}
.scores-btn-count {
    font: 800 0.78rem / 1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
    color: var(--gb-text);
}
.is-compact-scores .gameplay-scoreboard {
    inset: calc(100% + 0.25rem) auto auto var(--hud-left);
    inline-size: var(--mobile-roster-width);
    max-block-size: var(--mobile-roster-height);
    border-radius: 1rem;
}
.is-compact-scores.is-in-map .gameplay-scoreboard {
    inset: calc(100% + 0.45rem) auto auto 0;
    --mobile-roster-width: min(21rem, 100%);
}
.is-compact-scores .gameplay-scoreboard.is-peek-drawer {
    inline-size: min(14.25rem, var(--mobile-roster-width));
    max-block-size: min(12rem, calc(var(--gameplay-height) - var(--hud-panel-top) - var(--hud-dock-height) - 1rem));
    border-radius: 0.75rem;
    background: #061624ce;
    backdrop-filter: blur(10px);
    cursor: pointer;
}
@media (max-width: 600px), (max-height: 520px) {
    .is-compact-scores .gameplay-scoreboard.is-peek-drawer {
        inline-size: min(16rem, var(--mobile-roster-width));
    }
}
/* The open menu covers the right half of the live scores, so they step aside. */
@media (orientation: portrait) and (max-width: 600px) {
    .gameplay-chrome:has(.compact-menu-trigger[aria-expanded="true"]) .gameplay-scoreboard {
        opacity: 0;
        pointer-events: none;
    }
}
.compact-drawer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    padding: 0.3rem 0.35rem 0.3rem 0.75rem;
    border-block-end: 1px solid var(--hud-border);
}
.compact-drawer-header h2 {
    font-size: 0.875rem;
}
.compact-drawer-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
}
.drawer-count {
    color: var(--gb-muted);
    font-size: 0.68rem;
    font-weight: 700;
}
.drawer-close {
    display: inline-grid;
    place-items: center;
    inline-size: 44px;
    block-size: 44px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--gb-text);
}
.drawer-close:hover {
    background: #ffffff14;
}
.gameplay-container .gameplay-map-recovery {
    pointer-events: auto;
}
.gameplay-container.is-compact-game:not(.has-full-map) :is(.gameplay-map-recovery, .game-connection-banner, .connection-failure-pill) {
    inset-block-end: var(--mobile-notice-bottom);
}
.is-compact-game:not(.has-full-map) .gameplay-map-recovery {
    max-block-size: calc(var(--gameplay-height) - var(--mobile-notice-bottom) - var(--hud-panel-top));
}
.gameplay-container.is-landscape-game {
    --hud-edge: clamp(0.45rem, 1.5vw, 0.9rem);
    --hud-header: calc(3rem + var(--gb-safe-top));
    /* The dock sits on the right, so the open roster can reach the attribution strip. */
    --mobile-roster-height: min(24rem, calc(var(--gameplay-height) - var(--hud-panel-top) - var(--street-attribution-space) - 0.35rem));
}
.is-landscape-game .is-compact-scores.is-in-map .gameplay-scoreboard {
    --mobile-roster-height: min(24rem, calc(var(--gameplay-height) - var(--hud-panel-top) - var(--hud-dock-height) - 0.75rem));
}
.is-landscape-game .compact-drawer-header {
    padding-block: 0;
}
.is-landscape-game .compact-round-badge {
    min-block-size: 40px;
}
/* Compact: one top row carries the round, clock and own standing, and the street
   keeps the space the leaderboard used to float over. */
.gameplay-container.is-tight-game {
    --hud-edge: clamp(0.35rem, 1.6vw, 0.6rem);
    --hud-header: calc(2.95rem + var(--gb-safe-top));
    --hud-panel-top: calc(var(--hud-header) + 0.2rem);
    --hud-dock-height: calc(3.5rem + var(--gb-safe-bottom));
}
.is-tight-game .compact-round-badge {
    min-block-size: 34px;
    padding-inline: 0.5rem;
}
.is-tight-game .compact-round-badge img {
    display: none;
}
.is-tight-game .compact-timer-host {
    position: static;
    translate: none;
}
.is-tight-game .round-score-strip,
.is-tight-game .has-standing {
    min-inline-size: 0;
}
.gameplay-container.is-tight-game .has-standing {
    flex: 0 1 auto;
    gap: 0.35rem;
    padding-inline: 0.6rem 0.7rem;
}
.own-standing {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--gb-text);
    font: 720 0.8125rem / 1.2 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    white-space: nowrap;
}
.own-standing strong {
    color: var(--round-accent);
    font-weight: 850;
}
.gameplay-scoreboard.is-tucked {
    inline-size: 1px;
    block-size: 1px;
    border: 0;
    box-shadow: none;
    clip-path: inset(50%);
    pointer-events: none;
}
.is-tucked .scoreboard-body {
    overflow: hidden;
}
.is-tucked .data-table {
    display: none;
}
@media (max-width: 339.98px) {
    .is-tight-game .has-standing .ui-icon {
        display: none;
    }
}
@media (max-width: 360px) {
    .compact-round-badge img {
        display: none;
    }
    .compact-round-badge {
        padding-inline: 0.55rem;
    }
    .drawer-count {
        display: none;
    }
}
@media (max-width: 980px) {
    .round-hud .match-progress {
        display: none;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .street-timer-slot {
        transition: inset-inline-start 210ms ease-out;
    }
    .gameplay-container .hud-button {
        transition:
            background-color 140ms ease,
            border-color 140ms ease;
    }
    .gameplay-scoreboard:not([style*="display: none"]) {
        animation: game-scores-in 180ms ease-out both;
    }
}
:root[data-reduced-effects] .gameplay-container {
    --hud-shadow: 0 1px 3px #010811a8;
}
:root[data-reduced-effects] .last-seconds {
    box-shadow: inset 0 0 0 4px #ff3d3799;
}
:root[data-reduced-effects] .gameplay-scoreboard.is-peek-drawer {
    background: #061624f2;
}
@keyframes game-scores-in {
    from {
        opacity: 0;
        transform: translateY(-5px);
    }
}
</style>
