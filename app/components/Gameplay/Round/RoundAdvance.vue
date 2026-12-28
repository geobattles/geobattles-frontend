<template>
    <footer class="recap-footer">
        <div class="recap-advance">
            <button v-if="host && round < roundCount" class="next-round" type="button" :disabled="!canAdvance" :aria-busy="advancing" @click="start">
                <span v-if="advancing" class="spinner" aria-hidden="true" />
                <span v-if="queued && !advancing && phone" class="queued-copy">{{ advanceLabel }}<small aria-hidden="true">Waiting for players</small></span>
                <template v-else>{{ compact && startNote && !queued && !advancing ? "Next round unavailable" : advanceLabel }}</template>
                <UiIcon v-if="!advancing && !queued && canAdvance" name="arrow" />
            </button>
            <p v-else class="round-wait" role="status">
                <UiIcon :name="round >= roundCount ? 'trophy' : 'clock'" />
                {{ round >= roundCount ? "Waiting for final standings" : online ? (queued || advancing ? advanceLabel : "Waiting for the host") : "Waiting for connection" }}
            </p>
        </div>
        <p v-if="host && startNote" class="advance-note" :class="{ 'sr-only': phone && !online }" role="status">{{ startNote }}</p>
    </footer>
</template>
<script setup lang="ts">
import type { LobbyInfo } from "~/types/appTypes";
const props = defineProps<{ round: number; roundCount: number; compact: boolean; phone: boolean; online: boolean; active: boolean; host: boolean; snapshot?: LobbyInfo | null }>();

const actions = useLobbySocketActions();
const powerups = actions.powerups;
const request = useRequestState();
const state = computed(() => props.snapshot?.powerupState);
const queued = computed(() => !!state.value?.startRequested);
const advancing = computed(() => request.isStartPending || !!state.value?.starting);
const advanceLabel = computed(() => (advancing.value ? "Preparing next round…" : queued.value ? "Next round queued" : "Next Round"));
const startNote = computed(() => {
    if (props.round >= props.roundCount) return "";
    if (actions.startUnavailableReason) return actions.startUnavailableReason;
    if (!props.online) return "Reconnect to start the next round.";
    if (powerups.view.pending?.uncertain) return "Resolve the pending choice in Powerups to continue.";
    if (powerups.view.pending) return "Waiting for powerup confirmation.";
    return !state.value || !props.snapshot?.gameId ? "Waiting for round state…" : "";
});
const canAdvance = computed(() => props.active && props.host && props.round < props.roundCount && !startNote.value && !queued.value && !advancing.value);
const start = () => {
    if (canAdvance.value) actions.start();
};
</script>
<style scoped>
.recap-footer {
    display: grid;
    gap: 0.28rem;
    min-width: 0;
    text-align: center;
    grid-row: 4;
}
.recap-advance {
    display: flex;
    align-items: stretch;
    gap: 0.35rem;
    min-width: 0;
}
.next-round,
.round-wait {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.58em;
    flex: 1;
    min-width: 0;
    min-height: 52px;
    padding: 0.35rem 0.7rem;
    border: 1px solid var(--gb-scenic-action-border);
    border-radius: 999px;
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
    font: 830 clamp(0.97rem, 2.55vw, 1.18rem) / 1.15 var(--gb-font-display);
    letter-spacing: -0.025em;
}
.next-round:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.next-round:disabled,
.round-wait {
    border-color: var(--gb-menu-border);
    background: var(--gb-surface);
    box-shadow: none;
    color: var(--gb-muted);
    font-size: 0.89rem;
}
.advance-note {
    font-size: 0.7rem;
    line-height: 1.25;
    color: var(--gb-muted);
}
.compact-recap .next-round,
.compact-recap .round-wait {
    min-height: 44px;
    padding: 0.25rem 0.55rem;
    font-size: clamp(0.82rem, 2.6vw, 1.04rem);
}
.compact-recap .next-round:disabled,
.compact-recap .round-wait {
    font-size: clamp(0.7rem, 2vw, 0.88rem);
}
@media screen(phone) {
    .queued-copy small {
        display: block;
        margin-top: 0.15rem;
        color: var(--gb-gold);
        font: 650 0.7rem / 1.15 var(--gb-font-display);
    }
    .compact-recap .next-round:disabled,
    .compact-recap .round-wait {
        font-size: 0.81rem;
        text-wrap: balance;
    }
}
@media (orientation: portrait) and (min-width: 601px) and (min-height: 680px) {
    .compact-recap .next-round:disabled,
    .compact-recap .round-wait {
        font-size: clamp(0.72rem, 3.2vw, 0.92rem);
    }
}
@media (min-height: 480px) {
    .compact-recap .next-round,
    .compact-recap .round-wait {
        min-height: 52px;
    }
}
@media screen(phone-landscape) {
    .landscape-recap .next-round,
    .landscape-recap .round-wait {
        min-height: 52px;
    }
    .landscape-recap .next-round {
        gap: 0.3rem;
        padding-inline: 0.25rem;
        font-size: 0.83rem;
    }
    .landscape-recap .advance-note:not(.sr-only) {
        text-wrap: balance;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .next-round {
        transition:
            transform 140ms ease,
            box-shadow 140ms ease;
    }
    .next-round:enabled:active {
        transform: scale(0.98);
    }
}
</style>
