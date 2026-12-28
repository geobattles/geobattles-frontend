<template>
    <button
        ref="button"
        class="powerup-entry"
        type="button"
        aria-haspopup="dialog"
        :aria-controls="id"
        :aria-expanded="opened"
        :class="{ 'can-choose': canChoose, 'compact-entry': compact, 'entry-has-status': entryState !== 'Choose' }"
        @click="emit('open')"
    >
        <span class="entry-icon"><UiIcon name="bolt" /></span>
        <span class="entry-copy">
            <strong>Powerups</strong>
            <small v-if="!compact || appliedSummary">{{ appliedSummary || `For round ${nextRound}` }}</small>
        </span>
        <span class="entry-details">
            <span class="entry-state">{{ entryState }}</span>
            <GameplayRoundPowerupTimer v-if="windowOpen" class="entry-time" :class="{ 'waiting-time': entryState === 'Locked' }" :seconds="choiceSeconds" />
        </span>
        <UiIcon name="arrow" />
    </button>
</template>
<script setup lang="ts">
defineProps<{
    id: string;
    opened: boolean;
    canChoose: boolean;
    compact?: boolean;
    entryState: string;
    appliedSummary: string;
    nextRound: number;
    windowOpen: boolean;
    choiceSeconds: number;
}>();
const emit = defineEmits<{ open: [] }>();
const button = useTemplateRef("button");
defineExpose({
    restoreFocus() {
        if (button.value?.getClientRects().length) button.value.focus({ preventScroll: true });
    },
});
</script>
<style scoped>
.powerup-entry {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: clamp(0.35rem, 1.4vw, 0.8rem);
    width: 100%;
    min-height: 48px;
    padding: 0.32rem clamp(0.45rem, 1.2vw, 0.9rem);
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.78rem;
    background: var(--gb-surface);
    color: var(--gb-text);
    text-align: start;
}
.powerup-entry.can-choose {
    border-color: #ffca6280;
}
.powerup-entry:hover,
.powerup-entry[aria-expanded="true"] {
    border-color: #ffe2a0;
    background: var(--gb-raised);
}
.entry-icon {
    display: grid;
    place-items: center;
    width: clamp(1.75rem, 5vw, 2.55rem);
    aspect-ratio: 1;
    border: 1px solid #ffd58364;
    border-radius: 50%;
    background: #ffca621c;
    color: var(--gb-gold);
}
.entry-icon .ui-icon {
    fill: currentColor;
}
.entry-copy {
    display: grid;
    min-width: 0;
    line-height: 1.18;
}
.entry-copy strong {
    font: 810 clamp(0.95rem, 2vw, 1.22rem) / 1.2 var(--gb-font-display);
}
.entry-copy small {
    overflow: hidden;
    color: var(--gb-muted);
    font-size: clamp(0.65rem, 1.75vw, 0.82rem);
    text-overflow: ellipsis;
    white-space: nowrap;
}
.entry-state {
    padding: 0.18rem 0.42rem;
    border-radius: 999px;
    background: var(--gb-raised);
    color: var(--gb-text);
    font-size: clamp(0.62rem, 1.8vw, 0.77rem);
    font-weight: 750;
    white-space: nowrap;
}
.powerup-entry:not(.entry-has-status) .entry-state {
    @apply sr-only;
}
.entry-details {
    display: flex;
    align-items: center;
    gap: 0.35rem;
}
.entry-details .entry-time {
    white-space: nowrap;
}
.compact-entry {
    gap: 0.4rem;
    min-height: 44px;
    padding: 0.25rem 0.43rem;
    border-radius: 999px;
    height: 100%;
}
.compact-entry .entry-icon {
    width: clamp(1.45rem, 4vw, 1.82rem);
}
.compact-entry .entry-copy strong {
    font-size: clamp(0.84rem, 2.4vw, 1.02rem);
}
.compact-entry .entry-state {
    font-size: 0.7rem;
}
.compact-entry > .ui-icon {
    font-size: 0.83rem;
}
@container powers (max-width: 325px) {
    .compact-entry {
        grid-template-columns: auto auto auto;
        justify-content: center;
        gap: 0.4rem;
    }
    .compact-entry .entry-icon {
        width: 1.1rem;
        border: 0;
        background: transparent;
    }
    .compact-entry .entry-copy small {
        @apply sr-only;
    }
    .compact-entry .entry-state {
        padding: 0;
        background: transparent;
        line-height: 1.12;
    }
    .compact-entry .entry-time {
        padding: 0.2rem 0.35rem;
        line-height: 1.2;
    }
    .compact-entry .entry-time:not(.waiting-time) {
        --powerup-clock-display: none;
    }
    .compact-entry > .ui-icon {
        display: none;
    }
}
@container powers (max-width: 230px) {
    .compact-entry.entry-has-status {
        grid-template-columns: auto auto;
        row-gap: 0;
        align-content: center;
    }
    .entry-has-status .entry-icon {
        grid-row: span 2;
    }
    .entry-has-status .entry-details {
        grid-column: 2;
    }
}
@container powers (max-width: 145px) {
    .compact-entry .entry-icon {
        display: none;
    }
    .compact-entry.entry-has-status {
        grid-template-columns: auto;
    }
    .entry-has-status .entry-details {
        grid-column: 1;
        justify-content: center;
    }
}
@container powers (max-width: 165px) {
    .compact-entry {
        gap: 0 0.25rem;
        padding-inline: 0.35rem;
    }
    .compact-entry .entry-copy strong {
        font-size: 0.78rem;
    }
    .compact-entry .entry-time {
        padding: 0;
        background: transparent;
    }
}
@media screen(phone) {
    .compact-entry .waiting-time {
        background: none;
        color: var(--gb-muted);
        padding: 0;
    }
    .compact-entry:has(.waiting-time) .entry-icon {
        display: none;
    }
    .compact-entry:has(.waiting-time) {
        grid-template-columns: auto;
        justify-items: center;
        align-content: center;
        row-gap: 0;
    }
    .compact-entry:has(.waiting-time) .entry-details {
        grid-column: 1;
    }
    .compact-entry:has(.waiting-time) > .ui-icon {
        display: none;
    }
    .compact-entry:has(.waiting-time) .entry-copy small {
        @apply sr-only;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .powerup-entry {
        transition:
            border-color 140ms ease,
            background-color 140ms ease;
    }
    .can-choose .entry-icon {
        animation: powerup-ready 590ms ease-out;
    }
    @keyframes powerup-ready {
        40% {
            box-shadow: 0 0 13px #ffd472c2;
            scale: 1.09;
        }
    }
}
</style>
