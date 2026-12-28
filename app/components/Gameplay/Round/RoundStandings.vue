<template>
    <section class="round-standings" :class="{ 'compact-standings': compact, 'compact-round': compactRound, 'round-only': roundOnly }" aria-label="Leaderboard">
        <div v-if="!roundOnly" class="standings-header">
            <h2>
                <span class="standings-emblem" aria-hidden="true"><UiIcon name="trophy" /></span><span>Leaderboard</span>
            </h2>
            <div class="score-views" role="group" aria-label="Leaderboard view">
                <button type="button" :aria-pressed="view === 'overall'" :aria-controls="listId" @click="changeView('overall')">Total Points</button>
                <button type="button" :aria-pressed="view === 'round'" :aria-controls="listId" @click="changeView('round')">This Round</button>
            </div>
        </div>
        <div :id="listId" ref="list" class="standings-scroll" role="region" :aria-label="view === 'round' ? 'This round standings' : 'Total points standings'" tabindex="0">
            <template v-if="rows.length">
                <div class="standings-columns" aria-hidden="true">
                    <span>Rank</span>
                    <span
                        >Player<span v-if="!roundOnly" class="player-count"> ({{ rows.length }})</span></span
                    >
                    <span class="standing-distance">Distance</span>
                    <span class="standing-points">{{ view === "overall" ? "Total" : "Round pts" }}</span>
                </div>
                <TransitionGroup tag="ol" name="rank" class="standings-list" role="list">
                    <li
                        v-for="row in rows"
                        :key="row.id"
                        class="standing"
                        :class="{ 'is-own': row.id === player.ID, 'is-expanded': compactRound && selectedId === row.id, 'is-revealing': highlight === row.id }"
                        :data-rank="row.rank"
                    >
                        <span class="standing-rank" :data-rank="row.rank"><span class="sr-only">Rank </span>{{ row.rank || "—" }}</span>
                        <span class="standing-player">
                            <PlayerAvatar :name="row.name" :color="getPlayerColorByID(row.id)" />
                            <span class="standing-identity">
                                <span class="standing-name" :title="row.name">{{ row.name }}</span>
                                <GameplayRoundRankChange v-if="row.movement" :movement="row.movement" />
                                <small v-if="row.id === player.ID">You</small>
                                <small v-else-if="row.presence" class="offline-label">{{ row.presence }}</small>
                            </span>
                        </span>
                        <span class="standing-distance" :class="{ 'closest-pin': row.closest, 'pin-pending': row.pending }">
                            <span v-if="row.closest" class="closest-badge" :title="row.badge">
                                <UiIcon :name="row.perfect ? 'star' : 'target'" />
                                <span class="sr-only">{{ row.badge }} </span>
                            </span>
                            <span class="sr-only">Best distance </span>{{ row.pending ? "…" : row.distance }}
                        </span>
                        <button
                            v-if="compactRound && row.modifiers"
                            class="round-score-trigger"
                            type="button"
                            :aria-expanded="selectedId === row.id"
                            :aria-label="`Round score details for ${row.name} with ${row.score} points`"
                            :aria-describedby="row.modifiers.hasDuels || row.modifiers.doubleUsed || row.result?.placeScr ? listId + '-effects-' + row.id : undefined"
                            @click="toggleDetails(row.id, $event)"
                        >
                            <span :id="listId + '-effects-' + row.id" class="round-badges">
                                <span v-if="row.result?.placeScr" class="round-badge gain"
                                    ><UiIcon name="trophy" /><span class="sr-only">Placement {{ row.result.placeScr }}</span></span
                                >
                                <span v-if="row.modifiers.doubleUsed" class="round-badge gain"><span aria-hidden="true">×2</span><span class="sr-only">Double Score</span></span>
                                <span v-if="row.modifiers.hasDuels" class="round-badge" :class="{ gain: row.modifiers.duelPoints > 0, loss: row.modifiers.duelPoints < 0 }">
                                    <template v-if="row.modifiers.duels.length > 1">
                                        <span>{{ row.modifiers.duels.length }} duels</span> <span>{{ row.modifiers.duelPoints }} net</span>
                                    </template>
                                    <template v-else><UiIcon name="target" /><span class="sr-only">Duel </span>{{ row.modifiers.duelPoints }}</template>
                                </span>
                            </span>
                            <span class="standing-points">{{ row.score }}</span
                            ><UiIcon class="details-chevron" :class="{ 'is-open': selectedId === row.id }" name="chevron-up" />
                        </button>
                        <span v-else class="standing-points">
                            <span class="sr-only">{{ view === "overall" ? "Total points " : "Round points " }}</span
                            ><UiAnimateScore :score="row.score" :current="row.current" />
                        </span>
                        <GameplayRoundScoreBreakdown
                            v-if="row.result && row.modifiers && (!compact || (compactRound && selectedId === row.id))"
                            class="standing-breakdown"
                            :class="{ 'compact-breakdown': compact }"
                            :player-id="row.id"
                            :result="row.result"
                            :modifiers="row.modifiers"
                            :detailed="compact"
                        />
                    </li>
                </TransitionGroup>
            </template>
            <p v-else class="standings-empty" role="status">Waiting for scores…</p>
        </div>
    </section>
</template>

<script setup lang="ts">
import PlayerAvatar from "~/components/Ui/PlayerAvatar.vue";
import type { Results } from "~/types/appTypes";
import type { PowerupEffect } from "~/types/powerups";
import { formatGuessDistance, hasGuess, rankRoundResults, revealOrder, type StandingsView } from "~/utils/resultUtils";
import type { AnimatedStanding } from "~/composables/useScoreAnimation";
import { roundPowerupEffects, roundScoreModifiers } from "~/utils/roundPowerups";

const props = defineProps<{
    overall: AnimatedStanding[];
    round: Results;
    guesses: Results;
    compact: boolean;
    roundOnly?: boolean;
    highlight?: string | null;
    revealed?: ReadonlySet<string> | null;
}>();
const player = usePlayerInfo();
const { lobbySettings } = useLobbyState();
const { getPlayerNameFromID, getPlayerColorByID } = usePlayerLookup();
const listId = useId();
const list = useTemplateRef("list");
const view = defineModel<StandingsView>("view", { required: true });
const compactRound = computed(() => props.compact && view.value === "round");
const selectedId = ref<string | null>(null);
const scrollPositions = { overall: 0, round: 0 };
const roundRanks = computed<AnimatedStanding[]>(() => rankRoundResults(props.round));
const nearest = computed(() => revealOrder(props.guesses).at(-1)?.[1].distance);
const effectsByPlayer = computed(() => {
    const snapshot = lobbySettings.value;
    const byPlayer = new Map<string, PowerupEffect[]>();
    for (const effect of roundPowerupEffects(snapshot, snapshot?.currentRound ?? 0, "APPLIED")) {
        for (const id of effect.target ? [effect.source, effect.target] : [effect.source]) {
            const existing = byPlayer.get(id);
            if (existing) existing.push(effect);
            else byPlayer.set(id, [effect]);
        }
    }
    return byPlayer;
});
const rows = computed(() =>
    (view.value === "overall" ? props.overall : roundRanks.value).map((row) => {
        const snapshot = lobbySettings.value;
        const member = snapshot?.playerList[row.id];
        const result = props.round[row.id];
        const best = props.guesses[row.id];
        const guess = best && hasGuess(best) ? best : result;
        const pending = !!(best && hasGuess(best) && props.revealed && !props.revealed.has(row.id));
        const perfect = best?.baseScr === 5000;
        return {
            ...row,
            pending,
            perfect,
            closest: !pending && nearest.value !== undefined && best?.distance === nearest.value && hasGuess(best),
            badge: perfect ? "Perfect pin" : "Closest pin",
            result,
            modifiers: view.value === "round" && result ? roundScoreModifiers(row.id, result, effectsByPlayer.value.get(row.id)) : undefined,
            name: getPlayerNameFromID(row.id),
            presence: !member ? (snapshot ? "Left lobby" : undefined) : member.connected ? undefined : member.away ? "Away" : "Offline",
            distance: guess && hasGuess(guess) ? formatGuessDistance(guess) : result ? "No guess" : "—",
        };
    })
);
watch([compactRound, () => lobbySettings.value?.gameId, () => lobbySettings.value?.currentRound], () => (selectedId.value = null));
const toggleDetails = async (id: string, event: MouseEvent) => {
    const row = (event.currentTarget as HTMLElement).closest("li");
    selectedId.value = selectedId.value === id ? null : id;
    if (!selectedId.value) return;
    await nextTick();
    row?.scrollIntoView({ block: "nearest" });
};
const changeView = async (next: StandingsView) => {
    if (next === view.value) return;
    scrollPositions[view.value] = list.value?.scrollTop ?? 0;
    view.value = next;
    await nextTick();
    if (next === view.value) list.value?.scrollTo(0, scrollPositions[next]);
};
</script>

<style scoped>
.player-count {
    display: none;
}
.standing-points {
    font-variant-numeric: tabular-nums;
}
@media (prefers-reduced-motion: no-preference) {
    @keyframes rank-upswing {
        from {
            opacity: 0;
            translate: 0 0.4em;
        }
    }
}
.round-standings {
    --standing-gap: clamp(0.35rem, 0.9vw, 0.75rem);
    --standing-pad: clamp(0.25rem, 0.65vw, 0.6rem);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
    container-type: inline-size;
    font-variant-numeric: tabular-nums;
}
.round-only {
    grid-template-rows: minmax(0, 1fr);
}
.standings-header,
.standings-header h2,
.score-views,
.standing-player,
.standing-identity {
    display: flex;
    align-items: center;
    min-width: 0;
    gap: var(--standing-gap);
}
.standings-header {
    justify-content: space-between;
    padding: 0.25rem var(--standing-pad);
}
.standings-header h2 {
    font-size: clamp(0.83rem, 3.6cqi, 1.1rem);
    font-weight: 820;
    letter-spacing: -0.035em;
    white-space: nowrap;
}
.standings-emblem {
    display: inline-flex;
    color: var(--gb-gold);
}
.standings-emblem .ui-icon {
    width: 1.15em;
    height: 1.15em;
}
.score-views {
    flex: none;
    gap: 0.15rem;
    padding: 0.15rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-bg);
}
.score-views button {
    min-height: 44px;
    padding: 0.2rem clamp(0.5rem, 2cqi, 0.85rem);
    border-radius: 999px;
    color: var(--gb-muted);
    font-size: clamp(0.71rem, 2.8cqi, 0.85rem);
    font-weight: 750;
    white-space: nowrap;
}
.score-views button:hover {
    background: var(--gb-surface);
    color: var(--gb-text);
}
.score-views [aria-pressed="true"] {
    background: var(--gb-raised);
    color: var(--gb-accent);
    box-shadow: inset 0 0 0 1px #bcfb6466;
}
.score-views button:focus-visible,
.standings-scroll:focus-visible {
    outline-offset: -2px;
}
/* Numeric columns share one width. The name gets the remaining space. */
.standings-scroll {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr) max-content max-content;
    align-content: start;
    column-gap: clamp(0.65rem, 3cqi, 1.35rem);
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--gb-line) transparent;
    padding-inline: var(--standing-pad);
}
.standings-columns,
.standings-list,
.standing {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
}
.standings-columns {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    margin-inline: calc(-1 * var(--standing-pad));
    padding: 0.35rem calc(2 * var(--standing-pad));
    border-bottom: 1px solid var(--gb-menu-border);
    background: var(--gb-surface);
    color: var(--gb-muted);
    font-size: clamp(0.65rem, 2.95cqi, 0.82rem);
    font-weight: 680;
    line-height: 1.16;
}
.standings-columns > :first-child {
    text-align: center;
}
.standings-list {
    row-gap: 0.16rem;
    margin: 0;
    padding-block: 0.25rem;
    list-style: none;
}
.standing {
    --player-avatar-size: clamp(1.35rem, 6cqi, 2.2rem);
    min-height: clamp(2.6rem, 6.35dvh, 3.8rem);
    padding: 0.22rem var(--standing-pad);
    border-radius: 0.65rem;
    font-size: clamp(0.85rem, 3.6cqi, 1.08rem);
}
.standing.is-own {
    background: #bcfb6410;
    box-shadow: inset 0 0 0 1px #bcfb6466;
}
.standing.is-revealing {
    background: #ffca621c;
    box-shadow: inset 3px 0 var(--gb-gold);
}
.standing .standing-distance.closest-pin {
    color: var(--gb-gold);
    font-weight: 775;
}
.closest-badge {
    display: inline-flex;
    margin-inline-end: 0.3em;
    vertical-align: -0.15em;
}
.closest-badge .ui-icon {
    width: 1.15em;
    height: 1.15em;
}
.pin-pending {
    opacity: 0.6;
}
@media (prefers-reduced-motion: no-preference) {
    .closest-badge {
        animation: rank-upswing 340ms ease-out both;
    }
    .standing {
        transition:
            background-color 200ms ease,
            box-shadow 230ms ease;
    }
    .standing.rank-move {
        transition:
            transform 610ms cubic-bezier(0.18, 0.86, 0.27, 1),
            background-color 200ms ease;
    }
}
.standing-rank {
    display: inline-grid;
    place-items: center;
    justify-self: center;
    min-width: 1.7em;
    min-height: 1.7em;
    border-radius: 50%;
    color: var(--gb-muted);
    font-size: 0.9em;
    font-weight: 790;
}
.standing-rank[data-rank="1"] {
    color: #ffe395;
    background: #b2781d45;
}
.standing-rank[data-rank="2"] {
    color: #e1edef;
    background: #7c8f9749;
}
.standing-rank[data-rank="3"] {
    color: #ffcda8;
    background: #b5683b4d;
}
.standing-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 740;
    white-space: nowrap;
}
.standing-identity small {
    color: var(--gb-accent);
    font-size: 0.75em;
    font-weight: 680;
}
.standing-identity .offline-label,
.standing .standing-distance {
    color: var(--gb-muted);
}
.standing .standing-distance {
    font-size: 0.9em;
    font-weight: 620;
}
.standing-distance {
    padding-inline-end: clamp(0.24rem, 1.5cqi, 0.75rem);
}
.standing-points,
.standing-distance {
    text-align: end;
    white-space: nowrap;
}
.standing .standing-points {
    font-weight: 820;
}
.is-own .standing-points {
    color: var(--gb-accent);
}
.standings-empty {
    grid-column: 1 / -1;
    padding: 0.55rem 0.8rem;
    color: var(--gb-muted);
    font-size: 0.84rem;
}
.standing-breakdown {
    grid-column: 2 / -1;
    min-width: 0;
    margin-block: 0.12rem 0.3rem;
}
.compact-standings {
    --standing-gap: clamp(0.24rem, 0.8vw, 0.5rem);
    --standing-pad: clamp(0.28rem, 1.4vw, 0.52rem);
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.9rem;
    background: var(--gb-menu-panel);
}
.compact-standings .standings-header {
    padding-block: 0.16rem;
}
.compact-standings .score-views {
    padding: 1px;
}
.compact-standings .score-views button {
    font-size: clamp(0.75rem, 3cqi, 0.82rem);
}
.compact-standings .standings-columns {
    padding-block: 0.24rem;
}
.compact-standings .standings-list {
    row-gap: 0.12rem;
    padding-block: 0.18rem;
}
.compact-standings .standing {
    --player-avatar-size: clamp(1.1rem, 5.4cqi, 1.4rem);
    min-height: clamp(1.75rem, 3.55dvh, 2.4rem);
    padding-block: 0.12rem;
    border-radius: 0.5rem;
    font-size: clamp(0.75rem, 3.4cqi, 0.9rem);
    line-height: 1.2;
}
/* The whole row opens the score breakdown on touch screens. */
.compact-round .standing {
    position: relative;
    min-height: 44px;
}
.round-score-trigger,
.round-badges,
.round-badge {
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
}
.round-score-trigger {
    justify-content: flex-end;
    gap: 0.32rem;
    text-align: end;
}
.round-score-trigger::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
}
.compact-round .standing:focus-within {
    outline: 2px solid var(--gb-accent);
    outline-offset: -2px;
}
.round-score-trigger:focus-visible {
    outline: none;
}
.round-badges {
    gap: 0.18rem;
}
.round-badges:empty {
    display: none;
}
.round-badge {
    gap: 0.16rem;
    padding: 0.12rem 0.24rem;
    border-radius: 0.32rem;
    background: var(--gb-raised);
    color: var(--gb-muted);
    font-size: clamp(0.63rem, 2.6cqi, 0.75rem);
    font-weight: 730;
    line-height: 1.15;
}
.round-badge.gain {
    background: #bcfb641c;
    color: var(--gb-accent);
}
.round-badge.loss {
    background: #f49a8a22;
    color: var(--gb-danger);
}
.round-badge .ui-icon {
    width: 0.95em;
    height: 0.95em;
}
.details-chevron {
    width: 0.75rem;
    height: 0.75rem;
    transform: rotate(90deg);
    color: var(--gb-muted);
}
.details-chevron.is-open {
    transform: rotate(180deg);
    color: var(--gb-accent);
}
.compact-round .standing.is-expanded {
    background: var(--gb-raised);
    padding-block: 0.32rem;
}
.compact-breakdown {
    grid-column: 1 / -1;
    margin-block: 0.22rem 0.04rem;
    font-size: 0.74rem;
}
.compact-breakdown :deep(.score-parts),
.compact-breakdown :deep(.duel-group ul) {
    border-radius: 0.55rem;
}
.compact-breakdown :deep(.score-parts > div),
.compact-breakdown :deep(.duel-group li) {
    padding: 0.28rem 0.52rem;
}
.compact-breakdown :deep(.score-total) {
    display: none;
}
.compact-breakdown :deep(.duel-group h3) {
    font-size: 0.7rem;
    margin-bottom: 0.2rem;
}
@container (max-width: 440px) {
    .standing-identity {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.08rem 0.22rem;
    }
    .standing-identity small {
        grid-column: 1 / -1;
    }
    .standing-name {
        max-width: 100%;
    }
    .round-score-trigger {
        display: grid;
        grid-template-columns: 1fr auto;
        row-gap: 0.15rem;
    }
    .round-badges {
        grid-column: 1 / -1;
        grid-row: 2;
        justify-self: end;
    }
    .round-badge:has(span + span) {
        display: grid;
    }
}
@container (max-width: 360px) {
    .standings-header h2 {
        @apply sr-only;
    }
    .score-views {
        flex: 1;
    }
    .score-views button {
        flex: 1;
    }
}
@container (max-width: 325px) {
    .compact-round .standing-player :deep(.player-avatar) {
        display: none;
    }
}
@media (orientation: landscape) and (max-height: 540px), (orientation: portrait) and (max-width: 600px) {
    .player-count {
        display: inline;
    }
    .compact-standings {
        --columns-height: 1.1rem;
    }
    .compact-standings .standings-header {
        padding-block: 0;
    }
    .compact-standings .standings-columns {
        z-index: 2;
        min-height: var(--columns-height);
        padding-block: 0;
        font-size: 0.7rem;
    }
    .compact-standings .standings-list {
        row-gap: 1px;
        padding-block: 1px;
    }
    .compact-standings .standing {
        font-size: clamp(0.8125rem, 3.4cqi, 0.9rem);
        padding-block: 0;
        scroll-margin-block: var(--columns-height) 2px;
    }
    .compact-standings .standing-identity {
        display: flex;
        gap: 0.35rem;
    }
    .compact-standings .standing-identity :is(small, .rank-change) {
        flex: none;
    }
    .compact-standings .standing-identity small {
        font-size: 0.7rem;
    }
    /* The own row stays in view at either edge while a long roster scrolls. */
    .compact-standings:not(.round-only):not(:has(.is-expanded)) .standing.is-own {
        position: sticky;
        z-index: 1;
        inset-block: var(--columns-height) 0;
        background: linear-gradient(#bcfb6417, #bcfb6417) var(--gb-surface);
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .compact-standings:not(.compact-round) .standing {
        min-height: clamp(1.65rem, 8.3dvh, 2.4rem);
    }
    /* Score parts sit side by side so an open row still fits the list. */
    .compact-breakdown :deep(.score-parts) {
        display: flex;
        flex-wrap: wrap;
    }
    .compact-breakdown :deep(.score-parts > div) {
        flex: 1 0 auto;
        border-top: 0;
    }
    .compact-breakdown :deep(.score-parts > .score-total) {
        display: none;
    }
}
/* The highlight already marks the own row where a name has little room. */
@container (max-width: 270px) {
    .compact-standings:not(.round-only) .standings-scroll {
        column-gap: 0.28rem;
    }
    .compact-standings:not(.round-only) .standing-player :deep(.player-avatar) {
        display: none;
    }
    .compact-standings .is-own .standing-identity small {
        @apply sr-only;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .score-views button {
        transition:
            background-color 140ms ease,
            color 140ms ease;
    }
    .details-chevron {
        transition: transform 160ms ease;
    }
}
</style>
