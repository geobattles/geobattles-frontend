<template>
    <ol class="expedition-podium" :class="{ 'podium-revealed': revealed, 'compact-podium': compact }" :style="{ '--places': places.length }" aria-label="Podium">
        <li v-for="place in places" :key="place.rank" class="podium-place" :data-rank="place.rank" :style="{ '--longest': place.longest }">
            <span class="podium-rank">
                <UiIcon v-if="place.rank === 1" name="trophy" />
                <GameplayFinishChampionTrophy v-if="place.rank === 1" class="podium-cup" />
                <template v-if="crowned && place.rank === 1">{{ place.players.length > 1 ? "Champions" : "Champion" }}</template>
                <template v-else>{{ place.players.length > 1 ? "Shared " : "" }}{{ placeLabels[place.rank] }}</template>
            </span>
            <ul class="podium-names" :tabindex="place.players.length > 1 && !compact ? 0 : undefined" :aria-label="`${placeLabels[place.rank]} players`">
                <li v-for="player in place.shown" :key="player.id">
                    <PlayerAvatar :name="getPlayerNameFromID(player.id)" :color="getPlayerColorByID(player.id)" />
                    <span class="podium-name" :title="getPlayerNameFromID(player.id)">{{ getPlayerNameFromID(player.id) }}</span>
                </li>
                <li v-if="place.shown.length < place.players.length" class="podium-more">+{{ place.players.length - place.shown.length }} more</li>
            </ul>
            <p class="podium-points">
                {{ place.points.toLocaleString() }} <small>{{ place.players.length > 1 ? "pts each" : "pts" }}</small>
            </p>
        </li>
    </ol>
</template>

<script setup lang="ts">
import PlayerAvatar from "~/components/Ui/PlayerAvatar.vue";
import type { RankedResult } from "~/utils/resultUtils";

const props = defineProps<{ rankings: RankedResult[]; revealed: boolean; compact?: boolean; crowned?: boolean }>();
const player = usePlayerInfo();
const { getPlayerColorByID, getPlayerNameFromID } = usePlayerLookup();
const placeLabels: Record<number, string> = { 1: "First", 2: "Second", 3: "Third" };
const places = computed(() => {
    const steps = [1, 2, 3].map((rank) => ({ rank, players: props.rankings.filter((row) => row.rank === rank) })).filter(({ players }) => players.length);
    // Phones have no room to scroll a big tie. Name a few and count the rest,
    // the standings beside the podium list everyone.
    const limit = props.compact ? (steps.length > 1 ? 2 : 4) : Infinity;
    return steps.map(({ rank, players }) => {
        const own = players.filter(({ id }) => id === player.value.ID);
        const shown = players.length > limit ? [...own, ...players.filter((row) => !own.includes(row))].slice(0, limit - 1) : players;
        const words = shown.flatMap(({ id }) => getPlayerNameFromID(id).split(/[\s-]/));
        return { rank, players, shown, points: players[0]!.score, longest: Math.max(6, ...words.map((word) => Array.from(word).length)) };
    });
});
</script>

<style scoped>
.expedition-podium {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    align-items: end;
    gap: 0.27rem;
    margin: 0;
    padding: 0;
    list-style: none;
    container-type: inline-size;
}
.podium-place {
    --metal: #ffb387;
    --rise: 0rem;
    display: grid;
    justify-items: center;
    gap: 0.38rem;
    min-width: 0;
    padding: 0.62rem 0.42rem calc(0.6rem + var(--rise));
    border-top: 3px solid var(--metal);
    border-radius: 0.8rem 0.8rem 0.18rem 0.18rem;
    background: linear-gradient(180deg, color-mix(in srgb, var(--metal) 16%, #071827), var(--gb-menu-panel) 85%);
    box-shadow: 0 0.45rem 1rem #01081140;
    color: var(--gb-text);
    line-height: 1.15;
}
.podium-place[data-rank="1"] {
    --metal: var(--finish-gold);
    --rise: clamp(0.65rem, 2.45dvh, 1.65rem);
}
.podium-place[data-rank="2"] {
    --metal: #beddff;
    --rise: clamp(0.3rem, 1dvh, 0.65rem);
    order: -1;
}
.podium-rank {
    display: inline-flex;
    align-items: center;
    gap: 0.32rem;
    color: var(--metal);
    font-size: clamp(0.68rem, 2.8cqi, 0.82rem);
    font-weight: 780;
}
.podium-names {
    display: grid;
    align-content: start;
    gap: 0.15em;
    width: 100%;
    max-height: 2.85em;
    padding: 0;
    overflow: auto;
    overscroll-behavior: contain;
    list-style: none;
    scrollbar-width: thin;
    font-size: clamp(0.79rem, 3.45cqi, 1.12rem);
    font-weight: 775;
    letter-spacing: -0.035em;
}
.podium-names li {
    --player-avatar-size: 1.34em;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.28em;
    min-width: 0;
}
.podium-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.podium-points {
    display: flex;
    align-items: baseline;
    justify-content: center;
    flex-wrap: wrap;
    column-gap: 0.22em;
    color: var(--metal);
    font-size: clamp(0.9rem, 4.25cqi, 1.4rem);
    font-weight: 850;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.045em;
}
.podium-points small {
    color: var(--gb-muted);
    font-size: 0.69em;
    font-weight: 640;
    letter-spacing: normal;
}
@container (max-width: 380px) {
    .podium-place {
        gap: 0.18rem;
        padding: 0.36rem 0.16rem calc(0.36rem + var(--rise));
    }
    .podium-place[data-rank="1"] {
        --rise: 0.65rem;
    }
    .podium-rank {
        gap: 0.2rem;
    }
    .podium-place:has(.podium-names li:nth-child(2)) .podium-rank .ui-icon {
        display: none;
    }
}

.podium-cup {
    display: none;
}
.podium-more {
    color: var(--gb-muted);
    font-weight: 650;
}
@media (orientation: landscape) and (max-height: 540px), (orientation: portrait) and (max-width: 600px) {
    .compact-podium {
        min-height: 0;
        align-items: stretch;
    }
    .podium-place {
        align-content: center;
        /* The trophy gives way before the name does. */
        grid-template-rows: minmax(0, auto) max-content max-content;
        gap: clamp(0.15rem, 1dvh, 0.4rem);
        margin-top: clamp(0.75rem, 4%, 1.5rem);
        padding: 0.2rem;
        min-height: 0;
        text-align: center;
        border-top-width: 2px;
    }
    .podium-place[data-rank="2"] {
        margin-top: 0.4rem;
    }
    .podium-place[data-rank="1"] {
        margin-top: 0;
        background:
            radial-gradient(ellipse 90% 75% at 50% 8%, #ffca6247, transparent 75%), linear-gradient(180deg, color-mix(in srgb, var(--metal) 16%, #071827), var(--gb-menu-panel) 85%);
    }
    .podium-rank {
        font-size: clamp(0.72rem, 3.55cqi, 0.92rem);
        justify-content: center;
        min-height: 0;
        line-height: 1.05;
    }
    .podium-rank .ui-icon,
    .podium-names .player-avatar {
        display: none;
    }
    .podium-cup {
        display: block;
        width: clamp(1.7rem, 10dvh + 0.35 * (100dvh - 316px), 5rem);
        flex: 0 1 auto;
        min-height: 0;
    }
    /* The champion stands on the tallest step under the full trophy. */
    .podium-place[data-rank="1"] .podium-rank {
        flex-direction: column;
        gap: 0.1rem;
    }
    /* Sized so the longest word of a name fits its step. */
    .podium-names {
        --name-size: 1rem;
        font-size: clamp(0.72rem, 138cqi / var(--places) / var(--longest), var(--name-size));
        line-height: 1.1;
        max-height: none;
        min-height: 0;
    }
    .podium-place[data-rank="1"] .podium-names {
        --name-size: 1.3rem;
    }
    .podium-name {
        white-space: normal;
        overflow-wrap: anywhere;
    }
    .podium-names .podium-more {
        font-size: max(0.72rem, 0.85em);
    }
    .podium-place:only-child .podium-names:has(li:nth-child(3)) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        font-size: clamp(0.75rem, 69cqi / var(--longest), 1.15rem);
        gap: 0.2em 0.4em;
    }
    .podium-points {
        font-size: clamp(0.82rem, 4.6cqi, 1.5rem);
    }
    .podium-points small {
        font-size: 0.7rem;
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .compact-podium {
        height: 100%;
    }
}
@media (orientation: portrait) and (max-width: 600px) {
    .podium-cup {
        width: clamp(2.2rem, 6.4dvh, 4rem);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .podium-revealed .podium-place {
        animation: podium-arrive 380ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
    }
    .podium-revealed [data-rank="2"] {
        animation-delay: 80ms;
    }
    .podium-revealed [data-rank="1"] {
        animation-delay: 160ms;
    }
    @keyframes podium-arrive {
        from {
            opacity: 0;
            translate: 0 1.05rem;
        }
    }
}
</style>
