<template>
    <table class="total-table" :style="{ '--row-count': rows.length }">
        <caption class="sr-only">
            Final standings and rematch readiness
        </caption>
        <thead>
            <tr>
                <th scope="col" class="place-col">Place</th>
                <th scope="col">Player</th>
                <th scope="col" class="score-col">Points</th>
                <th scope="col" class="ready-col">Rematch</th>
            </tr>
        </thead>
        <TransitionGroup tag="tbody" name="final-rank">
            <tr v-for="row in rows" :key="row.id" :class="{ 'own-row': row.id === player.ID }">
                <td class="final-place">
                    <span v-if="row.rank !== undefined" class="place-number" :data-rank="row.rank">{{ row.rank || "—" }}</span>
                    <span v-else>—<span class="sr-only">Joined for rematch</span></span>
                </td>
                <th scope="row">
                    <span class="final-player">
                        <PlayerAvatar :name="getPlayerNameFromID(row.id)" :color="getPlayerColorByID(row.id)" />
                        <span class="final-name" :title="getPlayerNameFromID(row.id)">{{ getPlayerNameFromID(row.id) }}</span>
                        <GameplayRoundRankChange v-if="'movement' in row && row.movement" :movement="row.movement" />
                        <span v-if="row.id === player.ID" class="self-label">You</span>
                    </span>
                </th>
                <td class="final-points"><UiAnimateScore v-if="row.score !== undefined" :score="row.score" :current="row.current" grouped /><template v-else>—</template></td>
                <td class="final-readiness">
                    <template v-if="row.member?.ready">
                        <span class="final-ready"><UiIcon name="check" />Ready</span>
                        <div v-if="!row.member.connected">Offline</div>
                    </template>
                    <span v-else>{{ row.member ? (row.member.connected ? "Waiting" : row.member.away ? "Away" : "Offline") : "Left lobby" }}</span>
                </td>
            </tr>
        </TransitionGroup>
    </table>
</template>

<script setup lang="ts">
import PlayerAvatar from "~/components/Ui/PlayerAvatar.vue";
import type { AnimatedStanding } from "~/composables/useScoreAnimation";

const props = defineProps<{ ranked: AnimatedStanding[] }>();
const player = usePlayerInfo();
const { lobbySettings } = useLobbyState();
const { getPlayerColorByID, getPlayerNameFromID } = usePlayerLookup();
const rows = computed(() => {
    const members = lobbySettings.value?.playerList ?? {};
    const scoredPlayers = new Set(props.ranked.map(({ id }) => id));
    return [
        ...props.ranked.map((row) => ({ ...row, member: members[row.id] })),
        ...Object.entries(members)
            .filter(([id, member]) => !scoredPlayers.has(id) && (member.connected || member.ready))
            .map(([id, member]) => ({ id, member, rank: undefined, score: undefined })),
    ];
});
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .final-rank-move {
        transition: transform 620ms cubic-bezier(0.18, 0.86, 0.27, 1);
    }
}
.total-table {
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0;
    color: var(--gb-text);
    font-size: clamp(0.82rem, 1.24vw, 1rem);
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
}
.total-table :is(th, td) {
    border-bottom: 1px solid #bddff51f;
    padding: clamp(0.36rem, 1.08dvh, 0.9rem) 0.5rem;
}
.total-table thead th {
    position: sticky;
    z-index: 1;
    inset-block-start: 0;
    background: var(--gb-surface);
    color: var(--gb-muted);
    font-size: 0.76rem;
    font-weight: 665;
    text-align: start;
}
.total-table thead .score-col,
.final-points {
    text-align: end;
}
.total-table thead .ready-col,
.final-readiness {
    text-align: center;
}
.place-col {
    width: 3.5rem;
}
.score-col {
    width: 5.25rem;
}
.ready-col {
    width: 6rem;
}
.place-number {
    display: inline-grid;
    place-items: center;
    min-width: 1.72em;
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--gb-raised);
    color: var(--gb-muted);
    font-weight: 790;
    font-size: 0.85em;
}
.place-number[data-rank="1"] {
    background: #ffda8421;
    color: var(--finish-gold);
}
.place-number[data-rank="2"] {
    background: #beddff20;
    color: #beddff;
}
.place-number[data-rank="3"] {
    background: #ffb38720;
    color: #ffb387;
}
.final-player {
    --player-avatar-size: 1.55em;
    display: flex;
    align-items: center;
    gap: 0.35em;
    min-width: 0;
    text-align: start;
}
.final-name {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-weight: 710;
    letter-spacing: -0.02em;
}
.self-label {
    color: var(--gb-accent);
    font-size: 0.76em;
    font-weight: 650;
}
.final-points {
    font-weight: 815;
    letter-spacing: -0.03em;
    white-space: nowrap;
}
.final-readiness {
    color: var(--gb-muted);
    font-size: 0.84em;
}
.final-ready {
    display: inline-flex;
    align-items: center;
    gap: 0.22em;
    color: var(--gb-accent);
    font-weight: 730;
}
.own-row > :is(th, td) {
    background: #bcfb6415;
}
.own-row > :first-child {
    box-shadow: inset 2px 0 var(--gb-accent);
}
@container standings (max-width: 430px) {
    .total-table {
        font-size: 0.775rem;
    }
    .total-table :is(th, td) {
        padding: 0.36rem 0.22rem;
    }
    .total-table thead th {
        font-size: 0.65rem;
    }
    .final-player {
        --player-avatar-size: 1.3em;
    }
    .place-col {
        width: 2.25rem;
    }
    .score-col {
        width: 3.75rem;
    }
    .ready-col {
        width: 3.8rem;
    }
}
@media (orientation: landscape) and (max-height: 435px) {
    .total-table :is(th, td) {
        padding-block: 0.24rem;
    }
}
/* A short list fills the panel unless the score progression fits below it. The
   panel caps the rows with --standings-row-max when it needs the space itself. */
@media screen(phone) {
    .total-table {
        --head-height: 1.6rem;
        --row-height: 1.8rem;
        --room: calc(100cqh - var(--head-height) - var(--finish-padding) - 1px - var(--row-count) * var(--row-height));
        font-size: 0.83rem;
    }
    .total-table td {
        height: min(var(--standings-row-max, 2.75rem), var(--row-height) + clamp(0px, (9.2rem - var(--room)) * 999, max(0px, var(--room) / var(--row-count))));
        padding-block: 0.15rem;
    }
    .total-table tbody th {
        padding-block: 0.15rem;
    }
    .total-table thead th {
        height: var(--head-height);
        padding-block: 0;
        z-index: 2;
        font-size: 0.7rem;
    }
    .final-readiness,
    .self-label {
        font-size: 0.7rem;
    }
    .self-label {
        flex: none;
    }
    .final-name {
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.05;
    }
    .place-col {
        width: 2.8rem;
    }
    /* The player's own row stays in view while the others scroll. */
    .own-row > :is(th, td) {
        position: sticky;
        z-index: 1;
        inset-block: calc(var(--head-height) - 1px) calc(-1 * var(--finish-padding));
        background: color-mix(in srgb, var(--gb-accent) 13%, var(--gb-surface));
    }
    @container standings (max-width: 300px) {
        .total-table {
            font-size: 0.78rem;
        }
        .place-col {
            width: 2.5rem;
        }
        .score-col {
            width: 3.3rem;
        }
        .ready-col {
            width: 3.6rem;
        }
        .self-label {
            @apply sr-only;
        }
    }
}
</style>
