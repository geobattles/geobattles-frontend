<template>
    <li class="standing" :class="{ 'is-own': row.id === player.ID, 'is-expanded': compactRound && expanded, 'is-revealing': revealing }" :data-rank="row.rank">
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
            :aria-expanded="expanded"
            :aria-label="`Round score details for ${row.name} with ${row.score} points`"
            :aria-describedby="row.modifiers.hasDuels || row.modifiers.doubleUsed || row.result?.placeScr ? listId + '-effects-' + row.id : undefined"
            @click="emit('toggle', $event)"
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
            ><UiIcon class="details-chevron" :class="{ 'is-open': expanded }" name="chevron-up" />
        </button>
        <span v-else class="standing-points">
            <span class="sr-only">{{ view === "overall" ? "Total points " : "Round points " }}</span
            ><UiAnimateScore :score="row.score" :current="row.current" />
        </span>
        <GameplayRoundScoreBreakdown
            v-if="row.result && row.modifiers && (!compact || (compactRound && expanded))"
            class="standing-breakdown"
            :class="{ 'compact-breakdown': compact }"
            :player-id="row.id"
            :result="row.result"
            :modifiers="row.modifiers"
            :detailed="compact"
        />
    </li>
</template>
<script setup lang="ts">
import PlayerAvatar from "~/components/Ui/PlayerAvatar.vue";
import type { StandingRow as Row } from "~/composables/useRoundStandings";
import type { StandingsView } from "~/utils/resultUtils";
const props = defineProps<{ row: Row; view: StandingsView; listId: string; compact: boolean; expanded: boolean; revealing: boolean }>();
const emit = defineEmits<{ toggle: [event: MouseEvent] }>();
const compactRound = computed(() => props.compact && props.view === "round");
const player = usePlayerInfo();
const { getPlayerColorByID } = usePlayerLookup();
</script>
<style scoped>
.standing-player,
.standing-identity {
    display: flex;
    align-items: center;
    min-width: 0;
    gap: var(--standing-gap);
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
.standing-breakdown {
    grid-column: 2 / -1;
    min-width: 0;
    margin-block: 0.12rem 0.3rem;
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
@container (max-width: 325px) {
    .compact-round .standing-player .player-avatar {
        display: none;
    }
}
@media screen(phone) {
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
}
@media screen(phone-landscape) {
    .compact-standings:not(.compact-round) .standing {
        min-height: clamp(1.65rem, 8.3dvh, 2.4rem);
    }
}
@container (max-width: 270px) {
    .compact-standings:not(.round-only) .standing-player .player-avatar {
        display: none;
    }
    .compact-standings .is-own .standing-identity small {
        @apply sr-only;
    }
}
@media (prefers-reduced-motion: no-preference) {
    @keyframes rank-upswing {
        from {
            opacity: 0;
            translate: 0 0.4em;
        }
    }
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
    .details-chevron {
        transition: transform 160ms ease;
    }
}
</style>
