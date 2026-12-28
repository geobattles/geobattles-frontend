<template>
    <div>
        <AuthLogin />
        <LobbyRoomLeaveConfirmation :prompt="leavePrompt" @decide="decideLeave" />
        <main id="main-content" class="scenic-lobby">
            <ClientOnly>
                <SocketSessionFeedback
                    :retained="roomView || openingGame"
                    :cinematic-duration="route.query.resume === '1' ? undefined : minimumJoinDisplayMs"
                    :entry-confirmed="isConnected && waitingSnapshot"
                    :cancel-label="entryPath === '/lobby/join' ? 'Change code' : entryPath === '/lobby/list' ? 'Back to lobbies' : undefined"
                    :banner-target="bannerTarget"
                    @leaveLobby="roomView || conflict || connectionError?.code === 'SESSION_REPLACED' ? leave() : cancelEntry()"
                    @focusLobby="focusLobby"
                    @arrived="joinDisplayComplete = true"
                    @entryHidden="entryHidden = true"
                />
                <div v-if="roomView" class="lobby-frame" :class="{ departing: openingGame }">
                    <header class="room-header">
                        <UiWordmark class="room-brand" />
                        <SocketConnectionStatus class="room-connection" />
                        <details ref="profileMenu" class="room-profile" @keydown.esc="dismissProfile">
                            <summary aria-label="Account menu">
                                <UiIcon name="user" />
                                <span class="profile-name">{{ player.displayName }}</span>
                                <UiIcon class="profile-chevron" name="chevron-up" />
                            </summary>
                            <div class="room-profile-popover">
                                <NuxtLink to="/profile"><UiIcon name="user" />Profile</NuxtLink>
                                <UiSoundButton label @open="dismissProfile" />
                            </div>
                        </details>
                        <LobbyRoomLeave class="room-leave" short @click="leave" />
                        <div class="room-headline">
                            <h1 ref="lobbyTitle" data-testid="lobby-name" tabindex="-1" :title="lobby.lobbySettings?.conf.name">{{ lobby.lobbySettings?.conf.name || "Lobby" }}</h1>
                            <div class="room-access" role="group" aria-label="Invite players">
                                <LobbyRoomInviteLink code-only />
                                <LobbyRoomInviteLink />
                            </div>
                        </div>
                    </header>
                    <div ref="bannerTarget" class="lobby-feedback" />
                    <div class="lobby-content">
                        <LobbyRoomPlayerList class="roster-panel" staging />
                        <section class="match-panel" aria-label="Match setup and readiness">
                            <div class="match-summary" role="region" aria-label="Game configuration">
                                <LobbySetupDisplaySettings>
                                    <template #edit>
                                        <button
                                            v-if="lobby.isPlayerAdmin()"
                                            type="button"
                                            class="btn btn-secondary edit-settings"
                                            aria-label="Edit settings"
                                            :disabled="!isConnected || openingGame"
                                            @click="lobby.modifySettingsModal = true"
                                        >
                                            <UiIcon name="pencil" /> <span>Edit<span class="edit-suffix"> settings</span></span>
                                        </button>
                                    </template>
                                </LobbySetupDisplaySettings>
                            </div>
                            <div class="lobby-actions">
                                <LobbyRoomStartGame v-if="waitingSnapshot" :cue-active="entryHidden" />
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
const player = usePlayerInfo();

const { connectionState, conflict, connectionError } = useSocketState();
const isConnected = computed(() => connectionState.value === "connected");
const route = useRoute();
const router = useRouter();
const lobbyId = computed(() => routeLobbyId(route));
const minimumJoinDisplayMs = 2000;
const joinDisplayComplete = ref(route.query.resume === "1");
const entryHidden = shallowRef(joinDisplayComplete.value);
const cancellingEntry = ref(false);
const roomSnapshot = computed(() => (lobby.lobbySettings?.ID === lobbyId.value ? lobby.lobbySettings : null));
const waitingSnapshot = computed(() => roomSnapshot.value?.phase === "WAITING");
const openingGame = computed(() => !!roomSnapshot.value && !waitingSnapshot.value);
const hasRevealedLobby = ref(false);
watch(
    () => joinDisplayComplete.value && isConnected.value && waitingSnapshot.value && !cancellingEntry.value,
    (ready) => {
        if (ready) hasRevealedLobby.value = true;
    },
    { immediate: true, flush: "sync" }
);
// START updates the room phase before navigation commits. Keep the revealed
// room mounted until the gameplay page takes over.
const roomView = computed(() => hasRevealedLobby.value && !!roomSnapshot.value);
const app = useNuxtApp();
// On a normal join the room mounts behind a fading overlay. Resume has no overlay.
onMounted(() => {
    const { flight } = app.$gameRuntime;
    watchPostEffect((cleanup) => {
        if (!entryHidden.value || !roomView.value || !waitingSnapshot.value) return;
        const id = lobbyId.value;
        flight.visibleRoom.value = id;
        cleanup(() => {
            if (flight.visibleRoom.value === id) flight.visibleRoom.value = null;
        });
    });
});
const { goHome: leave, leavePrompt, decideLeave } = useLobbyLeaveGuard(() => cancellingEntry.value || !roomView.value);
const bannerTarget = ref<HTMLElement | null>(null);
const lobbyTitle = ref<HTMLElement | null>(null);
const profileMenu = ref<HTMLDetailsElement | null>(null);
const focusLobby = () => nextTick(() => lobbyTitle.value?.focus({ preventScroll: true }));
function dismissProfile() {
    if (!profileMenu.value?.open) return;
    profileMenu.value.open = false;
    profileMenu.value.querySelector("summary")?.focus({ preventScroll: true });
}
const closeProfileMenu = (event: MouseEvent) => {
    if (profileMenu.value?.open && !profileMenu.value.contains(event.target as Node)) profileMenu.value.open = false;
};
const entryPath = computed(() => {
    const previous = router.options.history.state.back;
    return typeof previous === "string" ? previous.split(/[?#]/, 1)[0] : null;
});
const cancelEntry = async () => {
    if (cancellingEntry.value) return;
    cancellingEntry.value = true;
    try {
        if (entryPath.value === "/lobby/join" && lobbyId.value) {
            await router.replace({ path: "/lobby/join", query: { id: lobbyId.value, edit: "1" } });
        } else {
            await router.replace(entryPath.value === "/lobby/list" ? "/lobby/list" : "/");
        }
    } finally {
        cancellingEntry.value = false;
    }
};
onMounted(() => {
    document.addEventListener("click", closeProfileMenu);
});
onBeforeUnmount(() => {
    document.removeEventListener("click", closeProfileMenu);
});

useHead({ title: "Lobby" });
</script>
<style scoped>
@media (prefers-reduced-motion: no-preference) {
    .lobby-frame.departing {
        opacity: 0;
        transition: opacity 180ms ease-in;
    }
}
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
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    grid-template-areas: "brand status account leave" "headline headline headline headline";
    grid-template-rows: auto 1fr;
    align-items: center;
    gap: 0 clamp(0.5rem, 1.15vw, 1.25rem);
    flex: 1 0 auto;
}
.room-brand {
    grid-area: brand;
    font-size: clamp(1.35rem, 2.2vw, 2.4rem);
}
.room-connection {
    grid-area: status;
    padding: 0.4rem;
    color: var(--gb-danger);
    border: 0;
    background: none;
    font-size: 0.84rem;
    font-weight: 650;
    text-shadow: 0 1px 5px #010610;
}
.room-connection.badge-success {
    color: var(--gb-text);
}
.room-connection.badge-success :deep(.status-dot) {
    background: var(--gb-accent);
    box-shadow: 0 0 9px #bcfb6480;
}
.room-profile {
    position: relative;
    grid-area: account;
}
.room-profile summary,
.room-leave {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    min-width: 44px;
    gap: 0.55rem;
    padding: 0.5rem 1rem;
    border-radius: var(--gb-radius);
    border: 1px solid var(--gb-menu-border);
    background: var(--gb-menu-panel);
    font-size: 0.9rem;
    font-weight: 730;
    color: var(--gb-text);
    cursor: pointer;
    list-style: none;
    transition:
        border-color 160ms ease,
        background-color 160ms ease;
}
.room-leave {
    grid-area: leave;
}
.room-leave:hover {
    color: #ffe4df;
    border-color: var(--gb-danger);
}
.room-profile summary::-webkit-details-marker {
    display: none;
}
.room-profile summary:hover,
.room-profile[open] summary {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
}
.profile-name {
    max-width: 9em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.profile-chevron {
    width: 1em;
    rotate: 180deg;
}
.room-profile[open] .profile-chevron {
    rotate: 0deg;
}
.room-profile-popover {
    position: absolute;
    top: calc(100% + 0.5rem);
    right: 0;
    width: max-content;
    padding: 0.45rem;
    border-radius: 1.15rem;
    border: 1px solid var(--gb-menu-border);
    box-shadow: 0 1rem 3rem #01061088;
    background: var(--gb-surface);
}
.room-profile-popover :is(a, button) {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 44px;
    padding: 0.5rem 0.85rem;
    border-radius: var(--gb-radius);
    color: var(--gb-text);
    font-size: 0.9rem;
    font-weight: 680;
    text-decoration: none;
}
.room-profile-popover :is(a, button):hover {
    color: var(--gb-accent);
    background: var(--gb-raised);
}
.room-headline {
    grid-area: headline;
    min-width: 0;
    padding-block: 1.5rem 2rem;
    display: grid;
    justify-items: center;
    gap: clamp(0.8rem, 2.5vh, 1.6rem);
}
.room-headline h1 {
    max-width: 100%;
    min-width: 0;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    text-align: center;
    font: 835 clamp(2.5rem, min(5.2vw, 8vh), 5.4rem) / 1.07 var(--gb-font-display);
    letter-spacing: -0.055em;
    text-shadow: 0 2px 16px #010610;
}
.room-access {
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 5px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    box-shadow: 0 8px 26px #01061066;
}
.room-access::before {
    content: "";
    height: 1.4rem;
    width: 1px;
    background: var(--gb-menu-border);
    order: 1;
}
.room-access .invite-link:last-child {
    order: 2;
}
.room-access :deep(.btn) {
    border-radius: 999px;
    border: 0;
    min-height: 44px;
    padding-inline: 1.15rem;
    gap: 0.62em;
    font-size: clamp(0.875rem, 1.05vw, 1.1rem);
    font-weight: 750;
}
.room-access :deep(.code-button strong) {
    color: var(--gb-accent);
    font: 800 1.35em/1 var(--gb-font-mono);
    letter-spacing: 0.09em;
}
.room-access :deep(.code-label) {
    color: var(--gb-muted);
    font-weight: 600;
}
.room-access :deep(.btn:hover) {
    background: var(--gb-raised);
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
    --inset: clamp(1rem, 1.9vw, 1.65rem);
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
    padding: var(--inset);
}
.match-panel {
    display: flex;
    flex-direction: column;
    border-left: 1px solid var(--gb-menu-border);
    gap: 0.9rem;
}
.match-summary {
    display: grid;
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
    .room-headline {
        padding-block: 1rem;
        gap: 0.65rem;
    }
    .lobby-content {
        --inset: 0.9rem;
    }
    .profile-name,
    .profile-chevron {
        display: none;
    }
    .room-profile summary {
        padding: 0;
    }
}
@media (max-width: 760px) and (orientation: portrait) {
    .scenic-lobby {
        --edge: clamp(0.65rem, 3.6vw, 1.25rem);
        background-position: 58% center;
    }
    .lobby-frame {
        min-height: 30rem;
    }
    .room-header {
        gap: 0 0.4rem;
        flex: none;
    }
    .room-brand {
        font-size: clamp(1rem, 5vw, 1.55rem);
    }
    .room-leave {
        padding-inline: 0.7rem;
        font-size: 0.8125rem;
        gap: 0.35rem;
    }
    .room-headline {
        padding-block: clamp(0.5rem, 2.2vh, 1.6rem);
    }
    .room-headline h1 {
        font-size: clamp(1.5rem, 6.7vw, 1.75rem);
        font-weight: 800;
        line-height: 1.13;
        letter-spacing: -0.04em;
    }
    .room-access {
        padding: 2px;
    }
    .room-access :deep(.btn) {
        padding-inline: 0.85rem;
        font-size: 0.84rem;
    }
    .lobby-content {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(5.5rem, 1fr) auto;
        flex: 1 1 auto;
        min-height: min-content;
        border-radius: 1.4rem;
    }
    .lobby-frame:has(.roster-panel:is([data-player-count="1"], [data-player-count="2"], [data-player-count="3"])) .room-header {
        flex-grow: 1;
    }
    .lobby-content:has(.roster-panel:is([data-player-count="1"], [data-player-count="2"], [data-player-count="3"])) {
        flex: 0 1 clamp(25rem, 60dvh, 32rem);
    }
    .match-panel {
        border-top: 1px solid var(--gb-menu-border);
        border-left: 0;
        gap: 0.6rem;
    }
}
/* Phones: the region artwork is the panel's backdrop and fades out towards the ready button. */
@media (orientation: portrait) and (max-width: 540px), (orientation: landscape) and (max-height: 540px) {
    .match-summary :deep(.settings-display) {
        position: relative;
        isolation: isolate;
    }
    .match-summary :deep(.region-summary) {
        border: 0;
        background: none;
        padding-inline: 0;
    }
    .match-summary :deep(.region-summary)::before {
        content: "";
        position: absolute;
        z-index: -1;
        inset: calc(-1 * var(--inset)) calc(-1 * var(--inset)) -2.5rem;
        background:
            linear-gradient(#06162400 25%, #061624a6 75%),
            linear-gradient(90deg, #061624e0, #06162480 40%, #0616241f 75%),
            var(--region-art, url("/images/orbit-day.webp")) center 45% / cover no-repeat;
        mask-image: linear-gradient(#000 45%, transparent);
        pointer-events: none;
    }
    .match-summary :deep(:is(.settings-summary, .region-copy)) {
        text-shadow: 0 1px 5px #020b19;
    }
    .match-summary :deep(:is(.settings-summary dt, .region-copy p)) {
        color: #d3e3ee;
    }
    .match-summary :deep(.configuration-tools .btn) {
        background: #061624c7;
    }
}
@media (orientation: portrait) and (max-width: 540px) and (max-height: 780px) {
    /* The region and mode take the place of the settings heading. */
    .match-summary :deep(.settings-display) {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.5rem;
        align-items: center;
    }
    .match-summary :deep(.configuration-header) {
        grid-area: 1/2;
    }
    .match-summary :deep(.configuration-header h2),
    .match-summary :deep(.display-mobile-rules),
    .match-summary :deep(.settings-summary .ui-icon) {
        display: none;
    }
    .match-summary :deep(.configuration-summary) {
        display: contents;
    }
    .match-summary :deep(.region-summary) {
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        gap: 0.4rem;
    }
    .match-summary :deep(.settings-summary) {
        grid-column: 1/-1;
        grid-template-columns: auto 1fr 1fr;
        column-gap: 0.45rem;
    }
    .match-summary :deep(.settings-summary > div) {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.3rem;
    }
    .match-summary :deep(.settings-summary dt) {
        font-size: clamp(0.7rem, 3.2vw, 0.8125rem);
    }
    .match-summary :deep(.settings-summary dd) {
        margin: 0;
        font-size: 1rem;
    }
}
@media (max-width: 760px) and (orientation: portrait) and (max-height: 680px) {
    .lobby-frame {
        padding-block: max(0.35rem, var(--gb-safe-top)) max(0.5rem, var(--gb-safe-bottom));
    }
    .room-headline {
        padding-block: 0.5rem;
        gap: 0.4rem;
    }
    .lobby-content {
        --inset: 0.65rem;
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
        grid-template-areas: "headline status account leave";
        grid-template-rows: auto;
        padding-bottom: 0.45rem;
        gap: 0.4rem;
    }
    .room-brand {
        display: none;
    }
    .room-headline {
        grid-template-columns: minmax(0, 1fr) auto;
        justify-items: start;
        align-items: center;
        gap: 0.4rem;
        padding: 0;
    }
    .room-headline h1 {
        display: block;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: clamp(1rem, 2.7vw, 1.25rem);
        letter-spacing: -0.035em;
    }
    .room-access {
        padding: 1px;
    }
    .room-access :deep(.btn),
    .room-leave {
        min-height: 44px;
        padding: 0.4rem 0.7rem;
        font-size: 0.8rem;
        gap: 0.35rem;
    }
    .lobby-content {
        --inset: 0.8rem;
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
    .match-summary :deep(.region-summary) {
        align-items: flex-end;
    }
    .match-summary :deep(.region-summary > :not(.region-copy)) {
        margin-bottom: 0.4rem;
    }
    .match-summary :deep(.region-copy strong) {
        font-size: 1.3rem;
    }
    .match-summary :deep(.region-summary)::before {
        border-top-right-radius: 1.1rem;
    }
}
@media (max-width: 520px), (orientation: landscape) and (max-height: 540px) and (max-width: 900px) {
    .room-connection :deep(.connection-label) {
        @apply sr-only;
    }
}
@media (orientation: landscape) and (max-height: 540px) and (max-width: 900px) {
    .room-access :deep(.code-label) {
        display: none;
    }
}
@media (max-width: 360px), (orientation: landscape) and (max-width: 740px) {
    .room-access :deep(.invite-label) {
        display: none;
    }
    .room-access :deep(.invite-compact-label) {
        display: inline;
    }
    .room-connection {
        padding-inline: 0.1rem;
    }
    .lobby-content {
        --inset: 0.6rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .room-headline {
        animation: atlas-arrive 350ms ease-out backwards;
    }
    .lobby-content {
        animation: atlas-arrive 410ms 90ms ease-out backwards;
    }
}
</style>
