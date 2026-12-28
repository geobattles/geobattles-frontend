<template>
    <section v-if="enabled.some(Boolean)" class="powerup-choices" aria-label="Next round powerups" data-testid="powerup-choices">
        <GameplayRoundPowerupSummary
            ref="entry"
            :id="id"
            :opened="opened"
            :can-choose="windowOpen && ownDecision === false"
            :compact="compact"
            :entry-state="entryState"
            :applied-summary="appliedSummary"
            :next-round="nextRound"
            :window-open="windowOpen"
            :choice-seconds="choiceSeconds"
            @open="openSheet"
        />
        <p class="sr-only" role="status">{{ !opened ? notice || appliedSummary : "" }}</p>
        <Teleport :to="noticeTarget || 'body'" :disabled="!compact && (!opened || !dialogNotice)">
            <GameplayLiveDuelNotice class="queued-duel" :challengers="challengers" :round="nextRound" :floating="compact" :layer="noticeTarget" queued />
        </Teleport>

        <dialog
            :id="id"
            ref="dialog"
            class="powerup-sheet"
            :class="{ 'rival-sheet': choosingRival, 'short-viewport': shortViewport, 'rival-searching': compactSearch }"
            :style="[viewportStyle, { '--rival-count': rivals.length }]"
            :aria-labelledby="`${id}-title`"
            @cancel.prevent="closeSheet"
            @close="onClosed"
            @pointerdown="rememberBackdrop"
            @click="dismissBackdrop"
        >
            <div class="sheet-shell">
                <div class="sheet-grip" aria-hidden="true" @pointerdown="startSwipe" @pointerup="endSwipe" @pointercancel="swipe = null"></div>
                <header class="sheet-header">
                    <button v-if="choosingRival" type="button" class="sheet-icon sheet-back" aria-label="Back to powerups" @click="showPowerups"><UiIcon name="arrow" /></button>
                    <span v-else class="sheet-symbol"><UiIcon name="bolt" /></span>
                    <div class="sheet-heading">
                        <h2 :id="`${id}-title`" ref="heading" tabindex="-1">{{ choosingRival ? "Challenge a rival" : "Powerups" }}</h2>
                        <p v-if="choosingRival">Pick a player for round {{ nextRound }}.</p>
                        <p v-else>Choose an advantage for round {{ nextRound }}.</p>
                    </div>
                    <GameplayRoundPowerupTimer v-if="windowOpen" :seconds="choiceSeconds" />
                    <button type="button" class="sheet-icon" autofocus aria-label="Close powerups" @click="closeSheet"><UiIcon name="close" /></button>
                </header>
                <div ref="dialogNotice" class="dialog-duel-slot" />

                <GameplayRoundRivalPicker
                    v-if="choosingRival"
                    :id="id"
                    v-model:search="search"
                    v-model:target="target"
                    :filtered-rivals="filteredRivals"
                    :can-duel="canDuel"
                    :compact-search="compactSearch"
                    :window-open="windowOpen"
                    :choice-seconds="choiceSeconds"
                    @confirm="confirmRival"
                    @finish-editing="finishEditing"
                />
                <GameplayRoundPowerupCards v-else :items="cards" :applied-summary="appliedSummary" @choose="choose" />
                <GameplayRoundPowerupActions
                    :id="id"
                    :choosing-rival="choosingRival"
                    :notice="notice || (choosingRival ? rivalNote : '')"
                    :pending="pending"
                    :online="online"
                    :can-confirm="canConfirm"
                    :selected-name="selectedRivalName"
                    @retry="emit('retry')"
                />
            </div>
        </dialog>
    </section>
</template>

<script setup lang="ts">
import type { PowerupChoiceProps } from "~/composables/usePowerupChoices";
import type { PowerupType } from "~/types/powerups";
const props = defineProps<PowerupChoiceProps>();
const emit = defineEmits<{ use: [type: PowerupType, target?: string]; retry: [] }>();
const {
    enabled,
    ownDecision,
    nextRound,
    windowOpen,
    choiceSeconds,
    challengers,
    appliedSummary,
    entryState,
    notice,
    rivals,
    choosingRival,
    search,
    target,
    rivalNote,
    filteredRivals,
    showPowerups,
    choose,
    confirmRival,
    cards,
    canDuel,
    canConfirm,
    selectedRivalName,
    resetChoice,
} = usePowerupChoices(props, (type, target) => (target === undefined ? emit("use", type) : emit("use", type, target)));
const id = useId();
const entry = useTemplateRef("entry");
const dialog = useTemplateRef("dialog");
const dialogNotice = useTemplateRef("dialogNotice");
const heading = useTemplateRef("heading");
const opened = ref(false);
const fullscreenTarget = shallowRef<Element | null>(null);
const noticeTarget = computed(() => (opened.value && dialogNotice.value ? dialogNotice.value : fullscreenTarget.value));
const syncFullscreenTarget = () => (fullscreenTarget.value = document.fullscreenElement);
onMounted(() => {
    syncFullscreenTarget();
    document.addEventListener("fullscreenchange", syncFullscreenTarget);
});
onBeforeUnmount(() => document.removeEventListener("fullscreenchange", syncFullscreenTarget));
watch(
    choosingRival,
    () => {
        if (dialog.value?.open) heading.value?.focus({ preventScroll: true });
    },
    { flush: "post" }
);
const { viewportStyle, shortViewport, compactSearch, finishEditing } = usePowerupViewport(dialog, opened, choosingRival);
watch(opened, (open, _, onCleanup) => {
    if (!open) return;
    document.addEventListener("fullscreenchange", closeSheet);
    onCleanup(() => document.removeEventListener("fullscreenchange", closeSheet));
});
const openSheet = () => {
    if (!dialog.value || dialog.value.open || props.snapshot.phase !== "MID-ROUND") return;
    dialog.value.showModal();
    opened.value = true;
};
const closeSheet = () => {
    dialog.value?.close();
    opened.value = false;
};
const onClosed = () => {
    if (dialog.value?.open) return;
    opened.value = false;
    resetChoice();
    entry.value?.restoreFocus();
};
let fromBackdrop = false;
const rememberBackdrop = (event: PointerEvent) => {
    fromBackdrop = event.target === dialog.value;
};
const dismissBackdrop = (event: MouseEvent) => {
    const sheet = dialog.value;
    if (!fromBackdrop || !sheet || event.target !== sheet) return;
    const bounds = sheet.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeSheet();
};
let swipe: { id: number; y: number } | null = null;
const startSwipe = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !(event.currentTarget instanceof HTMLElement)) return;
    swipe = { id: event.pointerId, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
};
const endSwipe = (event: PointerEvent) => {
    if (swipe?.id === event.pointerId && event.clientY - swipe.y > 56) closeSheet();
    swipe = null;
};
onBeforeUnmount(closeSheet);
</script>

<style scoped>
.powerup-choices {
    min-width: 0;
    container: powers / inline-size;
}
.sheet-symbol .ui-icon {
    fill: currentColor;
}
.powerup-sheet {
    --sheet-gap: 0.65rem;
    --sheet-vh: var(--visible-height, var(--gb-viewport-height));
    --sheet-edge: max(var(--sheet-gap), var(--gb-safe-left), var(--gb-safe-right));
    position: fixed;
    inset: calc(var(--visible-top, 0px) + var(--sheet-vh) / 2) auto auto 50%;
    width: min(36rem, calc(100% - 2 * var(--sheet-edge)));
    max-width: none;
    max-height: calc(var(--sheet-vh) - max(var(--sheet-gap), var(--gb-safe-top)) - max(var(--sheet-gap), var(--gb-safe-bottom)));
    margin: 0;
    padding: 0;
    overflow: hidden;
    transform: translate(-50%, -50%);
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.35rem;
    background: var(--gb-surface);
    box-shadow: 0 24px 80px #0108119c;
    color: var(--gb-text);
}
.powerup-sheet::backdrop {
    background: #03101cc7;
    backdrop-filter: blur(6px);
}
.rival-sheet {
    /* Keep the search and confirm controls steady while filtering the original list. */
    --rival-height: min(34rem, 14rem + var(--rival-count) * 3.1rem);
    height: min(var(--rival-height), calc(var(--sheet-vh, 100dvh) - var(--sheet-gap) * 2));
}
.sheet-shell {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    max-height: inherit;
    padding: 0.68rem;
}
.rival-sheet .sheet-shell {
    height: 100%;
}
.sheet-grip {
    display: none;
}
.sheet-header {
    display: flex;
    align-items: center;
    flex: none;
    min-width: 0;
    gap: clamp(0.36rem, 1.8vw, 0.75rem);
    padding-inline-start: 0.25rem;
}
.sheet-icon {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 50%;
    background: var(--gb-menu-panel);
}
.sheet-icon:hover {
    border-color: var(--gb-accent);
}
.sheet-back .ui-icon {
    transform: rotate(180deg);
}
.sheet-symbol {
    flex: none;
    color: #ffe098;
    font-size: 1.55rem;
}
.sheet-heading {
    flex: 1;
    min-width: 0;
}
.sheet-heading h2 {
    font: 830 clamp(1.06rem, 3.4vw, 1.55rem) / 1.15 var(--gb-font-display);
    letter-spacing: -0.04em;
}
.sheet-heading p {
    margin-block-start: 0.15rem;
    color: var(--gb-muted);
    font-size: clamp(0.69rem, 1.95vw, 0.85rem);
    line-height: 1.25;
}
.powerup-choices > .queued-duel:not(:empty) {
    margin-block-start: 0.32rem;
}
.dialog-duel-slot {
    display: contents;
}
@media (orientation: portrait) and (max-width: 360px) {
    .sheet-heading p {
        @apply sr-only;
    }
    .sheet-heading h2 {
        font-size: 0.94rem;
    }
}
@media (orientation: portrait) and (max-width: 850px) {
    .powerup-sheet {
        inset: auto 0 var(--visible-bottom, 0px);
        width: 100%;
        transform: none;
        border-radius: 1.35rem 1.35rem 0 0;
    }
    .rival-sheet {
        height: min(var(--rival-height), calc(var(--sheet-vh, 100dvh) * 0.89));
    }
    .sheet-shell {
        gap: 0.44rem;
        padding: 0 max(0.62rem, var(--gb-safe-right)) max(0.62rem, var(--gb-safe-bottom)) max(0.62rem, var(--gb-safe-left));
    }
    .sheet-grip {
        display: grid;
        place-items: center;
        flex: none;
        height: 1rem;
        touch-action: none;
    }
    .sheet-grip::before {
        width: 2.35rem;
        height: 0.21rem;
        border-radius: 1rem;
        background: var(--gb-line);
        content: "";
    }
}
@media (min-width: 851px) and (min-height: 540px) {
    .sheet-shell {
        padding: 1.15rem;
        gap: 1rem;
    }
}
@media (max-height: 420px) and (orientation: landscape) {
    .sheet-heading p {
        display: none;
    }
    .sheet-shell {
        gap: 0.38rem;
        padding: 0.48rem;
    }
}
.short-viewport .sheet-heading p,
.short-viewport .sheet-grip {
    display: none;
}
.short-viewport .sheet-shell {
    gap: 0.28rem;
    padding-block: 0.32rem;
}
.short-viewport.rival-sheet {
    height: calc(var(--sheet-vh, 100dvh) - var(--sheet-gap));
}
@media screen(phone-landscape) {
    .sheet-heading h2 {
        font-size: 1.15rem;
    }
    .rival-sheet:not(.rival-searching) {
        width: min(46rem, calc(100% - 2 * var(--sheet-edge)));
        height: min(20rem, max(13.5rem, 5.2rem + var(--rival-count) * var(--rival-share, 3.05rem)), calc(var(--sheet-vh, 100dvh) - var(--sheet-gap)));
    }
    .rival-sheet:not(.rival-searching) .sheet-shell {
        display: grid;
        grid-template: auto auto minmax(0, 1fr) / minmax(11rem, 0.45fr) minmax(0, 1fr);
        gap: 0.35rem 0.5rem;
    }
    .rival-sheet:not(.rival-searching) .sheet-header {
        grid-column: 1 / -1;
    }
}
@media screen(phone-landscape) and (min-width: 700px) {
    /* Two rivals fit side by side. */
    .rival-sheet:not(.rival-searching) {
        --rival-share: 1.65rem;
    }
}
.rival-searching :is(.sheet-header, .sheet-footer) {
    display: none;
}
@media (prefers-reduced-motion: no-preference) {
    .powerup-sheet[open] {
        animation: sheet-in 240ms ease-out;
    }
    .powerup-sheet[open]::backdrop {
        animation: sheet-dim 200ms ease-out;
    }
    .powerup-sheet[open] :is(.powerup-body, .rival-body) {
        animation: sheet-step 160ms ease-out;
    }
    @keyframes sheet-in {
        from {
            opacity: 0;
            translate: 0 1.25rem;
        }
    }
    @keyframes sheet-dim {
        from {
            opacity: 0;
        }
    }
    @keyframes sheet-step {
        from {
            opacity: 0.55;
            translate: 0 0.24rem;
        }
    }
}
</style>
