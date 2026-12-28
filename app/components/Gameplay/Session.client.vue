<template>
    <GameplayViewsSpectatorView
        v-if="lobbySettings?.spectating"
        :key="lobbySettings.gameId"
        :snapshot="lobbySettings"
        @leaveLobby="emit('leaveLobby')"
        @connection-target="watchConnectionTarget = $event"
    />
    <template v-else>
        <Teleport :to="mapConnectionTarget || 'body'" :disabled="!roundRunning || !mapConnectionTarget">
            <GameplayLiveGuessMoment v-show="roundRunning || ascent !== null" :key="lobbySettings?.currentRound" />
        </Teleport>
        <Transition name="round-reveal" :css="game.modeLogic.currentState === 'PLAYING'">
            <GameplayViewsCountdownView v-if="countdown || landing !== null" ref="intro" :key="game.modeLogic.currentRound" :remaining="countdown ?? elapsed" :landing="landing" />
        </Transition>
        <Transition name="depart-street" :css="ascent !== null">
            <GameplayViewsGameplayView
                v-show="roundRunning"
                :inert="!!countdown || !roundRunning"
                @leaveLobby="emit('leaveLobby')"
                @connectionTarget="mapConnectionTarget = $event"
            />
        </Transition>
        <GameplayViewsMidRoundView v-show="game.modeLogic.currentState === 'MID-ROUND'" @leaveLobby="emit('leaveLobby')" @connection-target="recapConnectionTarget = $event" />
        <GameplayViewsEndGameView v-show="game.modeLogic.currentState === 'FINISHED'" @leaveLobby="emit('leaveLobby')" @connection-target="journeyConnectionTarget = $event" />
    </template>
    <div :class="{ 'page-shell connection-entry': !retained }">
        <SocketSessionFeedback :retained="retained" gameplay :round-running="roundRunning" :banner-target="bannerTarget" @leaveLobby="emit('leaveLobby')" />
    </div>
</template>
<script setup lang="ts">
import { STREET_REVEAL_MS } from "~/runtime/orbit/flightCamera";

const props = defineProps<{ container: HTMLElement | null }>();
const emit = defineEmits<{ leaveLobby: [] }>();
// This setup runs only in the browser; the route page keeps its SSR shell and guard.
const game = useGameMode();
const ui = useUIManagerStore();
const route = useRoute();
const { lobbySettings } = useLobbyState();
const retained = computed(
    () => !!lobbySettings.value && lobbySettings.value.ID === routeLobbyId(route) && (lobbySettings.value.spectating || game.modeLogic.currentState !== "WAITING")
);
const roundRunning = computed(() => game.modeLogic.currentState === "PLAYING" || game.modeLogic.currentState === "STARTING");
const {
    countdownRemaining,
    reveal: { ascent },
} = useNuxtApp().$gameRuntime.battleRoyale;
const { $feedback } = useNuxtApp();
const intro = useTemplateRef("intro");
const elapsed = () => 0;
const landing = shallowRef<number | null>(null);
watch(
    () => game.modeLogic.currentState,
    (phase, previous, onCleanup) => {
        if (previous !== "STARTING" || phase !== "PLAYING" || lobbySettings.value?.spectating) return;
        $feedback.play("start");
        if (!intro.value?.airborne || document.hidden) return;
        // The street is playable immediately. Only the translucent fringe
        // stays mounted for the last few frames, independent of map loading.
        landing.value = performance.now();
        const finish = setTimeout(() => (landing.value = null), STREET_REVEAL_MS);
        onCleanup(() => {
            clearTimeout(finish);
            landing.value = null;
        });
    }
);
const countdown = computed(() => (game.modeLogic.currentState === "STARTING" ? countdownRemaining.value : null));
const mapConnectionTarget = shallowRef<HTMLElement | null>(null);
const recapConnectionTarget = shallowRef<HTMLElement | null>(null);
const journeyConnectionTarget = shallowRef<HTMLElement | null>(null);
const watchConnectionTarget = shallowRef<HTMLElement | null>(null);
const bannerTarget = computed(() => {
    if (lobbySettings.value?.spectating) return watchConnectionTarget.value;
    if (roundRunning.value) return mapConnectionTarget.value;
    return game.modeLogic.currentState === "FINISHED" ? journeyConnectionTarget.value : recapConnectionTarget.value;
});
watch(
    () => props.container,
    (container) => ui.setGameplayPageContainer(container),
    { flush: "post" }
);
onMounted(() => {
    ui.setGameplayPageContainer(props.container);
});
onBeforeUnmount(() => {
    ui.setGameplayPageContainer(null);
});
</script>
<style scoped>
.gameplay-container.depart-street-leave-active {
    position: absolute;
    inset: 0;
    z-index: 24;
    pointer-events: none;
    transition: opacity 200ms ease-in;
}
.depart-street-leave-to {
    opacity: 0;
}
/* The live map has already moved to the recap. Never flash its empty
   container or the newly scored leaderboard over the departing panorama. */
.depart-street-leave-active :deep(.guess-map-panel),
.depart-street-leave-active :deep(.gameplay-scores),
.depart-street-leave-active :deep(.compact-top-pills) {
    visibility: hidden;
}
.connection-entry {
    display: grid;
    place-items: center;
    min-height: var(--gb-viewport-height);
}
</style>
