<template>
    <footer class="guess-map-actions" @click.stop @pointerdown.stop>
        <p v-if="!fullscreen || error" :id="hintId" class="guess-hint" :class="{ 'sr-only': !fullscreen || !error, 'inline-guess-error': fullscreen && error }" aria-live="polite">
            {{ fullscreen && error ? error : hint }}
        </p>
        <div class="map-action-row">
            <span v-if="fullscreen" class="map-guesses-pill" data-testid="guesses-left">
                <span v-if="dotCount > 0 && dotCount <= 5" class="map-guess-dots" aria-hidden="true">
                    <i v-for="dot in dotCount" :key="dot" :class="{ 'has-guess': dot <= lives }" />
                </span>
                <UiIcon name="pin" />
                <span class="sr-only">{{ lives }} {{ lives === 1 ? "guess left" : "guesses left" }}</span>
                <span aria-hidden="true"
                    ><strong>{{ lives }}</strong
                    ><span v-if="attempts > 0">/{{ attempts }}</span></span
                >
            </span>
            <button
                type="button"
                class="confirm-guess"
                :disabled="submitDisabled"
                :aria-busy="isGuessPending"
                :aria-label="isGuessPending ? 'Confirming guess' : 'Confirm Guess'"
                :aria-describedby="!fullscreen || error ? hintId : undefined"
                @click="emit('confirm')"
            >
                <span v-if="isGuessPending" class="spinner" aria-hidden="true" />
                <UiIcon v-else-if="!submitDisabled && fullscreen" name="check" />
                <span>{{ isGuessPending ? "Sending…" : submitDisabled ? hint : "Confirm guess" }}</span>
                <UiIcon v-if="!submitDisabled && !fullscreen" class="confirm-arrow" name="arrow" />
            </button>
        </div>
    </footer>
</template>
<script setup lang="ts">
const props = defineProps<{
    fullscreen: boolean;
    lives: number;
    attempts: number;
    error: string;
    hint: string;
    submitDisabled: boolean;
    isGuessPending: boolean;
}>();
const emit = defineEmits<{ confirm: [] }>();
const hintId = useId();
const dotCount = computed(() => Math.max(props.lives, props.attempts));
</script>
<style scoped>
.guess-map-actions {
    display: grid;
    gap: 0.36rem;
}
.map-action-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
}
.confirm-guess {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 0.52rem;
    min-inline-size: 0;
    min-block-size: 3.125rem;
    padding: 0.5rem 0.85rem;
    border: 1px solid var(--gb-scenic-action-border);
    border-radius: 999px;
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
    font: 820 clamp(0.95rem, 1.25vw, 1.05rem) / 1.15 var(--gb-font-display);
    letter-spacing: -0.025em;
}
.confirm-guess:disabled {
    border-color: var(--gb-menu-border);
    background: var(--gb-raised);
    box-shadow: none;
    color: var(--gb-muted);
    font-size: 0.875rem;
    font-weight: 700;
}
.confirm-guess:enabled:focus-visible {
    outline-color: var(--gb-on-accent);
}
.confirm-guess[aria-busy="true"] {
    border-color: var(--round-accent);
    color: var(--gb-text);
}
.confirm-guess:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}

.confirm-guess:enabled:active {
    transform: translateY(1px);
}
.confirm-guess .spinner,
.confirm-arrow {
    inline-size: 1rem;
    block-size: 1rem;
}

.is-compact-map .guess-map-actions {
    position: absolute;
    z-index: 6;
    inset: auto 0 0;
    display: grid;
    align-items: center;
    block-size: var(--hud-dock-height);
    padding: 0 var(--hud-right) var(--gb-safe-bottom) var(--hud-left);
    border-top: 1px solid var(--hud-border);
    background: var(--gb-surface);
    pointer-events: auto;
}
.is-compact-map .guess-hint.inline-guess-error {
    position: absolute;
    inset: auto var(--hud-right) calc(100% + 2rem) var(--hud-left);
    margin-inline: auto;
    width: fit-content;
    max-width: calc(100% - var(--hud-left) - var(--hud-right) - 3.75rem);
    inset-inline-end: calc(var(--hud-right) + 3.75rem);
    padding: 0.45rem 0.8rem;
    border: 1px solid #ff99897a;
    border-radius: 1rem;
    background: #3a2320f0;
    color: #ffdbcd;
    box-shadow: var(--hud-shadow);
    font-size: 0.8rem;
    font-weight: 700;
    pointer-events: none;
}
.is-compact-map .map-action-row {
    justify-content: center;
    gap: 0.65rem;
}
.map-guesses-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-block-size: 52px;
    padding: 0.25rem 0.78rem;
    border: 1px solid var(--hud-border);
    border-radius: 999px;
    background: var(--hud-glass);
    color: var(--gb-text);
    font-size: 0.78rem;
    font-weight: 760;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: auto;
}
.map-guesses-pill strong {
    color: var(--gb-text);
    font-weight: 850;
}
.map-guesses-pill .ui-icon {
    color: var(--round-accent);
}
.map-guess-dots + .ui-icon {
    display: none;
}
.map-guesses-pill span > span {
    color: var(--gb-muted);
    font-weight: 650;
}
.map-guess-dots {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
}
.map-guess-dots i {
    inline-size: 0.45rem;
    block-size: 0.45rem;
    border-radius: 50%;
    border: 1px solid var(--hud-border);
    background: var(--gb-raised);
}
.map-guess-dots .has-guess {
    border-color: var(--round-accent);
    background: var(--round-accent);
    box-shadow: 0 0 6px #cbfd7388;
}
.is-compact-map .confirm-guess {
    max-inline-size: 24rem;
    min-block-size: 52px;
    pointer-events: auto;
}

.is-tight-game .map-guesses-pill {
    min-block-size: 40px;
    padding-inline: 0.65rem;
}
.is-tight-game .is-compact-map .confirm-guess {
    min-block-size: 48px;
}
@media (max-width: 359px) {
    .map-guess-dots {
        display: none;
    }
    .map-guess-dots + .ui-icon {
        display: block;
    }
}

@media (orientation: landscape) {
    .is-landscape-map .guess-hint.inline-guess-error {
        inset-inline-end: calc(var(--hud-right) + 9rem);
        max-width: calc(100% - var(--hud-left) - var(--hud-right) - 9rem);
    }
}

@media (prefers-reduced-motion: no-preference) {
    .confirm-arrow {
        transition: transform 160ms ease-out;
    }
    .confirm-guess:enabled:hover .confirm-arrow {
        transform: translateX(0.2rem);
    }
    .confirm-guess {
        transition:
            box-shadow 150ms ease,
            transform 120ms ease;
    }
}

.map-guesses-pill .ui-icon,
.map-guess-dots .has-guess {
    animation: var(--last-pin-animation, none);
}
</style>
