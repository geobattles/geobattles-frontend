<template>
    <div v-if="canCompare && answer" class="compare-launch" :class="{ compact }">
        <button type="button" class="compare-button" :class="{ compact }" aria-haspopup="dialog" aria-label="Compare guesses" @click="open = true">
            <UiIcon name="compare" />Compare
        </button>
        <UiDialog v-model:open="open" class="compare-dialog" title="Compare guesses" :eyebrow="`Round ${round}`">
            <GameplayRoundGuessComparison :answer="answer" :results="results" />
        </UiDialog>
    </div>
</template>

<script setup lang="ts">
const props = defineProps<{ round: number; active: boolean; compact?: boolean }>();
const { answer, results, canCompare } = useGuessComparison(() => props.round);
const open = ref(false);
// The host may start the next round while someone is still reading.
watch([() => props.active, () => props.round], () => (open.value = false));
</script>

<style scoped>
.compare-button {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 44px;
    min-height: 44px;
    padding: 0.2rem 0.85rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-surface);
    font-size: 0.84rem;
    font-weight: 740;
}
.compare-button:hover {
    border-color: var(--gb-line);
    background: var(--gb-raised);
}
.compare-button .ui-icon {
    color: var(--gb-accent);
}
.compare-button.compact {
    font-size: 0.78rem;
}
@media screen(phone) {
    .compare-launch.compact {
        position: absolute;
        z-index: 2;
        inset-block-end: 1.15rem;
        inset-inline-end: 0.32rem;
    }
    .compare-button.compact {
        background: var(--gb-menu-panel);
        box-shadow: 0 3px 10px #0108117a;
    }
}
@media (min-width: 720px) {
    .compare-dialog {
        width: min(42rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    }
}
/* A phone reads this as a sheet, with the close button always at hand. */
@media (max-width: 560px), (max-height: 540px) {
    .compare-dialog {
        --dialog-gap: 0.45rem;
    }
    .compare-dialog :deep(.ui-dialog-header) {
        position: sticky;
        top: 0;
        z-index: 2;
        align-items: center;
        margin: -1rem -1rem 0.85rem;
        padding: 0.7rem 0.75rem 0.6rem 1rem;
        border-bottom: 1px solid var(--gb-menu-border);
        background: var(--gb-surface);
    }
    .compare-dialog :deep(.ui-dialog-header h2) {
        font-size: 1.15rem;
    }
}
/* A short landscape phone keeps one slim line of chrome above the content. */
@media (orientation: landscape) and (max-height: 540px), (orientation: portrait) and (max-width: 560px) {
    .compare-dialog :deep(.ui-dialog-header .eyebrow) {
        display: none;
    }
    .compare-dialog {
        width: min(54rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    }
    .compare-dialog :deep(.ui-dialog-inner) {
        padding: 0 0.6rem 0.4rem;
    }
    .compare-dialog :deep(.ui-dialog-header) {
        margin: 0 -0.6rem 0.3rem;
        padding: 0 0.3rem 0 0.9rem;
    }
    .compare-dialog :deep(.ui-dialog-header h2) {
        font-size: 1rem;
    }
}
</style>
