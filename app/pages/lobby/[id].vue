<template>
    <div>
        <AuthLogin />
        <LobbyRoomLeaveConfirmation :prompt="leavePrompt" @decide="decideLeave" />
        <main id="main-content" class="scenic-lobby">
            <ClientOnly>
                <SocketSessionFeedback
                    :retained="roomVisible || openingGame"
                    :cinematic-duration="sceneDuration"
                    :entry-confirmed="isConnected && waiting"
                    :cancel-label="cancelLabel"
                    :banner-target="bannerTarget"
                    @leaveLobby="roomVisible || conflict || connectionError?.code === 'SESSION_REPLACED' ? leave() : cancel()"
                    @focusLobby="focusLobby"
                    @arrived="sceneFinished = true"
                    @entryHidden="sceneHidden = true"
                />
                <div v-if="roomVisible" class="lobby-frame" :class="{ departing: openingGame, 'small-crew': playerCount <= 3 }">
                    <LobbyRoomHeader ref="header" class="room-header" @leave="leave" />
                    <div ref="bannerTarget" class="lobby-feedback" />
                    <div class="lobby-content">
                        <LobbyRoomPlayerList class="roster-panel" />
                        <section class="match-panel" aria-label="Match setup and readiness">
                            <LobbySetupRoomSetup class="match-summary" />
                            <div class="lobby-actions">
                                <LobbyRoomStartGame v-if="waiting" :cue-active="sceneHidden" />
                                <p v-else class="field-help" role="status">Opening game…</p>
                            </div>
                        </section>
                    </div>
                    <LobbySettingsDialog v-model:open="lobby.modifySettingsModal" />
                </div>
                <template #fallback>
                    <CinematicTransition title="Entering your lobby" subtitle="Connecting to the game server…" :animate="false">
                        <template #cancel><NuxtLink to="/" class="btn btn-secondary">Cancel</NuxtLink></template>
                    </CinematicTransition>
                </template>
            </ClientOnly>
        </main>
    </div>
</template>
<script setup lang="ts">
import CinematicTransition from "~/components/Ui/CinematicTransition.vue";

definePageMeta({ key: (route) => `lobby-${String(route.params.id)}` });
const lobby = useLobbyStore();
const { conflict, connectionError } = useSocketState();
const { isConnected, waiting, openingGame, roomVisible, sceneDuration, sceneFinished, sceneHidden, cancelling, cancelLabel, cancel } = useLobbyEntry();
const { goHome: leave, leavePrompt, decideLeave } = useLobbyLeaveGuard(() => cancelling.value || !roomVisible.value);
const playerCount = computed(() => Object.keys(lobby.lobbySettings?.playerList ?? {}).length);
const bannerTarget = ref<HTMLElement | null>(null);
const header = useTemplateRef("header");
const focusLobby = () => nextTick(() => header.value?.focusTitle());

useHead({ title: "Lobby" });
</script>
<style scoped>
.scenic-lobby {
    --edge: clamp(1rem, 5vw, 5rem);
    position: relative;
    isolation: isolate;
    height: var(--gb-viewport-height);
    overflow: auto;
    background:
        linear-gradient(to bottom, #01061055, transparent 33%, #030b1550 60%, #030b15ed),
        url("/images/orbit-night.webp") center / cover no-repeat var(--gb-bg);
}
.scenic-lobby:has(.connection-panel--standalone) {
    display: grid;
    place-items: center;
    padding: var(--edge);
}
.lobby-frame {
    display: flex;
    flex-direction: column;
    width: min(100%, 96rem);
    margin-inline: auto;
    padding: max(4vh, var(--gb-safe-top)) max(var(--edge), var(--gb-safe-right)) max(8vh, var(--gb-safe-bottom)) max(var(--edge), var(--gb-safe-left));
    height: 100%;
    min-height: 30rem;
}
.room-header {
    flex: 1 0 auto;
}
.lobby-feedback :deep(.connection-strip) {
    margin-bottom: 0.5rem;
    padding: 0.4rem 0.6rem;
}
.lobby-feedback :deep(.connection-failure-pill) {
    position: static;
    margin-bottom: 0.5rem;
}
.lobby-content {
    --panel-inset: clamp(1rem, 1.9vw, 1.65rem);
    align-self: center;
    display: grid;
    grid-template-columns: minmax(0, 0.88fr) minmax(0, 1.12fr);
    width: min(100%, 69rem);
    flex: 0 1 clamp(22.5rem, 44vh, 26rem);
    min-height: 15rem;
    border-radius: 1.65rem;
    border: 1px solid var(--gb-menu-border);
    background: var(--gb-menu-panel);
    box-shadow: 0 20px 70px #0006;
    backdrop-filter: blur(14px);
}
.roster-panel,
.match-panel {
    min-height: 0;
    min-width: 0;
    padding: var(--panel-inset);
}
.match-panel {
    display: flex;
    flex-direction: column;
    border-left: 1px solid var(--gb-menu-border);
    gap: 0.9rem;
}
.match-summary {
    flex: 1 1 auto;
}
.lobby-actions {
    flex: none;
    min-width: 0;
}
:global(.app-root:has(.lobby-frame) > .build-notice) {
    @apply sr-only;
}
@media (max-width: 920px), (max-height: 680px) {
    .lobby-frame {
        padding-top: max(2vh, var(--gb-safe-top));
        padding-bottom: max(3vh, var(--gb-safe-bottom));
    }
    .lobby-content {
        --panel-inset: 0.9rem;
    }
}
@media (max-width: 760px) and (orientation: portrait) {
    .scenic-lobby {
        --edge: clamp(0.65rem, 3.6vw, 1.25rem);
        background-position: 58% center;
    }
    .room-header {
        flex: none;
    }
    .lobby-content {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(5.5rem, 1fr) auto;
        flex: 1 1 auto;
        min-height: min-content;
        border-radius: 1.4rem;
    }
    .small-crew .room-header {
        flex-grow: 1;
    }
    .small-crew .lobby-content {
        flex: 0 1 clamp(25rem, 60dvh, 32rem);
    }
    .match-panel {
        border-top: 1px solid var(--gb-menu-border);
        border-left: 0;
        gap: 0.6rem;
    }
}
@media (max-width: 760px) and (orientation: portrait) and (max-height: 680px) {
    .lobby-frame {
        padding-block: max(0.35rem, var(--gb-safe-top)) max(0.5rem, var(--gb-safe-bottom));
    }
    .lobby-content {
        --panel-inset: 0.65rem;
    }
}
@media (orientation: landscape) and (max-height: 540px), (orientation: landscape) and (max-width: 760px) {
    .scenic-lobby {
        --edge: 1.6vw;
    }
    .lobby-frame {
        min-height: 19.5rem;
        padding-block: max(0.3rem, var(--gb-safe-top)) max(0.5rem, var(--gb-safe-bottom));
    }
    .room-header {
        flex: none;
    }
    .lobby-content {
        --panel-inset: 0.8rem;
        flex: 1 1 0;
        min-height: 0;
        max-height: 30rem;
        border-radius: 1.15rem;
        /* The roster takes the spare width: height is what runs out here. */
        grid-template-columns: minmax(0, 1fr) minmax(16.5rem, 0.75fr);
    }
    .match-panel {
        gap: 0.5rem;
    }
}
@media (max-width: 360px), (orientation: landscape) and (max-width: 740px) {
    .lobby-content {
        --panel-inset: 0.6rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .lobby-content {
        animation: atlas-arrive 410ms 90ms ease-out backwards;
    }
    .lobby-frame.departing {
        opacity: 0;
        transition: opacity 180ms ease-in;
    }
}
</style>
