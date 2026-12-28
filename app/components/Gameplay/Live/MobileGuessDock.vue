<template>
    <section class="mobile-guess-dock" aria-label="Guess controls" @click.stop @pointerdown.stop>
        <div class="dock-status-pill">
            <p class="guess-stock">
                <span :id="countId" class="sr-only" data-testid="guesses-left">{{ lives }} {{ lives === 1 ? "guess left" : "guesses left" }}</span>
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
                <UiIcon name="map" />
                <span>{{ lives > 0 ? "Map" : "View map" }}</span>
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

const confirmVisible = computed(() => props.hasDraft || props.pending);
watch(confirmVisible, (visible) => {
    if (!visible && document.activeElement === confirmButton.value) void nextTick(focusMap);
});
</script>

<style scoped>
.mobile-guess-dock {
    position: absolute;
    inset: auto var(--hud-right) var(--street-attribution-space) auto;
    isolation: isolate;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding-inline: 0.7rem 4px;
    max-inline-size: calc(100% - var(--hud-left) - var(--hud-right));
    pointer-events: auto;
}
/* Keep the 52px touch area even where the glass and buttons are inset. */
.mobile-guess-dock::before,
.dock-action::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 2px 0;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
}
.mobile-guess-dock::before {
    box-shadow:
        0 5px 16px #01081199,
        0 0 28px 10px #020b19a6;
    background: #041424ed;
    border-color: #d6ebff47;
}
.dock-status-pill {
    display: flex;
    align-items: center;
}
.dock-status-pill:not(:has(.return-start-btn)) {
    padding-inline-end: 0.35rem;
}
.guess-stock {
    color: var(--gb-text);
    font-size: 0.78rem;
    font-weight: 760;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.stock-readout {
    display: inline-flex;
    align-items: center;
}
.stock-readout .ui-icon {
    animation: var(--last-pin-animation, none);
    color: var(--gb-accent);
    width: 1.15em;
    height: 1.15em;
    margin-inline-end: 0.25rem;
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
    margin-inline-start: 0.5rem;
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
    gap: 0.25rem;
}
.dock-action {
    position: relative;
    isolation: isolate;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    min-inline-size: 52px;
    min-block-size: 52px;
    padding: 0.45rem 0.9rem;
    background: transparent;
    letter-spacing: -0.025em;
    border: 0;
    border-radius: 999px;
    font-size: 0.9375rem;
    font-weight: 850;
    line-height: 1.1;
    white-space: nowrap;
}
.dock-action::before {
    inset-block: 5px;
}
.dock-action .ui-icon,
.dock-action .spinner {
    inline-size: 1.12em;
    block-size: 1.12em;
    flex: none;
}
.dock-action.is-secondary {
    color: var(--gb-text);
}
.dock-action.is-secondary:enabled:hover::before {
    background: var(--gb-raised);
}
.dock-action.is-primary:enabled {
    color: var(--gb-scenic-action-ink);
}
.dock-action.is-primary:enabled::before {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
}
.dock-action.is-primary:enabled:hover::before {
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
    outline-color: var(--gb-text);
    outline-offset: -2px;
}
.is-tight-game .mobile-guess-dock {
    gap: 0.15rem;
    padding-inline-start: 0.6rem;
}
.is-tight-game .dock-action {
    min-inline-size: 48px;
    min-block-size: 48px;
    padding-inline: 0.75rem;
    font-size: 0.875rem;
}
.is-tight-game .dock-action::before {
    inset-block: 4px;
}
:root[data-reduced-effects] .mobile-guess-dock::before {
    background: #041424;
    box-shadow: 0 1px 3px #010811a8;
}
@media (max-width: 500px) {
    .dock-cta-group:has(.dock-confirm) .dock-action {
        padding-inline: 0.5rem;
        font-size: 0.875rem;
    }
}
@media (max-width: 359px) {
    .dock-cta-group:has(.dock-confirm) .map-trigger {
        flex: 0 0 52px;
    }
    .dock-cta-group:has(.dock-confirm) .map-trigger span {
        display: none;
    }
    /* Leave the lower-left Street View controls accessible with a draft pin. */
    .mobile-guess-dock:has(.dock-confirm) .stock-readout span {
        display: none;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .dock-confirm {
        animation: dock-confirm-in 190ms ease-out;
    }
    .dock-action,
    .dock-action::before,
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
