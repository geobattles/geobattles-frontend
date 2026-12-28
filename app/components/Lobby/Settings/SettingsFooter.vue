<template>
    <footer class="settings-footer">
        <button v-if="invalid" class="btn btn-quiet" type="button" aria-label="Discard unsaved settings" @click="emit('discard')">Discard</button>
        <button v-else-if="needsRegion" :disabled="disabled" type="button" class="draft-link region-prompt" @click="emit('chooseRegion')">
            Choose a country <UiIcon name="arrow" />
        </button>
        <span v-else class="draft-status" role="status">
            <span v-if="saved" :key="saved" class="settings-saved"><UiIcon name="check" /> {{ savedMessage }}</span>
            <span v-else>{{ status }}</span>
        </span>
        <button v-if="canRetry" class="draft-link settings-retry" type="button" :disabled="disabled" @click="emit('retry')">Retry save</button>
        <button v-if="canDiscard" class="btn btn-quiet" type="button" aria-label="Discard unsaved settings" @click="emit('discard')">Discard</button>
        <button v-else class="btn settings-done" type="button" @click="emit('done')">Done</button>
    </footer>
</template>

<script setup lang="ts">
defineProps<{
    status: string;
    /** Counts confirmed saves, so each one replays the notice. Zero hides it. */
    saved: number;
    savedMessage: string;
    invalid: boolean;
    needsRegion: boolean;
    canRetry: boolean;
    canDiscard: boolean;
    disabled: boolean;
}>();
const emit = defineEmits<{ done: []; discard: []; retry: []; chooseRegion: [] }>();
</script>

<style scoped>
.settings-footer {
    display: flex;
    align-items: center;
    flex: none;
    gap: 0.45rem;
    justify-content: space-between;
    min-width: 0;
    min-height: 3.1rem;
    padding: 0.75rem 1rem;
    border-top: 1px solid var(--gb-menu-border);
    background: var(--gb-surface);
}
.settings-done {
    min-width: 6.5rem;
    padding: 0.25rem 1.05rem;
    flex: none;
    margin-inline-start: auto;
    border-color: var(--gb-scenic-action-border);
    border-radius: 999px;
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    box-shadow: var(--gb-scenic-action-shadow);
    font-size: 0.9rem;
    font-weight: 800;
}
.settings-done:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.draft-status {
    display: flex;
    gap: 0.4rem;
    align-items: center;
    color: var(--gb-muted);
    font-size: 0.8rem;
    line-height: 1.2;
}
.settings-saved {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--gb-accent);
}
.draft-link {
    display: inline-flex;
    min-width: 44px;
    min-height: 44px;
    gap: 0.25rem;
    align-items: center;
    background: none;
    color: var(--gb-accent);
    padding: 0;
    text-align: start;
    line-height: 1.15;
}
.draft-link:disabled {
    color: var(--gb-muted);
    opacity: 0.6;
}
.settings-retry {
    margin-left: auto;
}
@media (prefers-reduced-motion: no-preference) {
    .settings-saved {
        animation: settings-confirmed 230ms ease-out;
    }
    @keyframes settings-confirmed {
        from {
            opacity: 0.35;
            translate: 0 3px;
        }
    }
}
@media screen(settings-column) {
    .settings-footer {
        min-height: 44px;
        padding: 0.35rem 0.625rem;
    }
}
/* Short landscape: the footer closes the dialog's rail. */
@media screen(phone-landscape) and (min-width: 560px) {
    .settings-footer {
        position: absolute;
        inset: auto auto 0 0;
        width: var(--settings-rail);
        height: var(--settings-rail-foot);
        min-height: 44px;
        flex-wrap: wrap;
        align-content: flex-end;
        gap: 0.2rem 0.375rem;
        padding: 0 0.5rem 0.375rem;
        border-top: 0;
        border-right: 1px solid var(--gb-menu-border);
        background: var(--gb-menu-panel);
    }
    .settings-footer > * {
        flex: 1 1 0;
        min-width: 0;
        margin-inline: 0;
        padding-inline: 0.35rem;
    }
    .settings-footer > .settings-done {
        padding-block: 0.2rem;
    }
    .settings-footer > .draft-status {
        flex-basis: 100%;
        font-size: 0.72rem;
        line-height: 1.15;
    }
    .settings-saved {
        gap: 0.25rem;
    }
    .settings-footer > .draft-link {
        font-size: 0.74rem;
    }
    /* The country prompt takes the status line, above Done. */
    .settings-footer > .region-prompt {
        flex-basis: 100%;
        justify-content: center;
        min-height: 1.75rem;
        white-space: nowrap;
    }
    .settings-footer > .settings-retry {
        flex: none;
        justify-content: center;
        padding-inline: 0;
        white-space: nowrap;
    }
}
</style>
