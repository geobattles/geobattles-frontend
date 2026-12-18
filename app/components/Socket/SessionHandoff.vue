<template>
    <section
        class="handoff"
        :class="[`handoff--${layout}`, `handoff--${kind}`]"
        :data-testid="kind === 'moved' ? 'session-moved' : 'session-elsewhere'"
        :aria-labelledby="layout === 'screen' ? titleId : undefined"
    >
        <div class="handoff-card">
            <svg class="handoff-art" viewBox="0 0 240 92" fill="none" aria-hidden="true">
                <g class="win win-from" :class="{ 'win-empty': kind === 'moved' }">
                    <rect x="8" y="14" width="86" height="64" rx="10" />
                    <path d="M8 30h86" />
                    <circle class="dot" cx="20" cy="22" r="2.2" />
                    <circle class="dot" cx="28" cy="22" r="2.2" />
                    <circle class="dot" cx="36" cy="22" r="2.2" />
                    <g v-if="kind === 'elsewhere'" class="globe">
                        <circle cx="51" cy="54" r="13" />
                        <path d="M38 54h26M51 41c-8 8-8 18 0 26M51 41c8 8 8 18 0 26" />
                    </g>
                </g>
                <path class="handoff-arrow" d="M108 46h24m-9-9 9 9-9 9" />
                <g class="win win-to" :class="{ 'win-empty': kind === 'elsewhere' }">
                    <rect x="146" y="14" width="86" height="64" rx="10" />
                    <path d="M146 30h86" />
                    <circle class="dot" cx="158" cy="22" r="2.2" />
                    <circle class="dot" cx="166" cy="22" r="2.2" />
                    <circle class="dot" cx="174" cy="22" r="2.2" />
                    <g v-if="kind === 'moved'" class="globe">
                        <circle cx="189" cy="54" r="13" />
                        <path d="M176 54h26M189 41c-8 8-8 18 0 26M189 41c8 8 8 18 0 26" />
                    </g>
                </g>
            </svg>
            <h2 v-if="layout === 'screen'" :id="titleId" class="handoff-title">{{ copy.title }}</h2>
            <p class="handoff-line">{{ copy.line }}</p>
            <p v-if="carriesMatch" class="handoff-hint">{{ sessionHandoffHint }}</p>
            <div class="handoff-actions">
                <button ref="primary" class="btn" type="button" autofocus :disabled="busy || offline" :aria-busy="busy" @click="emit('confirm')">Use this window</button>
                <button class="btn btn-secondary" type="button" @click="emit('leave')">Home</button>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { SessionHandoffKind } from "~/utils/sessionHandoff";

// The one prompt for a lobby that is live in another window. Every way into a
// lobby (code, list, link, Home "Return", create) lands on the lobby route and
// reaches this component through SessionFeedback; do not draw a second copy.
const props = defineProps<{
    kind: SessionHandoffKind;
    layout: "screen" | "dialog";
    busy?: boolean;
    offline?: boolean;
    carriesMatch?: boolean;
}>();
const emit = defineEmits<{ confirm: []; leave: [] }>();
const titleId = useId();
const primary = ref<HTMLButtonElement | null>(null);
const copy = computed(() => sessionHandoffCopy(props.kind));
defineExpose({ focusPrimary: () => primary.value?.focus({ preventScroll: true }) });
</script>

<style scoped>
.handoff {
    --accent: #c4fa76;
    color: var(--gb-text);
}
.handoff--screen {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: grid;
    place-items: center;
    padding: max(1rem, var(--gb-safe-top)) max(1rem, var(--gb-safe-right)) max(1rem, var(--gb-safe-bottom)) max(1rem, var(--gb-safe-left));
    background:
        linear-gradient(180deg, #010610cc, #010610a6 45%, #010610e0),
        url("/images/orbit-night.webp") center / cover;
}
.handoff-card {
    display: grid;
    justify-items: center;
    gap: 0.5rem;
    width: min(100%, 360px);
    text-align: center;
}
.handoff--screen .handoff-card {
    padding: clamp(1.1rem, 4vw, 1.6rem);
    background: var(--gb-menu-panel);
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.35rem;
    box-shadow:
        0 1.25rem 3.5rem #00130fb8,
        inset 0 1px #e2ffd024;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
}
.handoff--dialog .handoff-card {
    width: 100%;
}
.handoff-art {
    width: min(100%, 220px);
    height: auto;
    margin-bottom: 0.35rem;
    overflow: visible;
}
.win {
    stroke: #7f96ad;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.dot {
    fill: currentColor;
    stroke: none;
}
.win rect {
    fill: #0b1d2d99;
}
.win-to:not(.win-empty),
.win-from:not(.win-empty) {
    color: #9db3c8;
}
.win-to:not(.win-empty) {
    stroke: var(--accent);
    color: var(--accent);
    filter: drop-shadow(0 0 7px #c4fa7655);
}
.win-to:not(.win-empty) rect {
    fill: #1b3a1f66;
}
.win-empty {
    color: #7f96ad;
}
.win-empty rect {
    stroke-dasharray: 5 5;
    fill: transparent;
}
.handoff--elsewhere .win-to {
    stroke: var(--accent);
    color: var(--accent);
}
.globe {
    stroke-width: 1.8;
}
.handoff-arrow {
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
}
.handoff-title {
    margin: 0;
    font: 835 clamp(1.4rem, 5vw, 1.75rem) / 1.1 var(--gb-font-display);
    letter-spacing: -0.035em;
    color: #f6fcf5;
}
.handoff-line {
    margin: 0;
    font-size: 0.95rem;
    line-height: 1.4;
    color: var(--gb-muted);
}
.handoff-hint {
    margin: 0.1rem 0 0;
    font-size: 0.8rem;
    line-height: 1.4;
    color: var(--gb-muted);
    opacity: 0.85;
}
.handoff-actions {
    display: grid;
    gap: 0.55rem;
    width: 100%;
    margin-top: 0.85rem;
}
.handoff-actions .btn {
    min-height: 48px;
    padding-inline: 1.15rem;
    border-radius: 999px;
    font-weight: 800;
}
.handoff-actions .btn:not(.btn-secondary) {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    box-shadow: var(--gb-scenic-action-shadow);
}
.handoff-actions .btn-secondary {
    border-color: var(--gb-line);
    background: transparent;
    color: var(--gb-text);
}
@media (min-width: 480px) {
    .handoff-actions {
        grid-template-columns: 1fr auto;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .handoff--elsewhere .handoff-arrow {
        animation: handoff-nudge 1.6s ease-in-out infinite;
    }
    @keyframes handoff-nudge {
        50% {
            transform: translateX(5px);
        }
    }
}
</style>
