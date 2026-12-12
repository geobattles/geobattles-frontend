<template>
    <section class="mobile-guess-dock" :class="{ 'is-landscape': landscape }" aria-label="Guess controls" @click.stop @pointerdown.stop>
        <div class="dock-status-pill">
            <p class="guess-stock">
                <span :id="countId" class="sr-only" data-testid="guesses-left">{{ lives }} {{ lives === 1 ? "guess left" : "guesses left" }}</span>
                <span v-if="dotCount > 0 && dotCount <= 5" class="guess-dots" aria-hidden="true">
                    <i v-for="dot in dotCount" :key="dot" :class="{ 'has-guess': dot <= lives }" />
                </span>
                <span class="stock-readout" aria-hidden="true">
                    <UiIcon name="pin" />
                    <strong>{{ lives }}</strong
                    ><span v-if="attempts > 0">/{{ attempts }}</span>
                </span>
            </p>
            <template v-if="canReturnToStart">
                <span class="pill-divider" aria-hidden="true" />
                <button type="button" class="return-start-btn" aria-label="Return to start" title="Return to start" :disabled="!playing" @click="emit('returnToStart')">
                    <UiIcon name="refresh" />
                </button>
            </template>
        </div>

        <div class="dock-cta-group">
            <button
                ref="mapLauncher"
                type="button"
                class="dock-action map-trigger"
                :class="{ 'is-primary': !hasDraft && !pending && lives > 0, 'is-secondary': hasDraft || pending || lives <= 0 }"
                aria-label="Open map"
                aria-haspopup="dialog"
                aria-expanded="false"
                aria-controls="gameplay-map-slot"
                :aria-describedby="countId"
                :disabled="placeDisabled && lives > 0 && !hasDraft"
                @click="emit('open')"
            >
                <UiIcon :name="hasDraft ? 'pin' : 'map'" />
                <span>{{ hasDraft ? "Adjust pin" : lives > 0 ? "Open map" : "View map" }}</span>
            </button>
            <button
                v-if="confirmVisible"
                ref="confirmButton"
                class="dock-action dock-confirm is-primary"
                type="button"
                :aria-label="pending ? 'Confirming guess' : 'Confirm Guess'"
                :aria-busy="pending"
                :disabled="submitDisabled"
                @click="emit('confirm')"
            >
                <span v-if="pending" class="spinner" aria-hidden="true" /><UiIcon v-else name="check" />
                <span>{{ pending ? "Sending…" : "Confirm" }}</span>
            </button>
        </div>
    </section>
</template>

<script setup lang="ts">
const props = defineProps<{
    landscape: boolean;
    playing: boolean;
    lives: number;
    attempts: number;
    hasDraft: boolean;
    pending: boolean;
    placeDisabled: boolean;
    submitDisabled: boolean;
    canReturnToStart?: boolean;
}>();
const emit = defineEmits<{ open: []; confirm: []; returnToStart: [] }>();
const countId = useId();
const mapLauncher = useTemplateRef("mapLauncher");
const confirmButton = useTemplateRef("confirmButton");
const focusMap = () => mapLauncher.value?.focus({ preventScroll: true });
defineExpose({ focusMap });

const dotCount = computed(() => Math.max(props.lives, props.attempts));
const confirmVisible = computed(() => props.hasDraft || props.pending);
watch(confirmVisible, (visible) => {
    if (!visible && document.activeElement === confirmButton.value) void nextTick(focusMap);
});
</script>

<style scoped>
.mobile-guess-dock {
    position: absolute;
    inset: auto 0 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: clamp(0.35rem, 2vw, 0.8rem);
    block-size: var(--hud-dock-height);
    padding: 0 var(--hud-right) env(safe-area-inset-bottom) var(--hud-left);
    border-top: 1px solid var(--hud-border);
    background: var(--gb-surface);
    pointer-events: auto;
}
.dock-status-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    min-block-size: 52px;
    padding-inline: 0.75rem 0.25rem;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
}
.dock-status-pill:not(:has(.return-start-btn)) {
    padding-inline-end: 0.75rem;
}
.guess-stock {
    display: inline-flex;
    align-items: center;
    gap: 0.42rem;
    color: var(--gb-text);
    font-size: 0.78rem;
    font-weight: 760;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.guess-dots {
    display: inline-flex;
    align-items: center;
    gap: 0.24rem;
}
.guess-dots i {
    inline-size: 0.48rem;
    block-size: 0.48rem;
    border-radius: 50%;
    border: 1px solid var(--hud-border);
    background: var(--gb-raised);
}
.guess-dots .has-guess {
    border-color: var(--gb-accent);
    background: var(--gb-accent);
    box-shadow: 0 0 7px #cbfd7396;
}
.stock-readout {
    display: inline-flex;
    align-items: center;
}
.stock-readout .ui-icon {
    color: var(--gb-accent);
    width: 1.15em;
    height: 1.15em;
    margin-inline-end: 0.25rem;
}
.guess-dots + .stock-readout .ui-icon {
    display: none;
}
.stock-readout strong {
    color: var(--gb-text);
    font-weight: 850;
}
.stock-readout span {
    color: var(--gb-muted);
    font-weight: 650;
}
.pill-divider {
    inline-size: 1px;
    block-size: 1.25rem;
    background: var(--hud-border);
}
.return-start-btn {
    display: inline-grid;
    place-items: center;
    inline-size: 44px;
    block-size: 44px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--gb-accent);
}
.return-start-btn:enabled:hover {
    background: #ffffff18;
}
.return-start-btn:disabled {
    opacity: 0.45;
}
.dock-cta-group {
    display: flex;
    align-items: center;
    flex: 1 1 0;
    min-inline-size: 0;
    max-inline-size: 24rem;
    gap: 0.42rem;
}
.dock-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.48rem;
    min-inline-size: 52px;
    min-block-size: 52px;
    flex: 1;
    padding: 0.45rem 0.85rem;
    letter-spacing: -0.025em;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    font-size: 1rem;
    font-weight: 850;
    line-height: 1.1;
    white-space: nowrap;
}
.dock-action .ui-icon,
.dock-action .spinner {
    inline-size: 1.12em;
    block-size: 1.12em;
    flex: none;
}
.dock-action.is-secondary,
.dock-action:disabled {
    background: var(--hud-glass);
    color: var(--gb-text);
}
.dock-action.is-secondary:enabled:hover {
    background: var(--gb-raised);
}
.dock-action.is-primary:enabled {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
}
.dock-action.is-primary:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.dock-action:disabled {
    opacity: 0.56;
    color: var(--gb-muted);
}
.dock-action:enabled:active {
    transform: scale(0.975);
}
.mobile-guess-dock .dock-action.is-primary:focus-visible {
    outline-color: var(--gb-on-accent);
}
.mobile-guess-dock.is-landscape {
    inset: auto var(--hud-right) calc(2rem + env(safe-area-inset-bottom)) auto;
    block-size: auto;
    padding: 0.32rem;
    gap: 0.45rem;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
    box-shadow: var(--hud-shadow);
}
.mobile-guess-dock.is-landscape .dock-status-pill {
    padding-inline: 0.6rem 0;
    border: 0;
    background: none;
}
.mobile-guess-dock.is-landscape .dock-cta-group {
    flex: none;
}
.mobile-guess-dock.is-landscape .dock-action {
    flex: auto;
    padding-inline: 1.1rem;
    font-size: 0.95rem;
}
@media (max-width: 459px), (orientation: landscape) and (max-width: 620px) {
    .dock-cta-group:has(.dock-confirm) .map-trigger {
        flex: 0 0 52px;
    }
    .dock-cta-group:has(.dock-confirm) .map-trigger span {
        display: none;
    }
    .dock-action {
        padding-inline: 0.45rem;
        font-size: 0.9rem;
    }
    .mobile-guess-dock:has(.dock-confirm) .guess-dots {
        display: none;
    }
    .mobile-guess-dock:has(.dock-confirm) .stock-readout .ui-icon {
        display: block;
    }
}
@media (max-width: 359px) {
    .guess-dots {
        display: none;
    }
    .guess-dots + .stock-readout .ui-icon {
        display: block;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .dock-confirm {
        animation: dock-confirm-in 190ms ease-out;
    }
    .dock-action,
    .return-start-btn {
        transition:
            background-color 140ms ease,
            border-color 140ms ease,
            box-shadow 140ms ease,
            transform 120ms ease;
    }
}
@keyframes dock-confirm-in {
    from {
        opacity: 0;
        transform: translateX(0.42rem);
    }
}
</style>
