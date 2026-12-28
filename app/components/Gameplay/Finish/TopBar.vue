<template>
    <header class="top-bar">
        <div class="top-bar-inner">
            <UiWordmark class="brand" />
            <h1 v-if="titled" class="title">Expedition Complete</h1>
            <SocketConnectionStatus v-if="connection" class="connection" />
            <div class="controls">
                <slot />
                <UiSoundButton v-if="!compact" class="control" />
                <button
                    v-if="titled && compact"
                    ref="journeyButton"
                    class="control journey-button"
                    type="button"
                    title="Journey Map"
                    aria-label="Journey Map"
                    aria-haspopup="dialog"
                    :aria-expanded="journeyOpen"
                    @click="emit('openJourney')"
                >
                    <UiIcon name="map" /><span><span class="journey-prefix">Journey </span>Map</span>
                </button>
                <button
                    v-if="ui.fullscreenAvailable"
                    class="control"
                    type="button"
                    :aria-label="ui.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                    @click="ui.toggleFullscreen()"
                >
                    <UiIcon :name="ui.isFullscreen ? 'shrink' : 'fullscreen'" />
                </button>
                <button class="control leave" type="button" aria-label="Leave lobby" @click="emit('leave')"><UiIcon name="leave" /></button>
            </div>
        </div>
    </header>
</template>

<script setup lang="ts">
// The default slot takes extra tools, which lead the row of controls.
defineProps<{ titled: boolean; connection: boolean; compact: boolean; journeyOpen: boolean }>();
const emit = defineEmits<{ openJourney: []; leave: [] }>();
const ui = useUIManagerStore();
const journeyButton = useTemplateRef("journeyButton");
defineExpose({ focusJourney: () => journeyButton.value?.focus({ preventScroll: true }) });
</script>

<style scoped>
.top-bar {
    padding-top: max(0.55rem, var(--gb-safe-top));
}
.top-bar-inner,
.controls {
    display: flex;
    align-items: center;
}
.top-bar-inner {
    gap: clamp(0.5rem, 1.35vw, 1.35rem);
    width: 100%;
    max-width: 98rem;
    min-height: 3rem;
    margin-inline: auto;
    padding-inline: max(var(--finish-space), var(--gb-safe-left)) max(var(--finish-space), var(--gb-safe-right));
}
.top-bar-inner .brand {
    font-size: clamp(1rem, 2vw, 1.55rem);
}
.title {
    padding-inline-start: 1em;
    border-left: 1px solid var(--gb-menu-border);
    font-size: clamp(1rem, 1.5vw, 1.35rem);
    font-weight: 750;
}
.connection,
.controls {
    margin-inline-start: auto;
}
.connection + .controls {
    margin-inline-start: 0;
}
.connection.badge-success {
    border-color: transparent;
    background: none;
    color: var(--gb-accent);
}
.controls {
    gap: 0.4rem;
}
.control {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    gap: 0.42rem;
    min-width: 44px;
    min-height: 44px;
    padding: 0.28rem 0.72rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    font-size: 0.85rem;
    font-weight: 720;
    line-height: 1.15;
}
.control:hover {
    border-color: var(--gb-text);
    background: var(--gb-raised);
}
.leave {
    color: var(--gb-danger);
}
@media (max-width: 920px) {
    .title {
        @apply sr-only;
    }
}
@media screen(stacked-finish) {
    .top-bar {
        padding-top: max(0.25rem, var(--gb-safe-top));
    }
    .top-bar-inner {
        min-height: 2.55rem;
        gap: 0.4rem;
    }
    .control {
        padding-inline: 0.55rem;
        font-size: 0.76rem;
    }
}
@media (max-width: 700px) {
    .controls {
        container: actions / inline-size;
        flex: 1;
        justify-content: flex-end;
        gap: 0.3rem;
    }
    .control {
        gap: 0.32rem;
        white-space: nowrap;
    }
    .connection.badge-success {
        padding: 0;
        margin-inline-start: 0;
    }
    .connection.badge-success :deep(.connection-label) {
        @apply sr-only;
    }
}
@media (max-width: 485px) {
    .connection {
        max-width: 6.25rem;
        padding-inline: 0.32rem;
        font-size: 0.68rem;
        white-space: normal;
    }
}
@media (max-width: 360px) {
    .top-bar-inner:has(.connection:not(.badge-success)) .brand {
        @apply sr-only;
    }
}
@media screen(phone) {
    .brand :deep(span),
    .connection.badge-success :deep(.connection-label) {
        @apply sr-only;
    }
}
@media screen(phone-portrait) and (max-width: 340px) {
    .top-bar-inner:has(.can-share) .brand {
        @apply sr-only;
    }
}
@media screen(phone-landscape) {
    .top-bar-inner {
        padding: 0;
        gap: 0.25rem;
    }
    .brand,
    .title {
        @apply sr-only;
    }
    .connection {
        margin: 0;
        padding: 0;
        font-size: 0.69rem;
    }
    .controls {
        container: actions / inline-size;
        flex: 1;
        justify-content: space-between;
        gap: 2px;
        overflow-x: auto;
        scrollbar-width: thin;
    }
}
@container actions (max-width: 330px) {
    .control {
        padding-inline: 0.4rem;
        gap: 0.2rem;
    }
}
@container actions (max-width: 300px) {
    .journey-prefix {
        display: none;
    }
}
@container actions (max-width: 250px) {
    .journey-button span {
        display: none;
    }
}
/* Native sharing leaves less room for the map label. */
@container actions (max-width: 355px) {
    .controls:has(.can-share) .journey-button span {
        display: none;
    }
}
</style>
