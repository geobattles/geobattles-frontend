<template>
    <section class="ready-check" :class="{ 'waiting-ready': !replay, 'rematch-ready': replay }" :aria-label="replay ? 'Rematch readiness' : 'Ready check'">
        <div v-if="replay" class="ready-heading">
            <h2>Rematch</h2>
            <span class="badge ready-status" :class="{ 'badge-success': lobby.allPlayersReady }" aria-live="polite"
                ><span class="status-dot" aria-hidden="true" />{{ lobby.readyPlayerCount }} / {{ members.length }} ready</span
            >
            <div v-if="$slots.tools" class="rematch-tools"><slot name="tools" /></div>
        </div>

        <div class="ready-actions" :class="{ 'has-start': showStart }">
            <button
                ref="readyButton"
                class="btn btn-command"
                :class="{
                    'btn-secondary': !lobby.isPlayerReady,
                    'undo-ready': lobby.isPlayerReady,
                    'ready-prompt': !lobby.isPlayerReady,
                    'ready-cue': showReadyCue,
                    'is-ready': replay && lobby.isPlayerReady,
                }"
                type="button"
                :aria-label="lobby.isPlayerReady ? (replay ? 'Cancel rematch readiness' : 'Change ready status') : undefined"
                :aria-pressed="replay ? lobby.isPlayerReady : undefined"
                :disabled="!canReady || request.isStartPending"
                :aria-disabled="request.isReadyPending || undefined"
                :aria-busy="request.isReadyPending"
                @click="toggleReady"
            >
                <span v-if="request.isReadyPending" class="spinner" role="status" aria-label="Updating readiness" />
                <template v-else-if="lobby.isPlayerReady">
                    <UiIcon name="check" class="undo-check" />
                    <span class="undo-label">{{ showStart ? "Ready" : "You’re ready" }}</span>
                    <span class="undo-badge" aria-hidden="true"><UiIcon name="close" /></span>
                </template>
                <template v-else>
                    <svg
                        class="ready-hand"
                        viewBox="0 0 36 40"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <circle class="tap-ring" cx="14" cy="10" r="8" />
                        <path class="tap-rays" d="M14 4V1.5M7.5 6.5 5.5 4.5M20.5 6.5l2-2" />
                        <defs>
                            <radialGradient :id="handId" cx="38%" cy="35%" r="72%">
                                <stop stop-color="#fff28a" />
                                <stop offset=".52" stop-color="#ffcf32" />
                                <stop offset=".84" stop-color="#ffad16" />
                                <stop offset="1" stop-color="#ed7909" />
                            </radialGradient>
                            <linearGradient :id="handId + '-finger'" x2="1" y2=".2">
                                <stop stop-color="#ffb016" />
                                <stop offset=".32" stop-color="#ffdf4f" />
                                <stop offset=".65" stop-color="#ffe76c" />
                                <stop offset="1" stop-color="#ffb11b" />
                            </linearGradient>
                        </defs>
                        <g class="tap-pointer" stroke="#a7540b" stroke-width="1.25">
                            <path
                                :fill="'url(#' + handId + ')'"
                                d="M10.6 23.2V10.4C10.6 5.3 17.4 5.3 17.4 10.4V17C18.6 14.5 22.8 14.9 23.3 18C25 16.4 28.5 17.3 28.7 20.4C31 19.3 33.3 21.1 33 24.5L32.5 28.4C32 32.5 29.5 36.2 25.6 36.8C22 37.4 17.3 37.2 14.7 35.9C11 34 9.4 30.7 6.5 27.1L3.8 23.9C1.5 20.8 5.2 18.4 8.2 20.8Z"
                            />
                            <path :fill="'url(#' + handId + '-finger)'" stroke="none" d="M11.2 24V10.4C11.2 6.1 16.8 6.1 16.8 10.4V22Z" />
                            <path stroke="#db790c" d="M17.4 17v5.1m5.9-4.1-.2 5m5.6-2.6-.4 4.1M10.6 23.2l1.5 1.7" />
                            <path stroke="#fff6ad" stroke-width="1.5" d="M12.7 15v-4.5q0-1.6 1.3-1.6M5 22q1-.7 2.4.6l1.2 1.3M19.2 17.8q.6-.9 1.6-.5M25 19.5l.8.2" />
                            <path stroke="#f08b0a" stroke-width="1.6" d="M16 34.2q4 2.1 10.1.5" />
                        </g>
                    </svg>
                    <span>{{ replay ? "Ready for rematch" : "Ready up" }}</span>
                </template>
            </button>
            <Transition name="start-reveal">
                <button
                    v-if="showStart"
                    ref="startButton"
                    class="btn btn-command start-game-btn"
                    type="button"
                    :disabled="!!blockedReason || request.isStartPending || request.isReadyPending"
                    :aria-busy="request.isStartPending"
                    :title="blockedReason || undefined"
                    @click="start"
                >
                    <span v-if="request.isStartPending" class="spinner" /><UiIcon v-else name="arrow" />{{ replay ? "Start New Game" : "Start game" }}
                </button>
            </Transition>
        </div>
        <Transition name="feedback-fade" mode="out-in">
            <p v-if="feedback" :key="feedback" class="field-help ready-feedback" role="status">{{ feedback }}</p>
        </Transition>
    </section>
</template>
<script setup lang="ts">
const handId = useId();
const props = withDefaults(defineProps<{ replay?: boolean; cueActive?: boolean }>(), {
    replay: false,
    cueActive: true,
});
const lobby = useLobbyStore();
const socket = useWebSocketStore();
const actions = useLobbySocketActions();
const player = usePlayerInfo();
const request = useRequestState();
const readyButton = ref<HTMLButtonElement | null>(null);
const startButton = ref<HTMLButtonElement | null>(null);
const members = computed(() => Object.values(lobby.lobbySettings?.playerList ?? {}).filter((member) => member.connected || member.ready));
const me = computed(() => (player.value.ID ? lobby.lobbySettings?.playerList[player.value.ID] : undefined));
const canReady = computed(
    () => socket.isConnected && socket.isOnline && !!me.value?.connected && !lobby.modifySettingsModal && ["WAITING", "FINISHED"].includes(lobby.lobbySettings?.phase ?? "")
);
const showReadyCue = computed(() => props.cueActive && !lobby.isPlayerReady && canReady.value && !request.isReadyPending && !request.isStartPending);
const { $feedback } = useNuxtApp();
watch(
    () => me.value?.ready,
    (ready, previous) => {
        if (ready && previous === false && canReady.value) $feedback.play("ready");
    }
);
const blockedReason = computed(() => {
    if (!socket.isConnected || !socket.isOnline) return "Reconnect before starting.";
    if (!lobby.allPlayersReady) return "Waiting for every explorer to mark ready.";
    if (lobby.modifySettingsModal) return "Finish reviewing the settings first.";
    return actions.startUnavailableReason;
});
const showStart = computed(() => lobby.isPlayerAdmin() && (lobby.allPlayersReady || request.isStartPending));
const feedback = computed(() => {
    if (!props.replay) {
        if (request.isReadyPending) return "Updating readiness…";
        if (request.isStartPending) return "Finding a location…";
        if (!socket.isConnected || !socket.isOnline) return "";
        if (showStart.value) {
            if (actions.startUnavailableReason && blockedReason.value === actions.startUnavailableReason) return "Maps is not configured in this build.";
            return blockedReason.value || "Everyone is ready.";
        }
        if (lobby.isPlayerReady) return lobby.allPlayersReady ? "Waiting for the host to start." : "Waiting for the other players.";
        return "";
    }
    if (request.isReadyPending) return "Updating readiness…";
    if (request.isStartPending) return "Finding your next location…";
    if (!socket.isConnected || !socket.isOnline) return "Reconnecting…";
    if (!lobby.isPlayerReady) return me.value?.rematchSeat ? "Your rematch seat is open." : "";
    if (!lobby.allPlayersReady) return "Waiting for players.";
    if (!lobby.isPlayerAdmin()) return "Waiting for the host.";
    if (actions.startUnavailableReason && blockedReason.value === actions.startUnavailableReason) return "Maps is not configured in this build.";
    return blockedReason.value || "Everyone is ready.";
});
watch(showStart, (visible) => {
    if (visible || document.activeElement !== startButton.value) return;
    void nextTick(() => readyButton.value?.focus({ preventScroll: true }));
});
const toggleReady = () => {
    if (canReady.value && !request.isReadyPending && !request.isStartPending) lobby.setReady(!lobby.isPlayerReady);
};
const start = () => {
    if (!blockedReason.value && !request.isStartPending && !request.isReadyPending) actions.start();
};
</script>
<style scoped>
.ready-heading {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
}
.ready-heading h2 {
    font-size: 1rem;
    font-weight: 800;
}
.ready-status {
    font-variant-numeric: tabular-nums;
    background: var(--gb-bg);
    font-size: 0.7rem;
}
.ready-actions {
    display: flex;
    gap: 0.42rem;
    align-items: stretch;
    flex-wrap: nowrap;
    margin-top: 0.4rem;
}
.ready-actions > button {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 48px;
    border-radius: 999px;
    font-weight: 800;
    white-space: nowrap;
    transition:
        background 220ms ease,
        border-color 220ms ease,
        color 200ms ease,
        box-shadow 220ms ease,
        transform 140ms ease;
}
.ready-actions > .undo-ready {
    flex: 1 1 auto;
    min-height: 44px;
    gap: 0.42rem;
    padding: 0.25rem 0.52rem 0.25rem 0.8rem;
    border: 1px solid #70d9af66;
    border-radius: 999px;
    background: linear-gradient(145deg, #134436e8, #082921f0);
    box-shadow:
        inset 0 1px #c8ffe422,
        0 4px 14px #00140f40;
    color: #bdf8da;
    font-size: 0.82rem;
    font-weight: 760;
    letter-spacing: normal;
}
.ready-actions.has-start > .undo-ready {
    flex: 0 0 auto;
}
.ready-actions > .undo-ready:enabled:hover {
    border-color: #a4f5cf99;
    background: linear-gradient(145deg, #1b5645f2, #0d362cf5);
    color: #e6fff2;
}
.ready-actions > .undo-ready:enabled:active {
    transform: scale(0.975);
}
.ready-check > .field-help {
    font-size: 0.75rem;
    line-height: 1.4;
}
.ready-feedback:not(:empty) {
    margin-top: 0.45rem;
}
.undo-check {
    width: 0.95rem;
    height: 0.95rem;
    color: #70e5a8;
    flex: none;
}
.undo-badge {
    display: inline-grid;
    place-items: center;
    width: 1.25rem;
    height: 1.25rem;
    margin-inline-start: 0.1rem;
    border-radius: 50%;
    background: #ffffff14;
    color: #a8d8c5;
    transition:
        background-color 140ms ease,
        color 140ms ease;
}
.undo-badge .ui-icon {
    width: 0.72rem;
    height: 0.72rem;
}
.undo-ready:enabled:hover .undo-badge {
    background: #ff998930;
    color: #ffd0ad;
}
.start-reveal-enter-active,
.start-reveal-leave-active {
    overflow: hidden;
    transition:
        max-width 280ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 220ms ease,
        transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
        padding 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.start-reveal-enter-from,
.start-reveal-leave-to {
    max-width: 0;
    opacity: 0;
    padding-inline: 0;
    transform: translateX(10px) scale(0.96);
}
.start-reveal-enter-to,
.start-reveal-leave-from {
    max-width: 28rem;
    opacity: 1;
    transform: translateX(0) scale(1);
}
.feedback-fade-enter-active,
.feedback-fade-leave-active {
    transition:
        opacity 180ms ease,
        transform 180ms ease;
}
.feedback-fade-enter-from {
    opacity: 0;
    transform: translateY(3px);
}
.feedback-fade-leave-to {
    opacity: 0;
    transform: translateY(-2px);
}
@media (prefers-reduced-motion: reduce) {
    .start-reveal-enter-active,
    .start-reveal-leave-active,
    .feedback-fade-enter-active,
    .feedback-fade-leave-active,
    .ready-actions > button {
        transition: none;
    }
}

.ready-actions > .ready-prompt:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -5px;
}
.ready-prompt {
    position: relative;
    isolation: isolate;
    overflow: hidden;
}
.ready-hand {
    flex: none;
    width: 1.95em;
    height: 2.17em;
    overflow: visible;
}
.tap-pointer {
    transform-origin: 17px 24px;
    filter: drop-shadow(0 1px 1px #63350045);
}
.tap-ring {
    opacity: 0;
    transform-origin: 14px 10px;
}
.ready-cue::before,
.ready-cue::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    border-radius: inherit;
}
.ready-cue::before {
    background: linear-gradient(115deg, #ffe580 3%, #ffb13a 39%, #ff8522 72%, #ff691d);
    opacity: 0.8;
}
@media (prefers-reduced-motion: no-preference) {
    .ready-cue {
        --tap-cycle: 2.8s;
    }
    .ready-cue::before {
        animation: ready-warmth var(--tap-cycle) ease-in-out infinite;
    }
    .ready-cue::after {
        background: linear-gradient(110deg, transparent 32%, #ffffff75 49%, #ffffff28 54%, transparent 68%);
        animation: ready-sheen var(--tap-cycle) ease-in-out infinite;
    }
    .ready-cue .tap-pointer {
        animation: point-up var(--tap-cycle) ease-in-out infinite;
    }
    .ready-cue .tap-ring {
        animation: tap-ripple var(--tap-cycle) ease-out infinite;
    }
    .ready-cue .tap-rays {
        animation: tap-flash var(--tap-cycle) ease-out infinite;
    }
}
@keyframes point-up {
    0%,
    45%,
    100% {
        transform: translateY(2px);
    }
    7% {
        transform: translateY(4px) scale(0.96);
    }
    16% {
        transform: translateY(-4px) scale(1.09);
    }
    27% {
        transform: translateY(3px) scale(0.98);
    }
    35% {
        transform: translateY(0) scale(1.02);
    }
}
@keyframes tap-ripple {
    0%,
    15% {
        opacity: 0;
        transform: scale(0.35);
    }
    17% {
        opacity: 0.65;
    }
    33%,
    100% {
        opacity: 0;
        transform: scale(1.3);
    }
}
@keyframes tap-flash {
    0%,
    12%,
    35%,
    100% {
        opacity: 0;
    }
    16%,
    23% {
        opacity: 1;
    }
}
/* The fingertip reaches its highest point at 16% of the shared cycle. */
@keyframes ready-warmth {
    0%,
    16%,
    76%,
    100% {
        opacity: 0;
    }
    24%,
    38% {
        opacity: 1;
    }
}
@keyframes ready-sheen {
    0%,
    16% {
        transform: translateX(-72%);
    }
    58%,
    100% {
        transform: translateX(72%);
    }
}
.ready-actions > [aria-disabled="true"] {
    opacity: 0.65;
    cursor: wait;
}
.rematch-ready .ready-heading {
    gap: 0.4rem;
}
.rematch-tools {
    display: flex;
    margin-inline-start: auto;
}
.rematch-ready h2 {
    color: var(--gb-text);
    font-size: clamp(0.94rem, 1.65vw, 1.25rem);
    font-weight: 825;
    letter-spacing: -0.035em;
}
.rematch-ready .ready-status {
    border: 0;
    background: transparent;
    color: var(--gb-muted);
    font-size: 0.77rem;
    padding: 0;
}
.rematch-ready .ready-status.badge-success {
    color: var(--gb-accent);
}
.rematch-ready .ready-actions {
    gap: 0.38rem;
    margin-top: clamp(0.32rem, 1.1dvh, 0.7rem);
}
.rematch-ready .ready-actions > button {
    min-height: clamp(44px, 6.85dvh, 60px);
    padding: 0.35rem 0.8rem;
    font-size: clamp(0.94rem, 1.36vw, 1.12rem);
    font-weight: 835;
    letter-spacing: -0.02em;
    line-height: 1.15;
}
.rematch-ready .ready-actions > .undo-ready {
    padding: 0.25rem 0.5rem 0.25rem 0.78rem;
    font-size: 0.87rem;
}
.ready-check .ready-actions > :is(.start-game-btn, .ready-prompt):enabled {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    box-shadow: var(--gb-scenic-action-shadow);
}
.ready-check .ready-actions > :is(.start-game-btn, .ready-prompt):enabled:hover {
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.waiting-ready .ready-actions {
    margin-top: 0;
    gap: 0.6rem;
}
.waiting-ready .ready-actions > button {
    font-size: clamp(0.94rem, 1.24vw, 1.125rem);
    font-weight: 835;
    letter-spacing: -0.02em;
    min-height: 56px;
}
.ready-check .ready-actions > .undo-ready {
    background: var(--gb-raised);
    color: var(--gb-accent);
    border-color: var(--gb-menu-border);
}
.ready-check .ready-actions > .undo-ready:enabled:hover {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
    color: var(--gb-accent-hover);
}
.ready-check .undo-check {
    border-radius: 50%;
    background: var(--gb-accent);
    color: var(--gb-raised);
    padding: 0.12em;
    box-sizing: content-box;
}
.ready-check .undo-badge {
    color: var(--gb-text);
}
.ready-check .ready-feedback {
    text-align: center;
    font-weight: 570;
}
.ready-check .ready-actions > button:not(.undo-ready) > .ui-icon {
    width: 1.05em;
}
.ready-check .start-game-btn:disabled {
    color: var(--gb-muted);
    border-color: var(--gb-menu-border);
    background: var(--gb-raised);
    box-shadow: none;
    opacity: 0.85;
}
@media (max-width: 760px), (max-height: 640px) {
    .waiting-ready .ready-actions > button {
        min-height: 52px;
        padding: 0.35rem 0.65rem;
        gap: 0.4rem;
        font-size: 0.9375rem;
    }
    .waiting-ready .ready-actions.has-start > button {
        font-size: clamp(0.76rem, 3.48vw, 0.92rem);
    }
    .waiting-ready .ready-feedback:not(:empty) {
        margin-top: 0.3rem;
        font-size: 0.72rem;
    }
}
.rematch-ready .ready-feedback:not(:empty) {
    margin-top: 0.32rem;
    font-size: 0.72rem;
    line-height: 1.25;
}
@media (max-width: 475px), (orientation: landscape) and (max-width: 760px) {
    .rematch-ready .ready-actions > button {
        gap: 0.32rem;
        padding-inline: 0.45rem;
        font-size: 0.88rem;
    }
    .rematch-ready .ready-actions.has-start > button {
        font-size: 0.78rem;
    }
    .rematch-ready .ready-status {
        font-size: 0.71rem;
    }
}
@media (orientation: landscape) and (max-height: 435px) {
    .rematch-ready .ready-actions > button {
        padding-block: 0.2rem;
    }
    .rematch-ready .ready-feedback:not(:empty) {
        margin-top: 0.16rem;
        font-size: 0.7rem;
    }
}
@media (orientation: landscape) and (max-height: 540px) and (max-width: 600px) {
    .waiting-ready .ready-actions.has-start > .start-game-btn > .ui-icon {
        display: none;
    }
}
</style>
