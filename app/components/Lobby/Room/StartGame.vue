<template>
    <section class="ready-check" :class="replay ? 'rematch-ready' : 'waiting-ready'" :aria-label="replay ? 'Rematch readiness' : 'Ready check'">
        <div v-if="replay" class="ready-heading">
            <h2>Rematch</h2>
            <span class="badge ready-status" :class="{ 'badge-success': lobby.allPlayersReady }" aria-live="polite"
                ><span class="status-dot" aria-hidden="true" />{{ lobby.readyPlayerCount }} / {{ memberCount }} ready</span
            >
            <div v-if="$slots.tools" class="rematch-tools"><slot name="tools" /></div>
        </div>

        <div class="ready-actions" :class="{ 'has-start': showStart }">
            <LobbyRoomReadyButton ref="readyButton" :replay="replay" :short="showStart" :cue="showCue" :disabled="!canReady || request.isStartPending" @click="toggleReady" />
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
const props = withDefaults(defineProps<{ replay?: boolean; cueActive?: boolean }>(), {
    replay: false,
    cueActive: true,
});
const lobby = useLobbyStore();
const request = useRequestState();
const { memberCount, canReady, showCue, showStart, blockedReason, feedback, toggleReady, start } = useReadyCheck({
    replay: () => props.replay,
    cueActive: () => props.cueActive,
});
const readyButton = useTemplateRef("readyButton");
const startButton = useTemplateRef("startButton");
watch(showStart, (visible) => {
    if (visible || document.activeElement !== startButton.value) return;
    void nextTick(() => readyButton.value?.focus());
});
</script>

<style scoped>
.ready-actions {
    display: flex;
    align-items: stretch;
}
.ready-actions > button {
    flex: 1 1 auto;
    min-width: 0;
    border-radius: 999px;
    font-weight: 835;
    letter-spacing: -0.02em;
    white-space: nowrap;
    transition:
        background 220ms ease,
        border-color 220ms ease,
        color 200ms ease,
        box-shadow 220ms ease,
        transform 140ms ease;
}
.ready-actions.has-start > .undo-ready {
    flex: 0 0 auto;
}
.start-game-btn:enabled,
.start-game-btn:enabled:hover {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
}
.start-game-btn:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.start-game-btn:disabled {
    border-color: var(--gb-menu-border);
    background: var(--gb-raised);
    box-shadow: none;
    color: var(--gb-muted);
    opacity: 0.85;
}
.start-game-btn > .ui-icon {
    width: 1.05em;
}
.ready-check > .ready-feedback {
    margin-top: 0.45rem;
    font-size: 0.75rem;
    font-weight: 570;
    line-height: 1.4;
    text-align: center;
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

.waiting-ready .ready-actions {
    gap: 0.6rem;
}
.waiting-ready .ready-actions > button {
    min-height: 56px;
    font-size: clamp(0.94rem, 1.24vw, 1.125rem);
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
    .waiting-ready > .ready-feedback {
        margin-top: 0.3rem;
        font-size: 0.72rem;
    }
}
@media screen(phone-landscape) and (max-width: 600px) {
    .waiting-ready .start-game-btn > .ui-icon {
        display: none;
    }
}

.rematch-ready {
    container: rematch / inline-size;
}
.ready-heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
}
.ready-heading h2 {
    font-size: clamp(0.94rem, 1.65vw, 1.25rem);
    font-weight: 825;
    letter-spacing: -0.035em;
}
.rematch-tools {
    display: flex;
    margin-inline-start: auto;
}
.ready-status {
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--gb-muted);
    font-size: 0.77rem;
    font-variant-numeric: tabular-nums;
}
.ready-status.badge-success {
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
    line-height: 1.15;
}
.rematch-ready .ready-actions > .undo-ready {
    padding: 0.25rem 0.5rem 0.25rem 0.78rem;
    font-size: 0.87rem;
}
.rematch-ready > .ready-feedback {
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
    .ready-status {
        font-size: 0.71rem;
    }
}
@media (orientation: landscape) and (max-height: 435px) {
    .rematch-ready .ready-actions > button {
        padding-block: 0.2rem;
    }
    .rematch-ready > .ready-feedback {
        margin-top: 0.16rem;
        font-size: 0.7rem;
    }
}
/* Phones put the count beside the button and give the room to both once everyone is ready. */
@media screen(phone) {
    .rematch-ready {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        column-gap: 0.8rem;
    }
    .ready-heading h2,
    .rematch-ready:has(.has-start) .ready-heading {
        @apply sr-only;
    }
    .rematch-ready .ready-actions {
        margin: 0;
    }
    .rematch-ready .ready-actions > button {
        min-height: 52px;
        padding-inline: 0.35rem;
        gap: 0.3rem;
    }
    .rematch-ready > :is(.ready-feedback, .has-start) {
        grid-column: 1 / -1;
    }
}
@media screen(phone-portrait) {
    .ready-status {
        font-size: 0.8rem;
    }
    .rematch-ready .ready-actions > button {
        font-size: 1rem;
    }
}
@media screen(phone-portrait) and (max-width: 340px) {
    .rematch-ready .ready-actions > button {
        font-size: 0.88rem;
    }
}
@media screen(phone-landscape) {
    @container rematch (max-width: 18rem) {
        .rematch-ready .ready-actions > button {
            font-size: 0.8rem;
            white-space: normal;
        }
        .ready-status .status-dot {
            display: none;
        }
    }
}
</style>
