<template>
    <div class="live-statistics table-scroll" :class="{ 'is-compact': compact, 'is-peek': peek }">
        <table class="data-table live-table">
            <caption class="sr-only">
                This round’s live results
            </caption>
            <colgroup v-if="peek">
                <col />
                <col class="attempts-column" />
                <col class="distance-column" />
                <col class="points-column" />
            </colgroup>
            <thead :class="{ 'sr-only': peek }">
                <tr>
                    <th scope="col">Player</th>
                    <th scope="col" class="numeric" aria-label="Guesses left">Left</th>
                    <th scope="col" class="numeric" aria-label="Best distance">{{ compact ? "Best" : "Distance" }}</th>
                    <th scope="col" class="numeric" aria-label="Base points">{{ compact ? "Pts" : "Base pts" }}</th>
                </tr>
            </thead>
            <TransitionGroup tag="tbody" :move-class="effects.size ? 'live-rank-move' : 'live-rank-still'">
                <template v-for="(row, index) in board.rows" :key="row.id">
                    <tr
                        :id="`live-player-${row.id}`"
                        :data-testid="activeHooks ? 'player-row' : undefined"
                        :data-player-name="lobby.lobbySettings?.playerList[row.id]?.name"
                        :data-connected="String(lobby.lobbySettings?.playerList[row.id]?.connected === true)"
                        :data-ready="String(lobby.lobbySettings?.playerList[row.id]?.ready === true)"
                        :data-host="String(lobby.lobbySettings?.admin === row.id)"
                        :data-guess-effect="effects.get(row.id)?.kind"
                        :class="{
                            'is-spent': row.result.lives === 0 && row.result.attempt > 0,
                            'is-overtaking': player.ID && effects.get(row.id)?.displaced.includes(player.ID),
                            'is-attacking-you': powerupIndicators.get(row.id)?.targets.includes(player.ID ?? ''),
                            'is-you': row.id === player.ID,
                        }"
                    >
                        <td>
                            <span class="player-identity">
                                <span class="live-player">
                                    <span v-if="row.rank" class="live-rank-num" :data-rank="row.rank">
                                        <span
                                            v-if="moves.get(row.id)"
                                            :key="moves.get(row.id)"
                                            class="rank-motion"
                                            :class="{ down: moves.get(row.id)! < 0 }"
                                            :aria-label="'Rank ' + row.rank"
                                            >{{ moves.get(row.id)! > 0 ? "↑" : "↓" }}{{ row.rank }}</span
                                        >
                                        <template v-else-if="compact || row.rank !== 1">#{{ row.rank }}</template>
                                        <UiIcon v-else name="crown" aria-label="First place" />
                                    </span>
                                    <UiIcon v-if="row.rank === 1 && (compact || moves.has(row.id))" class="champion" name="crown" title="First place" />
                                    <UiPlayerAvatar v-else :name="getPlayerNameFromID(row.id)" :color="getPlayerColorByID(row.id)" />
                                    <span class="live-player-name" :title="getPlayerNameFromID(row.id)">{{
                                        peek && row.id === player.ID ? "You" : getPlayerNameFromID(row.id)
                                    }}</span>
                                </span>
                                <span v-if="!peek && row.id === player.ID" :class="compact ? 'sr-only' : 'your-row'">You</span>
                                <small v-if="lobby.lobbySettings?.playerList[row.id]?.connected === false" class="player-connection">{{
                                    lobby.lobbySettings.playerList[row.id]?.away ? "Away" : "Offline"
                                }}</small>
                                <GameplayLivePlayerPowerupIndicators :indicator="powerupIndicators.get(row.id)" :player-id="row.id" />
                            </span>
                        </td>
                        <td class="numeric" :title="`${row.result.lives} guesses remaining`">
                            <span class="live-attempt">
                                <span v-if="!row.result.lives && row.result.attempt" class="spent" title="No guesses left"><UiIcon name="check" /></span>
                                <span v-else-if="effects.has(row.id)" :key="effects.get(row.id)?.attempt" class="guess-pin" title="Guess placed"><UiIcon name="pin" /></span>
                                <UiIcon v-else-if="peek" name="pin" class="remaining-pin" />
                                {{ row.result.lives }}
                            </span>
                        </td>
                        <td class="numeric live-distance">
                            <span class="distance-reading">{{ formatGuessDistance(row.result) }}</span>
                        </td>
                        <td class="numeric live-points"><GameplayLivePoints :value="row.result.baseScr || 0" :animate="effects.has(row.id)" /></td>
                    </tr>
                    <tr v-if="index === board.gapAfter" key="more" class="more-row">
                        <td colspan="4">
                            <span>{{ moreLabel }} <UiIcon name="chevron-up" /></span>
                        </td>
                    </tr>
                </template>
            </TransitionGroup>
        </table>
        <p v-if="!entries.length" class="field-help p-3">Waiting for the round to begin.</p>
        <p class="sr-only" role="status">{{ announcement }}</p>
    </div>
</template>
<script setup lang="ts">
import { guessDistance, hasGuess } from "~/utils/resultUtils";

const props = defineProps<{ compact?: boolean; peek?: boolean }>();
const game = useGameMode();
const activeHooks = computed(() => ["PLAYING", "STARTING"].includes(game.modeLogic.currentState));
const results = useResultsStore();
const player = usePlayerInfo();
const lobby = useLobbyStore();
const powerupIndicators = useLivePowerupIndicators();
const { getPlayerColorByID, getPlayerNameFromID } = usePlayerLookup();
const entries = computed(() => Object.entries(results.liveResults).filter(([id]) => !!lobby.lobbySettings?.playerList[id]));
const rankedEntries = computed(() => {
    const list = entries.value;
    return list.map(([id, result]) => {
        if (!hasGuess(result)) return { id, result, rank: null as number | null };
        const dist = guessDistance(result);
        const rank = 1 + list.filter(([, other]) => hasGuess(other) && guessDistance(other) < dist).length;
        return { id, result, rank };
    });
});
const board = computed(() => {
    const all = rankedEntries.value;
    const limit = 5;
    if (!props.peek || all.length <= limit) return { rows: all, hidden: 0, gapAfter: -1 };
    const rows = all.slice(0, limit);
    const own = all.find((row, index) => index >= limit && row.id === player.value.ID);
    if (own) rows[limit - 1] = own;
    return { rows, hidden: all.length - limit, gapAfter: own ? limit - 2 : limit - 1 };
});
const moreLabel = computed(() => `${board.value.hidden} more ${board.value.hidden === 1 ? "player" : "players"}`);

const { effects, moves, announcement } = useLiveScoreFeedback();
</script>
<style scoped>
.is-tucked .live-table {
    display: none;
}
.live-statistics {
    background: transparent;
    padding: 0.22rem 0.55rem 0.5rem;
    overflow: visible;
}

.live-table {
    border-collapse: separate;
    border-spacing: 0 0.18rem;
    table-layout: fixed;
    color: var(--gb-text);
    font-size: 0.84rem;
    line-height: 1.4;
}
.live-table :is(th, td) {
    box-sizing: border-box;
    padding: 0.3rem 0.44rem;
    border-bottom-color: #bddff51c;
}
.live-table th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--gb-surface);
    color: var(--gb-muted);
    font: 675 0.75rem / 1.3 var(--gb-font-display);
    letter-spacing: -0.015em;
    text-transform: none;
}
.live-table .numeric {
    font-family: var(--gb-font-display);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.025em;
}

.live-table :is(th, td):nth-child(2) {
    width: 2.6rem;
}
.live-table :is(th, td):nth-child(3) {
    width: 5.65rem;
}
.live-table :is(th, td):nth-child(4) {
    width: 4.25rem;
}
.live-table tbody tr:nth-child(even) {
    background: none;
}

.live-table td:nth-child(2) {
    color: var(--gb-muted);
}
.live-table .live-distance {
    color: var(--gb-text);
    font-weight: 690;
}
.distance-reading {
    white-space: nowrap;
}
.live-points {
    color: var(--gb-accent);
    font-weight: 780;
}
.player-identity {
    --player-avatar-size: 1.25rem;
    min-width: 0;
    gap: 0.32rem;
    font-weight: 690;
    flex-wrap: wrap;
}
.live-player {
    display: flex;
    flex: 1 1 3.75rem;
    align-items: center;
    min-width: 0;
    gap: inherit;
}
.live-player-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.live-attempt {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
}
.guess-pin {
    color: var(--gb-muted);
    display: inline-flex;
}
.guess-pin :deep(svg),
.live-attempt .remaining-pin {
    width: 0.82rem;
    height: 0.82rem;
}
.live-attempt .remaining-pin {
    opacity: 0.7;
}
.champion {
    color: #ffd172;
    width: var(--player-avatar-size);
    height: var(--player-avatar-size);
    filter: drop-shadow(0 0 4px #ffbd4250);
}
.rank-motion {
    color: var(--gb-accent);
}
.rank-motion.down {
    color: #ff948b;
}
.spent {
    display: inline-flex;
    font-size: 0.85em;
}
.is-spent .live-attempt {
    color: #b4c6d9;
}
.is-spent .live-player-name {
    color: #a7bacd;
}
.live-table tr[data-guess-effect] {
    --guess-tint: var(--gb-muted);
}
.live-table tr[data-guess-effect="climb"] {
    --guess-tint: var(--gb-accent);
}
.live-table tr[data-guess-effect="lead"] {
    --guess-tint: #ffdc91;
}
.live-table tr[data-guess-effect] > td {
    background: color-mix(in srgb, var(--guess-tint) 8%, var(--gb-surface));
}
.live-table tr[data-guess-effect] > td:first-child {
    box-shadow: inset 2px 0 var(--guess-tint);
}
.live-table tr.is-attacking-you > td {
    background: #ff7e6b24;
    box-shadow: none;
    animation: none;
}
.live-table tr.is-attacking-you > td:first-child {
    box-shadow: inset 2.5px 0 #ff9989;
}
.live-table tr.is-attacking-you > td:last-child {
    box-shadow: none;
}
@media (prefers-reduced-motion: no-preference) {
    .live-rank-move {
        transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .guess-pin {
        animation: guess-land 260ms cubic-bezier(0.2, 0.75, 0.3, 1) both;
    }
    .rank-motion {
        animation: rank-rise 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .live-table tr[data-guess-effect="lead"] .champion {
        animation: lead-land 560ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .live-table tr[data-guess-effect]:not(.is-attacking-you) > td {
        animation: lead-wash 1.25s ease-out;
    }
}
@keyframes guess-land {
    from {
        opacity: 0;
        transform: translateY(-4px);
    }
}
@keyframes rank-rise {
    from {
        opacity: 0;
        transform: translateY(5px);
    }
}
@keyframes lead-land {
    0% {
        opacity: 0;
        transform: scale(0.72);
    }
    55% {
        opacity: 1;
        transform: scale(1.08);
    }
    100% {
        transform: scale(1);
    }
}
@keyframes lead-wash {
    from {
        background-color: color-mix(in srgb, var(--guess-tint) 24%, var(--gb-surface));
    }
}

.is-compact .live-table th {
    font-size: 0.65rem;
    letter-spacing: 0;
    text-transform: none;
}

.live-table tbody td:first-child {
    border-radius: 0.5rem 0 0 0.5rem;
}
.live-table tbody td:last-child {
    border-radius: 0 0.5rem 0.5rem 0;
}
.live-table tr.is-you:not(.is-attacking-you) td {
    background: #bcfb6415;
    border-bottom-color: #bcfb6430;
    color: var(--gb-text);
}
.live-table tr.is-you:not(.is-attacking-you) td:first-child {
    box-shadow: inset 2px 0 var(--gb-accent);
}
.your-row {
    flex: none;
    padding: 0.13em 0.35em;
    border-radius: 999px;
    background: #bcfb6424;
    color: var(--gb-accent);
    font-size: 0.67em;
    font-weight: 750;
}
.live-statistics.is-compact {
    padding: 0.12rem 0.32rem 0.24rem;
}
.is-compact .live-table {
    border-spacing: 0 0.12rem;
    line-height: 1.25;
    font-size: 0.72rem;
}
.is-compact .live-table :is(td, th) {
    padding: 0.24rem 0.2rem;
}
.is-compact .live-table .numeric {
    white-space: nowrap;
}
.is-compact .live-table :is(td, th):nth-child(2) {
    width: 2rem;
}
.is-compact .live-table :is(td, th):nth-child(3) {
    width: 4.45rem;
}
.is-compact .live-table :is(td, th):nth-child(4) {
    width: 2.7rem;
}
.is-compact .player-identity {
    --player-avatar-size: 1rem;
    --powerup-badge-size: 0.96rem;
    --powerup-badge-gap: 3px;
    gap: 0.22rem;
}
.is-compact .live-player {
    flex-basis: 4.25rem;
}
.live-statistics.is-compact.is-peek {
    padding: 0.16rem 0.28rem;
}
.is-compact.is-peek .live-table {
    border-spacing: 0 0.08rem;
}
.is-compact.is-peek .live-table td {
    padding: 0.06rem 0.16rem;
    border-bottom: 0;
}
.more-row span {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    color: #cbdceb;
    font-size: 0.66rem;
    font-weight: 700;
    line-height: 1.3;
}
.more-row span::before,
.more-row span::after {
    content: "";
    flex: 1;
    height: 1px;
    background: #d1eaff38;
}
.more-row .ui-icon {
    rotate: 180deg;
    width: 0.75rem;
    height: 0.75rem;
}
/* The visually hidden headings don't size columns in the compact table. */
.attempts-column {
    width: 1.95rem;
}
.distance-column {
    width: 4.25rem;
}
.points-column {
    width: 2.4rem;
}
.is-compact.is-peek .player-identity {
    --player-avatar-size: 0.92rem;
    --powerup-badge-size: 0.85rem;
    gap: 0.16rem;
}
.is-peek .live-player {
    flex-basis: 3.75rem;
}
.is-peek .live-rank-num {
    min-inline-size: 1.05rem;
}
.live-table tr.is-overtaking:not(.is-attacking-you) > td {
    --guess-tint: #ff907f;
    box-shadow: inset 0 -1px #ff907f9c;
}
.live-rank-num {
    flex: none;
    min-inline-size: 1.25rem;
    color: var(--gb-muted);
    font: 800 0.69rem / 1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
}
.live-rank-num[data-rank="1"] {
    color: #ffca62;
}
.live-rank-num[data-rank="2"] {
    color: #dbe9ed;
}
.live-rank-num[data-rank="3"] {
    color: #f6b68d;
}
/* Keep the player's best guess in view even when the roster overflows. */
.is-compact .live-table tr.is-you td {
    position: sticky;
    inset-block: 0;
    z-index: 1;
    background-color: #203d37;
}
.is-compact:not(.is-peek) .live-table tr.is-you td {
    inset-block-start: 1.65rem;
}
.is-compact .live-table tr.is-you.is-attacking-you td {
    background-color: #482932;
}
.is-compact.is-peek .live-table td.live-distance {
    padding-inline-end: 0.5rem;
}
/* Phones have width to spare beside the panel: give it to the names. */
@media (max-width: 600px), (max-height: 520px) {
    .attempts-column {
        width: 1.7rem;
    }
    .distance-column {
        width: 3.85rem;
    }
    .points-column {
        width: 2.2rem;
    }
}
.player-connection {
    flex: none;
    color: var(--gb-muted);
    font-size: 0.65rem;
}
</style>
