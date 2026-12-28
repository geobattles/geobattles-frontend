<template>
    <button
        ref="button"
        class="btn btn-command"
        :class="lobby.isPlayerReady ? 'undo-ready' : ['btn-secondary', 'ready-prompt', { 'ready-cue': cue }]"
        type="button"
        :aria-label="lobby.isPlayerReady ? (replay ? 'Cancel rematch readiness' : 'Change ready status') : undefined"
        :aria-pressed="replay ? lobby.isPlayerReady : undefined"
        :disabled="disabled"
        :aria-disabled="request.isReadyPending || undefined"
        :aria-busy="request.isReadyPending"
    >
        <span v-if="request.isReadyPending" class="spinner" role="status" aria-label="Updating readiness" />
        <template v-else-if="lobby.isPlayerReady">
            <UiIcon name="check" class="undo-check" />
            <span>{{ short ? "Ready" : "You’re ready" }}</span>
            <span class="undo-badge" aria-hidden="true"><UiIcon name="close" /></span>
        </template>
        <template v-else>
            <svg class="ready-hand" viewBox="0 0 36 40" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
</template>

<script setup lang="ts">
// Asks for readiness, then turns into the control that takes it back.
defineProps<{ replay: boolean; short: boolean; cue: boolean; disabled: boolean }>();
const lobby = useLobbyStore();
const request = useRequestState();
const handId = useId();
const button = useTemplateRef("button");
defineExpose({ focus: () => button.value?.focus({ preventScroll: true }) });
</script>

<style scoped>
[aria-disabled="true"] {
    opacity: 0.65;
    cursor: wait;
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
.ready-prompt:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -5px;
}
.btn.ready-prompt:enabled,
.btn.ready-prompt:enabled:hover {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
}
.btn.ready-prompt:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.btn.undo-ready {
    gap: 0.42rem;
    padding: 0.25rem 0.52rem 0.25rem 0.8rem;
    border-color: var(--gb-menu-border);
    background: var(--gb-raised);
    box-shadow:
        inset 0 1px #c8ffe422,
        0 4px 14px #00140f40;
    color: var(--gb-accent);
}
.btn.undo-ready:enabled:hover {
    background: var(--gb-raised);
    border-color: var(--gb-accent);
    color: var(--gb-accent-hover);
}
.btn.undo-ready:enabled:active {
    transform: scale(0.975);
}
.undo-check {
    flex: none;
    box-sizing: content-box;
    width: 0.95rem;
    height: 0.95rem;
    padding: 0.12em;
    border-radius: 50%;
    background: var(--gb-accent);
    color: var(--gb-raised);
}
.undo-badge {
    display: inline-grid;
    place-items: center;
    width: 1.25rem;
    height: 1.25rem;
    margin-inline-start: 0.1rem;
    border-radius: 50%;
    background: #ffffff14;
    color: var(--gb-text);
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
</style>
