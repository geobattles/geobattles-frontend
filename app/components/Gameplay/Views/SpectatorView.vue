<template>
    <section class="spectator-view" aria-labelledby="watch-title">
        <header class="watch-header">
            <UiWordmark class="watch-brand" />
            <div class="watch-header-state">
                <h1 id="watch-title" class="watch-tag"><UiIcon name="eye" />Spectating</h1>
                <span class="watch-count"
                    >{{ snapshot.numPlayers }} {{ snapshot.numPlayers === 1 ? "player" : "players" }} <span>{{ snapshot.spectatorCount ?? 0 }} watching</span></span
                >
            </div>
            <button class="watch-leave btn btn-quiet" type="button" aria-label="Leave lobby" title="Leave lobby" @click="emit('leaveLobby')">
                <UiIcon name="leave" /><span>Leave</span>
            </button>
        </header>
        <div ref="connectionSlot" class="watch-connection" />

        <div class="watch-layout" :class="{ 'has-map': isReviewing && answer && roundResults }">
            <GameplaySpectatorMatchPanel
                :snapshot="snapshot"
                :reviewing="isReviewing"
                :can-review="!!rounds.length"
                :answer="answer"
                :round-results="roundResults"
                @select="view = $event"
            />
            <GameplaySpectatorStandings v-model="selectedRound" :snapshot="snapshot" :is-reviewing="isReviewing" :rounds="rounds" :round-results="roundResults" />
            <footer class="watch-progress">
                <div>
                    <p>
                        <strong>Round {{ snapshot.currentRound }} of {{ snapshot.conf.numRounds }}</strong
                        ><span>{{ rounds.length }} complete</span>
                    </p>
                    <progress :value="rounds.length" :max="snapshot.conf.numRounds" aria-label="Completed rounds" />
                </div>
                <p class="watch-next" role="status"><UiIcon name="users" />{{ finished ? "Waiting for a rematch seat" : "You can play when a seat opens" }}</p>
            </footer>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { LobbyInfo } from "~/types/appTypes";

const props = defineProps<{ snapshot: LobbyInfo }>();
const emit = defineEmits<{ leaveLobby: []; connectionTarget: [target: HTMLElement | null] }>();
const connectionSlot = useTemplateRef("connectionSlot");
watch(connectionSlot, (slot) => emit("connectionTarget", slot), { flush: "post" });
onBeforeUnmount(() => emit("connectionTarget", null));

const finished = computed(() => props.snapshot.phase === "FINISHED");

const rounds = computed(() =>
    Object.keys(props.snapshot.revealedAnswers ?? {})
        .map(Number)
        .sort((a, b) => b - a)
);
const view = ref<"live" | "results" | null>(null);
const requestedRound = ref(0);
const selectedRound = computed({
    get: () => (rounds.value.includes(requestedRound.value) ? requestedRound.value : (rounds.value[0] ?? 0)),
    set: (round: number) => (requestedRound.value = round),
});
const isReviewing = computed(() => (view.value === "results" || (view.value === null && props.snapshot.phase === "MID-ROUND")) && !!rounds.value.length);
const answer = computed(() => props.snapshot.revealedAnswers?.[selectedRound.value]);
const roundResults = computed(() => props.snapshot.endResults[selectedRound.value]);
</script>

<style scoped>
.spectator-view {
    --watch-edge: clamp(0.65rem, 1.9vw, 1.7rem);
    --watch-line: var(--gb-menu-border);
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr);
    height: var(--gb-viewport-height);
    overflow: clip;
    padding-inline: var(--gb-safe-left) var(--gb-safe-right);
    padding-block: var(--gb-safe-top) var(--gb-safe-bottom);
    background: var(--gb-bg);
    color: var(--gb-text);
}
.watch-header,
.watch-header-state,
.watch-brand,
.watch-tag {
    display: flex;
    align-items: center;
    min-width: 0;
}
.watch-header {
    justify-content: space-between;
    gap: 0.45rem;
    padding: clamp(0.45rem, 1.8dvh, 1.25rem) var(--watch-edge);
    background: var(--gb-surface);
}
.watch-brand {
    flex: none;
    font-size: clamp(1rem, 2vw, 1.65rem);
}

.watch-tag {
    color: var(--gb-accent);
}
.watch-header-state {
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.12rem 0.65rem;
}
.watch-tag {
    gap: 0.35rem;
    border: 1px solid var(--watch-line);
    border-radius: 999px;
    padding: 0.24rem 0.56rem;
    background: var(--gb-raised);
    font-size: 0.76rem;
    font-weight: 760;
}
.watch-count {
    display: flex;
    gap: 0.62rem;
    color: var(--gb-muted);
    font-size: 0.75rem;
    white-space: nowrap;
}
.watch-count span {
    border-inline-start: 1px solid var(--watch-line);
    padding-inline-start: 0.55rem;
}
.watch-leave {
    flex: none;
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: 50%;
    border-color: var(--gb-menu-border);
    color: var(--gb-danger);
}
.watch-leave span {
    display: none;
}
.watch-connection {
    padding-inline: var(--watch-edge);
}
.watch-layout {
    display: grid;
    grid-template: minmax(0, 1fr) auto / minmax(0, 1.55fr) minmax(0, 1fr);
    gap: var(--watch-edge);
    min-height: 0;
    padding: var(--watch-edge);
}
.watch-main,
.watch-side {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-height: 0;
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--watch-line);
    border-radius: clamp(0.85rem, 1.65vw, 1.6rem);
    background: var(--gb-surface);
}

.watch-progress {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.45rem clamp(0.7rem, 3vw, 2rem);
    min-width: 0;
    padding: 0.55rem 0.72rem;
    border: 1px solid var(--watch-line);
    border-radius: 1rem;
    background: var(--gb-surface);
}
.watch-progress p {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.15rem 0.55rem;
    font-size: clamp(0.68rem, 1.65vw, 0.86rem);
}
.watch-progress p span {
    color: var(--gb-muted);
}
.watch-progress progress {
    display: block;
    width: 100%;
    height: 0.27rem;
    margin-block-start: 0.34rem;
    border: 0;
    border-radius: 1rem;
    overflow: hidden;
    accent-color: var(--gb-accent);
    background: var(--gb-raised);
}
.watch-progress progress::-webkit-progress-bar {
    background: var(--gb-raised);
}
.watch-progress progress::-webkit-progress-value {
    background: var(--gb-accent);
}
.watch-progress .watch-next {
    flex-wrap: nowrap;
    color: var(--gb-text);
}
@media (max-width: 800px) and (orientation: landscape) {
    .watch-layout {
        grid-template-columns: minmax(0, 1.1fr) minmax(16rem, 1fr);
    }
}
@media (orientation: portrait) {
    .watch-layout {
        grid-template: minmax(0, 1.12fr) minmax(0, 1fr) auto / minmax(0, 1fr);
    }
    .watch-progress {
        grid-template-columns: minmax(0, 1fr);
    }
}
@media (orientation: landscape) and (max-height: 480px) {
    .watch-layout {
        --watch-edge: 0.36rem;
    }
    .watch-header {
        padding-block: 0.12rem;
    }

    .watch-progress {
        padding-block: 0.35rem;
    }

    /* While a round runs, the progress strip sits under the picture so all the standings fit. */

    .watch-layout:not(.has-map) .watch-side {
        grid-column: 2;
        grid-row: 1 / -1;
    }
    .watch-layout:not(.has-map) .watch-progress {
        grid-column: 1;
        grid-row: 2;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.2rem;
    }
    .watch-layout:not(.has-map) .watch-progress progress {
        margin-block-start: 0.2rem;
    }
}
@media (max-width: 480px) {
    .watch-brand :deep(> span) {
        display: none;
    }
    .watch-count {
        gap: 0.42rem;
        font-size: 0.72rem;
    }
    .watch-header {
        padding: 0.4rem var(--watch-edge);
        gap: 0.75rem;
    }
    .watch-header-state {
        flex-direction: column;
        align-items: start;
        margin-inline-end: auto;
    }
    .watch-tag {
        border: 0;
        padding: 0;
        background: none;
        font-size: 0.85rem;
    }
    .watch-leave {
        width: auto;
        border-radius: 999px;
        padding-inline: 0.72rem;
        font-size: 0.78rem;
    }
    .watch-leave span {
        display: inline;
    }
}
/* Phone upright: the roster gets the height its rows need and the picture takes the rest.
   Once a round is revealed the map takes its own shape and the roster scrolls below it. */
@media screen(phone-portrait) {
    .watch-layout {
        grid-template-rows: minmax(9.25rem, 1fr) minmax(0, max-content) auto;
    }
    .watch-layout.has-map {
        grid-template-rows: auto minmax(0, 1fr) auto;
    }

    .watch-progress {
        gap: 0.25rem;
        padding-block: 0.4rem;
    }
    .watch-progress progress {
        margin-block-start: 0.2rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .watch-main,
    .watch-side {
        animation: watch-enter 200ms ease-out;
    }
    @keyframes watch-enter {
        from {
            opacity: 0;
        }
        to {
            opacity: 1;
        }
    }
}
</style>
