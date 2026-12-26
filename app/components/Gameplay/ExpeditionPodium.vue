<template>
    <ol class="expedition-podium" :class="{ 'podium-revealed': revealed, 'compact-podium': compact }" aria-label="Podium">
        <li v-for="place in places" :key="place.rank" class="podium-place" :data-rank="place.rank">
            <span class="podium-rank">
                <UiIcon v-if="place.rank === 1" name="trophy" />
                {{ place.players.length > 1 ? "Shared " : "" }}{{ placeLabels[place.rank] }}
            </span>
            <ul class="podium-names" :tabindex="place.players.length > 1 ? 0 : undefined" :aria-label="`${placeLabels[place.rank]} players`">
                <li v-for="player in place.players" :key="player.id">
                    <PlayerAvatar :name="getPlayerNameFromID(player.id)" :color="getPlayerColorByID(player.id)" />
                    <span class="podium-name" :title="getPlayerNameFromID(player.id)">{{ getPlayerNameFromID(player.id) }}</span>
                </li>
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

const props = defineProps<{ rankings: RankedResult[]; revealed: boolean; compact?: boolean }>();
const { getPlayerColorByID, getPlayerNameFromID } = usePlayerLookup();
const placeLabels: Record<number, string> = { 1: "First", 2: "Second", 3: "Third" };
const places = computed(() =>
    [1, 2, 3].flatMap((rank) => {
        const players = props.rankings.filter((player) => player.rank === rank);
        return players[0] ? [{ rank, players, points: players[0].score }] : [];
    })
);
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
@media (orientation: landscape) and (max-height: 435px) {
    .podium-place {
        gap: 0.15rem;
        padding: 0.24rem 0.12rem calc(0.24rem + var(--rise));
        border-top-width: 2px;
        border-radius: 0.45rem 0.45rem 0.1rem 0.1rem;
    }
    .podium-place[data-rank="1"] {
        --rise: 0.5rem;
    }
    .podium-rank {
        font-size: 0.6rem;
    }
    .podium-names {
        font-size: 0.69rem;
        max-height: 1.4em;
    }
    .podium-points {
        font-size: 0.76rem;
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
