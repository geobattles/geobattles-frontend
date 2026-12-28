<template>
    <header class="recap-header">
        <div class="recap-header-inner">
            <span class="recap-brand"
                ><img src="/images/emerald-mark.svg" width="28" height="30" alt="GeoBattles" /><span aria-hidden="true">Geo<b>Battles</b></span></span
            >
            <div class="round-progress">
                <span :aria-label="'Round ' + round + ' of ' + roundCount"
                    ><span class="round-word">Round </span><b>{{ round }}</b> <span>/ {{ roundCount }}</span></span
                >
                <progress v-if="roundCount" :value="round" :max="roundCount" aria-label="Match progress" />
            </div>
            <div v-if="phone" ref="connectionSlot" class="recap-connection" />
            <div class="recap-controls" aria-label="Game controls">
                <SocketConnectionStatus v-if="active && !online" />
                <UiSoundButton v-if="!compact || online" class="recap-control recap-audio" />
                <button
                    v-if="ui.fullscreenAvailable"
                    class="recap-control"
                    type="button"
                    :aria-label="ui.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                    @click="ui.toggleFullscreen()"
                >
                    <UiIcon :name="ui.isFullscreen ? 'shrink' : 'fullscreen'" />
                </button>
                <GameplayLiveEndMatchControl phase="MID-ROUND" />
                <button class="recap-control recap-leave" type="button" aria-label="Leave lobby" @click="emit('leaveLobby')"><UiIcon name="leave" /></button>
            </div>
        </div>
    </header>
</template>
<script setup lang="ts">
defineProps<{ round: number; roundCount: number; active: boolean; online: boolean; compact: boolean; phone: boolean }>();
const emit = defineEmits<{ leaveLobby: []; connectionTarget: [element: HTMLElement | null] }>();
const ui = useUIManagerStore();
const connectionSlot = useTemplateRef("connectionSlot");
watchEffect(() => emit("connectionTarget", connectionSlot.value));
</script>
<style scoped>
.recap-header {
    background: var(--gb-menu-panel);
    border-block-end: 1px solid var(--gb-menu-border);
    padding-block-start: var(--gb-safe-top);
}
.recap-header-inner {
    width: 100%;
    max-width: 112rem;
    margin-inline: auto;
    padding-inline: max(var(--recap-gutter), var(--gb-safe-left)) max(var(--recap-gutter), var(--gb-safe-right));
    display: flex;
    align-items: center;
    gap: clamp(0.45rem, 2vw, 1.65rem);
    min-height: 3.65rem;
}
.recap-brand {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 0.43rem;
    font: italic 900 clamp(1rem, 2.45vw, 1.45rem) / 1 var(--gb-font-display);
    letter-spacing: -0.045em;
}
.recap-brand img {
    width: clamp(1.2rem, 2.9vw, 1.65rem);
    height: auto;
}
.recap-brand b,
.round-progress b {
    color: var(--gb-accent);
}
.round-progress {
    display: flex;
    align-items: center;
    gap: clamp(0.5rem, 2vw, 1.25rem);
    padding-inline-start: clamp(0.45rem, 2vw, 1.65rem);
    border-inline-start: 1px solid var(--gb-menu-border);
    font: 750 clamp(0.8rem, 1.52vw, 1rem) / 1 var(--gb-font-display);
    white-space: nowrap;
}
.round-progress b {
    font-size: 1.28em;
    font-variant-numeric: tabular-nums;
}
.round-progress progress {
    appearance: none;
    inline-size: clamp(3rem, 9vw, 7rem);
    block-size: 0.32rem;
    overflow: hidden;
    border: 0;
    border-radius: 1rem;
    background: var(--gb-raised);
    accent-color: var(--gb-accent);
}
.round-progress progress::-webkit-progress-bar {
    background: var(--gb-raised);
}
.round-progress progress::-webkit-progress-value {
    background: var(--gb-accent);
    border-radius: 1rem;
}
.round-progress progress::-moz-progress-bar {
    background: var(--gb-accent);
    border-radius: 1rem;
}
.recap-controls {
    display: flex;
    align-items: center;
    justify-content: end;
    min-width: 0;
    margin-inline-start: auto;
    gap: clamp(0.28rem, 1vw, 0.65rem);
}
.recap-controls :deep(.badge) {
    white-space: nowrap;
}
.recap-control {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 50%;
    background: var(--gb-menu-panel);
}
.recap-control:hover {
    border-color: var(--gb-line);
    background: var(--gb-raised);
}
.recap-leave {
    color: var(--gb-danger);
}
.compact-recap .recap-header-inner {
    min-height: 2.75rem;
    gap: clamp(0.32rem, 1.3vw, 0.72rem);
}
.compact-recap .recap-brand {
    font-size: clamp(0.9rem, 2.7vw, 1.16rem);
}
.recap-controls :deep(.end-match-control) {
    inline-size: 44px;
    block-size: 44px;
    border-radius: 999px;
}
@media screen(phone) {
    .recap-header-inner:has(.connection-strip) :is(.round-progress, .recap-brand),
    .recap-header-inner:has(.connection-strip) :deep(.badge),
    .recap-connection :deep(.connection-strip span) {
        @apply sr-only;
    }
    .recap-connection:not(:has(.connection-strip, .connection-failure-pill)) {
        display: none;
    }
    .recap-connection:has(.connection-strip) {
        flex: 1;
        min-width: 0;
    }
    .recap-connection :deep(.game-connection-banner) {
        position: static;
        width: auto;
    }
    .recap-connection :deep(.connection-strip) {
        gap: 0.3rem;
        padding: 0.25rem;
        border: 0;
        background: none;
        box-shadow: none;
        font-size: 0.77rem;
    }
}
.landscape-recap .recap-header-inner {
    min-height: 2.6rem;
}
.landscape-recap .recap-brand > span {
    @apply sr-only;
}
@media (max-width: 480px) {
    .compact-recap .round-progress {
        gap: 0.38rem;
        padding-inline-start: 0.4rem;
    }
    .compact-recap .round-progress progress {
        inline-size: clamp(1.5rem, 8vw, 2.8rem);
    }
    .recap-controls :deep(.badge) {
        padding-inline: 0.3rem;
        font-size: 0.65rem;
    }
    .recap-header-inner:has(.badge) .recap-brand > span {
        display: none;
    }
}
@media (max-width: 399px) {
    .recap-header-inner:has(.badge) .round-progress {
        @apply sr-only;
    }
}
@media (max-width: 520px) {
    .recap-brand > span {
        @apply sr-only;
    }
}
@media (max-width: 360px) {
    .recap-controls .recap-audio {
        display: none;
    }
}
@media (min-height: 480px) {
    .compact-recap .recap-header-inner {
        min-height: 52px;
    }
}
@media screen(phone-landscape) {
    .landscape-recap .recap-header {
        position: relative;
        z-index: 3;
        grid-area: header;
        container: recap-header / inline-size;
        min-width: 0;
        padding: 0;
        border: 0;
        background: none;
    }
    .landscape-recap .recap-header-inner {
        gap: 0.45rem;
        min-height: 44px;
        padding-inline: 0.3rem 0;
    }
    .landscape-recap .round-progress {
        padding: 0;
        border: 0;
    }
    .landscape-recap .round-progress progress {
        @apply sr-only;
    }
}
/* Only the short landscape header is a container. A notch narrows it at any screen width. */
@container recap-header (max-width: 325px) {
    .landscape-recap .recap-brand {
        @apply sr-only;
    }
}
@container recap-header (max-width: 288px) {
    .landscape-recap .round-word {
        @apply sr-only;
    }
    .landscape-recap .recap-header-inner {
        gap: 0.3rem;
    }
}
@container recap-header (max-width: 235px) {
    .landscape-recap .recap-header-inner {
        gap: 0.2rem;
        padding-inline-start: 0;
    }
    .landscape-recap .recap-controls {
        gap: 0;
    }
}
</style>
