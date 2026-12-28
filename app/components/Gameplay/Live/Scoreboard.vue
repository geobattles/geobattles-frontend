<template>
    <Teleport :to="host || 'body'" :disabled="!host">
        <div class="gameplay-scores" :class="{ 'is-compact-scores': compact, 'is-in-map': inMap }">
            <div v-if="compact" class="round-score-strip">
                <button
                    ref="scoresButton"
                    class="hud-button compact-scores-btn"
                    :class="{ 'is-active': visible, 'has-standing': tight && ownStanding }"
                    type="button"
                    :aria-label="scoreToggleLabel"
                    :title="peek ? 'Expand scores' : 'Compact scores'"
                    :aria-controls="scoreboardId"
                    :aria-expanded="!peek"
                    @click="emit('toggle')"
                >
                    <UiIcon name="trophy" />
                    <span v-if="tight && ownStanding" class="own-standing" aria-hidden="true">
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
                v-show="visible || tucked"
                :id="scoreboardId"
                class="gameplay-scoreboard"
                :class="{ 'scores-expanded': expanded, 'is-peek-drawer': peek && !tucked, 'is-tucked': tucked }"
                :aria-labelledby="scoreTitleId"
            >
                <header v-if="!compact" class="scoreboard-header">
                    <h2 :id="scoreTitleId">Round scores</h2>
                    <div class="scoreboard-tools">
                        <button
                            class="hud-button"
                            type="button"
                            :title="expanded ? 'Compact scores' : 'Expand scores'"
                            :aria-label="expanded ? 'Compact scores' : 'Expand scores'"
                            :aria-expanded="expanded"
                            @click="expanded = !expanded"
                        >
                            <UiIcon :name="expanded ? 'shrink' : 'fullscreen'" />
                        </button>
                        <button class="hud-button" type="button" aria-label="Hide round scores" title="Hide round scores" @click="emit('close')">
                            <UiIcon name="close" />
                        </button>
                    </div>
                </header>
                <header v-else-if="!peek" class="compact-drawer-header">
                    <h2 :id="scoreTitleId">Round {{ round }} standings</h2>
                    <div class="compact-drawer-actions">
                        <span class="drawer-count">{{ playerCount }} {{ playerCount === 1 ? "player" : "players" }}</span>
                        <button class="drawer-close" type="button" aria-label="Compact round scores" title="Compact round scores" @click="emit('collapse')">
                            <UiIcon name="close" />
                        </button>
                    </div>
                </header>
                <h2 v-else :id="scoreTitleId" class="sr-only">Round scores</h2>
                <div
                    ref="scoreboardBody"
                    class="scoreboard-body"
                    :tabindex="tucked ? undefined : 0"
                    :role="tucked ? undefined : 'region'"
                    :aria-label="tucked ? undefined : peek ? 'Round scores, press Enter to expand' : 'Player scores'"
                    @click="onPeekClick"
                    @keydown.enter.self="onPeekClick"
                >
                    <GameplayLiveBattleStandings v-if="game.currentMode === 'BattleRoyale'" :compact="compact" :peek="peek" />
                    <GameplayLiveCountryStandings v-else />
                </div>
            </aside>
        </div>
    </Teleport>
</template>
<script setup lang="ts">
import { formatGuessDistance, guessDistance, hasGuess } from "~/utils/resultUtils";

const props = defineProps<{
    host: HTMLElement | null;
    scoreboardId: string;
    round: number;
    playerCount: number;
    compact: boolean;
    tight: boolean;
    inMap: boolean;
    visible: boolean;
    tucked: boolean;
    peek: boolean;
}>();
const expanded = defineModel<boolean>("expanded", { required: true });
const emit = defineEmits<{ toggle: []; close: []; collapse: [] }>();
const { lobbySettings } = useLobbyState();
const game = useGameMode();

const player = usePlayerInfo();
const results = useResultsStore();

const scoreTitleId = useId();
const scoreboardBody = useTemplateRef("scoreboardBody");

const scoresButton = useTemplateRef("scoresButton");

const ownStanding = computed(() => {
    const own = game.currentMode === "BattleRoyale" && player.value.ID ? results.liveResults[player.value.ID] : undefined;
    if (!own) return null;
    if (!hasGuess(own)) return { rank: 0, distance: "" };
    const members = lobbySettings.value?.playerList ?? {};
    const ahead = Object.entries(results.liveResults).filter(([id, other]) => members[id] && hasGuess(other) && guessDistance(other) < guessDistance(own));
    return { rank: ahead.length + 1, distance: formatGuessDistance(own) };
});
const scoreToggleLabel = computed(() => {
    const label = `${props.peek ? "Expand" : "Compact"} round scores (${props.playerCount} ${props.playerCount === 1 ? "player" : "players"})`;
    if (!props.tight || !ownStanding.value) return label;
    return ownStanding.value.rank ? `${label}. You are number ${ownStanding.value.rank}, ${ownStanding.value.distance} away` : `${label}. You have not guessed yet`;
});

function onPeekClick() {
    if (props.peek) emit("toggle");
}
defineExpose({ focusToggle: () => (props.tight ? scoresButton.value : scoreboardBody.value)?.focus({ preventScroll: true }) });
watch(
    () => props.host,
    (target) => {
        // Reparenting the roster resets its scroll offset.
        const scrollTop = scoreboardBody.value?.scrollTop ?? 0;
        void nextTick(() => {
            if (props.host === target && scoreboardBody.value) scoreboardBody.value.scrollTop = scrollTop;
        });
    }
);
</script>
<style scoped>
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
@media screen(phone-portrait) {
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

.is-landscape-game .is-compact-scores.is-in-map .gameplay-scoreboard {
    --mobile-roster-height: min(24rem, calc(var(--gameplay-height) - var(--hud-panel-top) - var(--hud-dock-height) - 0.75rem));
}
.is-landscape-game .compact-drawer-header {
    padding-block: 0;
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

@media (max-width: 339.98px) {
    .is-tight-game .has-standing .ui-icon {
        display: none;
    }
}
@media (max-width: 360px) {
    .drawer-count {
        display: none;
    }
}

@media (prefers-reduced-motion: no-preference) {
    .gameplay-scoreboard:not([style*="display: none"]) {
        animation: game-scores-in 180ms ease-out both;
    }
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
