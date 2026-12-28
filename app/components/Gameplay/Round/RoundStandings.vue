<template>
    <section class="round-standings" :class="{ 'compact-standings': compact, 'compact-round': compactRound, 'round-only': roundOnly }" aria-label="Leaderboard">
        <div v-if="!roundOnly" class="standings-header">
            <h2>
                <span class="standings-emblem" aria-hidden="true"><UiIcon name="trophy" /></span><span>Leaderboard</span>
            </h2>
            <UiViewSwitch class="score-views" label="Leaderboard view" :options="views" :controls="listId" :model-value="view" @update:model-value="changeView" />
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
                    <GameplayRoundStandingRow
                        v-for="row in rows"
                        :key="row.id"
                        :row="row"
                        :view="view"
                        :list-id="listId"
                        :compact="compact"
                        :expanded="selectedId === row.id"
                        :revealing="highlight === row.id"
                        @toggle="toggleDetails(row.id, $event)"
                    />
                </TransitionGroup>
            </template>
            <p v-else class="standings-empty" role="status">Waiting for scores…</p>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { RoundStandingsProps } from "~/composables/useRoundStandings";
import type { StandingsView } from "~/utils/resultUtils";
const props = defineProps<RoundStandingsProps>();
const views = [
    { value: "overall", label: "Total Points" },
    { value: "round", label: "This Round" },
] as const;
const { lobbySettings } = useLobbyState();
const listId = useId();
const list = useTemplateRef("list");
const view = defineModel<StandingsView>("view", { required: true });
const compactRound = computed(() => props.compact && view.value === "round");
const selectedId = ref<string | null>(null);
const scrollPositions = { overall: 0, round: 0 };
const rows = useRoundStandings(props, view);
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
.standings-header h2 {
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
    --view-switch-font: clamp(0.71rem, 2.8cqi, 0.85rem);
    --view-switch-padding: clamp(0.5rem, 2cqi, 0.85rem);
    min-width: 0;
    align-items: center;
}
.score-views :deep(button) {
    position: static;
}
.score-views :deep(button::before) {
    content: none;
}
.score-views :deep(button:enabled:hover) {
    background: var(--gb-surface);
}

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
.standing-distance {
    padding-inline-end: clamp(0.24rem, 1.5cqi, 0.75rem);
}
.standing-points,
.standing-distance {
    text-align: end;
    white-space: nowrap;
}
.standings-empty {
    grid-column: 1 / -1;
    padding: 0.55rem 0.8rem;
    color: var(--gb-muted);
    font-size: 0.84rem;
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
    --view-switch-inset: 1px;
    --view-switch-font: clamp(0.75rem, 3cqi, 0.82rem);
}
.compact-standings .standings-columns {
    padding-block: 0.24rem;
}
.compact-standings .standings-list {
    row-gap: 0.12rem;
    padding-block: 0.18rem;
}
@container (max-width: 360px) {
    .standings-header h2 {
        @apply sr-only;
    }
    .score-views {
        flex: 1;
    }
    .score-views :deep(button) {
        flex: 1;
    }
}
@media screen(phone) {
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
    /* The own row stays in view at either edge while a long roster scrolls. */
    .compact-standings:not(.round-only):not(:has(.is-expanded)) .standing.is-own {
        position: sticky;
        z-index: 1;
        inset-block: var(--columns-height) 0;
        background: linear-gradient(#bcfb6417, #bcfb6417) var(--gb-surface);
    }
}
/* The highlight already marks the own row where a name has little room. */
@container (max-width: 270px) {
    .compact-standings:not(.round-only) .standings-scroll {
        column-gap: 0.28rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .score-views :deep(button) {
        transition:
            background-color 140ms ease,
            color 140ms ease;
    }
}
</style>
