<template>
    <section class="finish-screen" :class="{ 'has-champion': champion }" :data-testid="results.ready ? 'match-results' : undefined" aria-label="Completed expedition">
        <GameplayFinishTopBar
            ref="topBar"
            class="finish-topbar"
            :titled="!!champion"
            :connection="results.finished"
            :compact="stacked"
            :journey-open="journeyOpen"
            @open-journey="journeyOpen = true"
            @leave="emit('leaveLobby')"
        >
            <LobbyRoomInviteLink v-if="phone && results.finished && champion" pill />
        </GameplayFinishTopBar>

        <div v-show="champion" class="finish-layout">
            <GameplayFinishOverview
                class="finish-overview"
                :champion="champion"
                :rankings="results.rankings"
                :ended-early="results.endedEarly"
                :revealed="!results.ceremony"
                :podium="podiumLeads"
                :phone="phone"
            >
                <GameplayFinishExpeditionJourney
                    :active="results.finished && !!champion"
                    :compact="stacked"
                    :open="journeyOpen"
                    :round="results.view === 'round' ? results.round : null"
                    @close="closeJourney"
                    @connection-target="emit('connectionTarget', $event)"
                />
            </GameplayFinishOverview>
            <GameplayFinishResultsPanel
                v-if="champion"
                ref="panel"
                v-model:view="results.view"
                class="finish-card finish-results"
                :results="results"
                :podium="!podiumLeads"
                :compact="stacked"
                :install-ready="installReady"
            />
            <GameplayFinishRematchStaging v-if="results.finished && champion" class="finish-card finish-staging" :cue-active="!results.ceremony" :invite="!phone" />
        </div>

        <div v-if="!champion" class="finish-pending" role="status">
            <div class="finish-card pending-card">
                <UiIcon name="trophy" />
                <h1>Expedition Complete</h1>
                <p><span class="spinner" aria-hidden="true" />Confirming final standings…</p>
            </div>
        </div>
        <LobbySettingsDialog v-model:open="lobby.modifySettingsModal" />
        <GameplayFinishGameWinner
            v-if="results.ceremony"
            :key="results.ceremony.key"
            :leaders="results.ceremony.leaders"
            :points="results.ceremony.points"
            :solo="results.ceremony.solo"
            @dismiss="dismissCeremony"
        />
    </section>
</template>

<script setup lang="ts">
const emit = defineEmits<{ leaveLobby: []; connectionTarget: [element: HTMLElement | null] }>();
const lobby = useLobbyStore();
const socket = useWebSocketStore();
const request = useRequestState();
const results = useMatchResults();
const champion = computed(() => results.champion);
const phone = useScreen("phone");
const landscape = useScreen("landscape");
const stacked = useScreen("stacked-finish");
// Portrait tablets keep the podium at the top of the standings list.
const podiumLeads = computed(() => landscape.value || phone.value);
const topBar = useTemplateRef("topBar");
const panel = useTemplateRef("panel");

const journeyOpen = ref(false);
const closeJourney = async () => {
    journeyOpen.value = false;
    await nextTick();
    if (results.finished) topBar.value?.focusJourney();
};
watch(
    () => results.finished,
    (active) => {
        if (!active) journeyOpen.value = false;
    }
);
const dismissCeremony = async () => {
    results.dismissCeremony();
    await nextTick();
    const focused = document.activeElement;
    if (results.finished && (!focused || focused === document.body || !focused.getClientRects().length)) panel.value?.focusStandings();
};
const installReady = computed(
    () =>
        results.finished &&
        results.ready &&
        !!results.ownResult &&
        !results.ceremony &&
        !journeyOpen.value &&
        !lobby.modifySettingsModal &&
        !lobby.isPlayerReady &&
        !request.isReadyPending &&
        !request.isStartPending &&
        socket.isOnline &&
        socket.isConnected
);
</script>

<style scoped>
/* The --finish-* tokens are shared by every part of this screen. */
.finish-screen {
    --finish-gold: #ffda84;
    --finish-space: clamp(0.625rem, 2.2dvh, 1.65rem);
    --finish-gap: clamp(0.5rem, 1.9dvh, 1.4rem);
    --finish-padding: clamp(0.675rem, 1.75dvh, 1.4rem);
    --finish-radius: clamp(1rem, 1.55vw, 1.4rem);
    position: relative;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: var(--gb-viewport-height);
    overflow: clip;
    background:
        linear-gradient(180deg, #010610c9, #030b154d 42%, #030b15bd),
        url("/images/orbit-night.webp") center / cover no-repeat var(--gb-bg);
    color: var(--gb-text);
    font-variant-numeric: tabular-nums;
}
.finish-layout {
    display: grid;
    grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.06fr);
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-areas:
        "overview standings"
        "overview staging";
    gap: var(--finish-gap);
    width: 100%;
    max-width: 98rem;
    min-height: 0;
    margin-inline: auto;
    padding: var(--finish-space) max(var(--finish-space), var(--gb-safe-right)) max(var(--finish-space), var(--gb-safe-bottom)) max(var(--finish-space), var(--gb-safe-left));
}
.finish-overview {
    grid-area: overview;
}
.finish-results {
    grid-area: standings;
}
.finish-staging {
    grid-area: staging;
}
.finish-card {
    display: grid;
    min-width: 0;
    min-height: 0;
    border: 1px solid var(--gb-menu-border);
    border-radius: var(--finish-radius);
    background: var(--gb-menu-panel);
    box-shadow: 0 10px 32px #01081154;
}
.finish-pending {
    display: grid;
    place-items: center;
    padding: var(--finish-space);
}
.pending-card {
    justify-items: center;
    gap: 0.75rem;
    padding: clamp(1.2rem, 5.2vw, 3.25rem);
    text-align: center;
}
.pending-card > .ui-icon {
    color: var(--finish-gold);
    font-size: 2.5rem;
}
.pending-card p {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--gb-muted);
    font-size: 0.85rem;
}
@media screen(stacked-finish) {
    .finish-screen {
        --finish-space: clamp(0.4rem, 1.7dvh, 1rem);
        --finish-gap: clamp(0.38rem, 1.45dvh, 0.9rem);
        --finish-padding: clamp(0.45rem, 1.4dvh, 0.95rem);
        --finish-radius: 1rem;
    }
}
@media (orientation: portrait) {
    .finish-screen {
        background-position: 64% center;
    }
    .finish-layout {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        grid-template-areas: "overview" "standings" "staging";
    }
}
@media (orientation: landscape) and (max-width: 850px) and (min-height: 541px) {
    .finish-layout {
        grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
        grid-template-areas: "overview standings" "staging staging";
    }
}
@media screen(phone-portrait) {
    .finish-screen {
        --finish-padding: 0.5rem;
        --finish-gap: 0.45rem;
        --finish-space: 0.6rem;
    }
    .finish-layout {
        padding-block-start: 0.3rem;
    }
}
/* The standings take the full height, everything else stacks beside them. */
@media screen(phone-landscape) {
    .finish-screen.has-champion {
        --finish-padding: 0.32rem;
        --finish-gap: 0.32rem;
        grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        grid-template-areas: "tools standings" "overview standings" "staging standings";
        gap: var(--finish-gap);
        padding: max(0.3rem, var(--gb-safe-top)) max(0.35rem, var(--gb-safe-right)) max(0.3rem, var(--gb-safe-bottom)) max(0.35rem, var(--gb-safe-left));
    }
    /* Native sharing adds a sixth 44px tool beside the connection dot. */
    .finish-screen.has-champion:has(.finish-topbar .can-share) {
        grid-template-columns: minmax(290px, 0.92fr) minmax(0, 1.08fr);
    }
    .finish-layout {
        display: contents;
    }
    .has-champion > .finish-topbar {
        grid-area: tools;
        padding: 0;
    }
}
</style>
