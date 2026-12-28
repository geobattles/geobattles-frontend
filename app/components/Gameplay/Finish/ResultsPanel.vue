<template>
    <section class="results" :aria-labelledby="titleId">
        <div class="finish-results-header">
            <h2 :id="titleId">
                <span class="standings-emblem" aria-hidden="true"><UiIcon name="trophy" /></span
                ><span :class="{ 'sr-only': results.hasLastRound }">{{ roundShown ? `Round ${results.round} results` : "Final Standings" }}</span>
            </h2>
            <UiViewSwitch v-if="results.hasLastRound" v-model="view" class="finish-views" label="Results view" :options="views" />
            <p v-if="results.ownResult" class="personal-place">
                <span>{{ roundShown ? "Your round" : solo ? "Your score" : "Your result" }}</span>
                <strong v-if="!solo"
                    >#{{ results.ownResult.rank }} <small>of {{ (roundShown ? results.lastRoundRanks : results.rankings).length }}</small></strong
                >
                <strong>{{ results.ownResult.score.toLocaleString() }} <small>pts</small></strong>
            </p>
        </div>
        <div v-show="!roundShown" ref="standings" class="finish-standings" tabindex="0" role="region" aria-label="Final standings and rematch readiness">
            <GameplayFinishExpeditionPodium v-if="podium && !solo" class="podium" :rankings="results.rankings" :revealed="!results.ceremony" />
            <GameplayFinishTotalStatistics :ranked="results.standings" />
            <PwaInstallBanner placement="results" :ready="installReady" :match-key="results.matchKey" />
            <GameplayFinishScoreRace
                v-if="!results.ceremony && results.ready && results.rankings.length > 1"
                :key="results.matchKey"
                :rankings="results.rankings"
                :rounds="results.rounds"
                :count="results.round"
            />
        </div>
        <GameplayRoundStandings
            v-if="roundShown"
            :key="results.matchKey"
            class="finish-last-round"
            view="round"
            :overall="results.rankings"
            :round="results.lastRound"
            :guesses="results.lastRound"
            :compact="compact"
            round-only
        />
    </section>
</template>

<script setup lang="ts">
import type { MatchResults, ResultsView } from "~/composables/useMatchResults";

const props = defineProps<{ results: MatchResults; podium: boolean; compact: boolean; installReady: boolean }>();
const view = defineModel<ResultsView>("view", { required: true });
const views = [
    { value: "final", label: "Final", suffix: "Standings" },
    { value: "round", label: "Last Round" },
] as const;
const titleId = useId();
const standings = useTemplateRef("standings");
const roundShown = computed(() => view.value === "round");
const solo = computed(() => props.results.champion?.solo ?? false);
defineExpose({
    focusStandings: () => {
        if (standings.value?.getClientRects().length) standings.value.focus({ preventScroll: true });
    },
});
</script>

<style scoped>
.results {
    grid-template-rows: auto minmax(0, 1fr);
    overflow: hidden;
    container: results / inline-size;
}
.finish-results-header,
.finish-results-header h2,
.personal-place {
    display: flex;
    align-items: center;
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
.finish-views {
    --view-switch-inset: 1px;
    --view-switch-height: 2.5rem;
    --view-switch-padding: clamp(0.6rem, 2.2cqi, 0.95rem);
    --view-switch-font: clamp(0.78rem, 2.8cqi, 0.92rem);
    margin-inline-end: auto;
}
@container results (max-width: 460px) {
    .finish-views {
        --view-suffix: none;
    }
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
.finish-standings > :not(.race-space) {
    flex-shrink: 0;
}
.podium {
    margin-block: var(--finish-padding) 0.35rem;
}
.finish-last-round {
    --recap-accent: var(--gb-accent);
    --recap-muted: var(--gb-muted);
    border: 0;
    border-radius: 0;
    background: none;
}
@media (max-width: 920px) {
    .personal-place > span {
        @apply sr-only;
    }
}
@media (max-width: 700px) {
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
@media screen(phone) {
    .finish-results-header:has(.finish-views) {
        padding-block: 0.2rem;
    }
    .finish-views {
        --view-switch-height: 2rem;
    }
    .personal-place small {
        font-size: 0.7rem;
    }
    .finish-standings {
        container-type: size;
        /* A glow at the bottom edge until the last row is reached. */
        background:
            linear-gradient(transparent, var(--gb-surface) 65%) bottom / 100% 3rem no-repeat local,
            linear-gradient(transparent, #bcfb6433) bottom / 100% 1.6rem no-repeat;
    }
    .finish-standings:has(.install-promotion) {
        --standings-row-max: 1.8rem;
    }
}
@media screen(phone-portrait) {
    .finish-results-header {
        padding-block: 0.42rem;
    }
    .finish-results-header h2 {
        font-size: 0.95rem;
    }
    .personal-place {
        font-size: 0.8rem;
    }
}
@media screen(phone-landscape) {
    .finish-results-header {
        padding: 0.5rem;
    }
    .finish-results-header h2 {
        font-size: clamp(0.85rem, 2.1vw, 1.05rem);
    }
}
</style>
