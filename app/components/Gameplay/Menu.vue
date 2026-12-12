<template>
    <header class="expedition-topbar" :class="{ 'is-compact': compact }">
        <span v-if="!compact" class="expedition-brand"><UiWordmark /></span>
        <slot />
        <div v-if="!compact" class="expedition-actions" aria-label="Game controls">
            <button
                ref="scoresToggle"
                class="hud-button scores-toggle"
                type="button"
                :aria-label="'Round scores, ' + players + (players === 1 ? ' player' : ' players')"
                :aria-expanded="scoresOpen"
                :aria-controls="scoreboardId"
                title="Round scores"
                @click="emit('toggleScores')"
            >
                <UiIcon name="users" /><span>{{ players }} {{ players === 1 ? "player" : "players" }}</span>
            </button>
            <button
                v-if="ui.fullscreenAvailable"
                class="hud-button"
                type="button"
                :aria-label="ui.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                :title="ui.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                @click="ui.toggleFullscreen()"
            >
                <UiIcon :name="ui.isFullscreen ? 'shrink' : 'fullscreen'" />
            </button>
            <GameplayEndMatchControl phase="PLAYING" />
            <button class="hud-button leave-control" type="button" aria-label="Leave lobby" title="Leave lobby" @click="emit('leaveLobbyClicked')">
                <UiIcon name="leave" />
            </button>
        </div>
        <div v-else ref="overflowRoot" class="compact-overflow" aria-label="Game controls">
            <button
                ref="overflowTrigger"
                class="hud-button compact-menu-trigger"
                type="button"
                aria-label="Game menu"
                title="Game menu"
                aria-haspopup="menu"
                :aria-expanded="menuOpen"
                :aria-controls="menuId"
                @click="menuOpen = !menuOpen"
            >
                <UiIcon :name="menuOpen ? 'close' : 'menu'" />
            </button>
            <div v-show="menuOpen" :id="menuId" class="compact-menu-popover" role="menu" aria-label="Game options">
                <button v-if="ui.fullscreenAvailable" class="compact-menu-item" type="button" role="menuitem" @click="toggleFullscreen">
                    <UiIcon :name="ui.isFullscreen ? 'shrink' : 'fullscreen'" />
                    <span>{{ ui.isFullscreen ? "Exit fullscreen" : "Fullscreen" }}</span>
                </button>
                <button v-if="canReturnToStart" class="compact-menu-item" type="button" role="menuitem" @click="returnToStart">
                    <UiIcon name="refresh" />
                    <span>Return to start</span>
                </button>
                <button
                    v-if="endMatch?.available"
                    class="compact-menu-item compact-menu-end"
                    type="button"
                    role="menuitem"
                    aria-haspopup="dialog"
                    aria-label="End match early"
                    :disabled="endMatch.disabled"
                    @click="openEndMatch"
                >
                    <UiIcon name="flag" />
                    <span>End match early</span>
                </button>
                <button class="compact-menu-item compact-menu-leave" type="button" role="menuitem" aria-label="Leave lobby" @click="leaveLobby">
                    <UiIcon name="leave" />
                    <span>Leave lobby</span>
                </button>
            </div>
            <GameplayEndMatchControl ref="endMatch" phase="PLAYING" headless />
        </div>
    </header>
</template>
<script setup lang="ts">
const props = defineProps<{ players: number; scoresOpen: boolean; scoreboardId: string; compact: boolean; canReturnToStart?: boolean }>();
const emit = defineEmits<{ leaveLobbyClicked: []; toggleScores: []; returnToStart: [] }>();
const ui = useUIManagerStore();
const scoresToggle = useTemplateRef("scoresToggle");
const overflowRoot = useTemplateRef("overflowRoot");
const overflowTrigger = useTemplateRef("overflowTrigger");
const endMatch = useTemplateRef<{ open: () => void; available: boolean; disabled: boolean }>("endMatch");
const menuId = useId();
const menuOpen = ref(false);

const closeMenu = (restoreFocus = false) => {
    if (!menuOpen.value) return;
    menuOpen.value = false;
    if (restoreFocus) overflowTrigger.value?.focus({ preventScroll: true });
};
const toggleFullscreen = () => {
    closeMenu();
    void ui.toggleFullscreen();
};
const returnToStart = () => {
    closeMenu();
    emit("returnToStart");
};
const openEndMatch = () => {
    closeMenu();
    endMatch.value?.open();
};
const leaveLobby = () => {
    closeMenu();
    emit("leaveLobbyClicked");
};

const onOutsidePointer = (event: PointerEvent) => {
    if (!menuOpen.value) return;
    const target = event.target;
    if (target instanceof Node && !overflowRoot.value?.contains(target)) closeMenu();
};
const onMenuKeydown = (event: KeyboardEvent) => {
    if (menuOpen.value && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
    }
};
watch(
    () => props.compact,
    (compact) => {
        if (!compact) menuOpen.value = false;
    }
);
onMounted(() => {
    document.addEventListener("pointerdown", onOutsidePointer, true);
    document.addEventListener("keydown", onMenuKeydown, true);
});
onBeforeUnmount(() => {
    document.removeEventListener("pointerdown", onOutsidePointer, true);
    document.removeEventListener("keydown", onMenuKeydown, true);
});
defineExpose({ focusScores: () => scoresToggle.value?.focus({ preventScroll: true }), closeMenu });
</script>
<style scoped>
.expedition-topbar {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-inline-size: 0;
    block-size: var(--hud-header);
    gap: clamp(0.5rem, 2.4vw, 2rem);
    padding: env(safe-area-inset-top) var(--hud-right) 0 var(--hud-left);
    border-block-end: 1px solid var(--hud-border);
    background: var(--gb-surface);
    box-shadow: var(--hud-shadow);
    pointer-events: auto;
}
.expedition-brand {
    display: inline-flex;
    flex: none;
    padding-inline-end: clamp(0.75rem, 2vw, 2rem);
    border-inline-end: 1px solid var(--hud-border);
    font-size: clamp(1.125rem, 1.8vw, 1.5rem);
}
.expedition-actions {
    display: flex;
    justify-content: end;
    align-items: center;
    gap: clamp(0.18rem, 0.75vw, 0.55rem);
    margin-inline-start: auto;
}
.expedition-actions :deep(.end-match-control) {
    border-radius: 999px;
    background: transparent;
    border-color: var(--hud-border);
    color: #ffda95;
}
.expedition-actions :deep(.end-match-control:enabled:hover) {
    background: #ffca6224;
}
.expedition-actions .scores-toggle {
    min-inline-size: 0;
    gap: 0.45rem;
    padding-inline: 0.68rem;
    white-space: nowrap;
    font-size: 0.82rem;
    font-weight: 750;
}
.scores-toggle[aria-expanded="true"] {
    color: var(--round-accent);
    border-color: #bcfb6480;
    background: #bcfb6414;
}
.expedition-actions .leave-control {
    color: #ffbeb3;
}
.expedition-topbar.is-compact {
    block-size: auto;
    min-block-size: var(--hud-header);
    align-items: center;
    gap: 0.4rem;
    padding: max(0.45rem, env(safe-area-inset-top)) var(--hud-right) 0.2rem var(--hud-left);
    border-block-end: 0;
    background: none;
    box-shadow: none;
    pointer-events: none;
}
.compact-overflow {
    position: relative;
    flex: none;
    pointer-events: auto;
}
.compact-overflow .compact-menu-trigger {
    box-shadow: var(--hud-shadow);
}
.compact-menu-trigger[aria-expanded="true"] {
    border-color: var(--round-accent);
    color: var(--round-accent);
}
.compact-menu-popover {
    position: absolute;
    z-index: 30;
    inset-block-start: calc(100% + 0.42rem);
    inset-inline-end: 0;
    min-inline-size: 11.75rem;
    display: grid;
    gap: 0.16rem;
    padding: 0.34rem;
    max-block-size: calc(var(--gameplay-height) - var(--hud-header) - var(--hud-bottom) - 1rem);
    overflow: auto;
    border: 1px solid var(--hud-border);
    border-radius: 1.15rem;
    background: var(--gb-surface);
    box-shadow: var(--hud-shadow);
}
.compact-menu-item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    inline-size: 100%;
    min-block-size: 44px;
    padding: 0.45rem 0.7rem;
    border: 0;
    border-radius: 0.7rem;
    background: transparent;
    color: var(--gb-text);
    font-size: 0.84rem;
    font-weight: 700;
    text-align: start;
    white-space: nowrap;
}
.compact-menu-item:hover {
    background: #ffffff14;
}
.compact-menu-end {
    color: #ffdd9e;
}
.compact-menu-end:enabled:hover {
    background: #ffca6224;
}
.compact-menu-end:disabled {
    opacity: 0.5;
}
.compact-menu-leave {
    margin-block-start: 0.14rem;
    padding-block-start: 0.52rem;
    border-block-start: 1px solid var(--hud-border);
    border-start-start-radius: 0;
    border-start-end-radius: 0;
    color: #ffbeb3;
}
.compact-menu-leave:hover {
    background: #ff998924;
}
@media (prefers-reduced-motion: no-preference) {
    .compact-menu-popover {
        animation: menu-open 165ms ease-out;
        transform-origin: top right;
    }
}
@keyframes menu-open {
    from {
        opacity: 0;
        transform: translateY(-0.3rem) scale(0.96);
    }
}
</style>
