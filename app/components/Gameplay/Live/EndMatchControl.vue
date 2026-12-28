<template>
    <button
        v-if="available && !headless"
        :class="[menuItem ? 'end-match-menu-item' : 'end-match-control', { 'is-live': phase === 'PLAYING' }]"
        type="button"
        aria-haspopup="dialog"
        aria-label="End match early"
        title="End match early"
        :disabled="!socket.isConnected || !socket.isOnline"
        @click="open"
    >
        <UiIcon name="flag" />
        <span v-if="menuItem">End match early</span>
    </button>
    <UiDialog class="end-match-dialog" :open="!!confirmation" title="End match early?" :eyebrow="roundEyebrow" @update:open="confirmation = null">
        <p class="end-match-copy">
            {{ phase === "PLAYING" ? "The current round will be scored using the guesses already submitted." : "The completed rounds will count toward the final standings." }}
            Everyone will go to the final standings and can prepare for a rematch.
        </p>
        <div class="end-match-actions">
            <button class="scenic-button scenic-button-primary" type="button" autofocus @click="confirmation = null">Keep playing</button>
            <button class="scenic-button scenic-button-danger" type="button" :disabled="!socket.isConnected || !socket.isOnline" @click="end">
                <UiIcon name="flag" />End match
            </button>
        </div>
    </UiDialog>
</template>

<script setup lang="ts">
const props = defineProps<{ phase: "PLAYING" | "MID-ROUND"; menuItem?: boolean; headless?: boolean }>();
const emit = defineEmits<{ opened: [] }>();
const { lobbySettings } = useLobbyState();
const player = usePlayerInfo();
const socket = useWebSocketStore();
const actions = useLobbySocketActions();
const confirmation = ref<{ gameId: string; round: number } | null>(null);
const available = computed(() => {
    const room = lobbySettings.value;
    return !!room?.gameId && room.phase === props.phase && !room.spectating && room.admin === player.value.ID;
});
const roundEyebrow = computed(() => {
    const room = lobbySettings.value;
    if (!room) return undefined;
    return `Round ${room.currentRound} of ${room.conf.numRounds}`;
});
const open = () => {
    const room = lobbySettings.value;
    if (available.value && room?.gameId) {
        confirmation.value = { gameId: room.gameId, round: room.currentRound };
        emit("opened");
    }
};
const end = () => {
    const match = confirmation.value;
    if (match && available.value && actions.endGame(match.gameId, match.round)) confirmation.value = null;
};
watch([available, () => lobbySettings.value?.gameId, () => lobbySettings.value?.currentRound], () => (confirmation.value = null));
defineExpose({ open, available, disabled: computed(() => !socket.isConnected || !socket.isOnline) });
</script>

<style scoped>
.end-match-control {
    display: inline-grid;
    place-items: center;
    flex: none;
    inline-size: 44px;
    block-size: 44px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 50%;
    background: var(--gb-menu-panel);
    color: var(--gb-danger);
}
.end-match-control:enabled:hover {
    background: var(--gb-raised);
}
.end-match-control.is-live {
    border-radius: 999px;
    background: transparent;
    border-color: var(--hud-border);
    color: #ffda95;
}
.end-match-control.is-live:enabled:hover {
    background: #ffca6224;
}
.end-match-control:disabled {
    opacity: 0.52;
}
.end-match-menu-item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    inline-size: 100%;
    min-block-size: 42px;
    padding: 0.45rem 0.7rem;
    border: 0;
    border-radius: 0.7rem;
    background: transparent;
    color: var(--gb-danger);
    font-size: 0.84rem;
    font-weight: 700;
    text-align: start;
    white-space: nowrap;
}
.end-match-menu-item:enabled:hover {
    background: #ffaca11c;
}
.end-match-menu-item:disabled {
    opacity: 0.5;
}
.end-match-dialog[open] {
    width: min(27rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
}
.end-match-dialog :deep(.ui-dialog-inner) {
    display: grid;
    gap: 0.75rem;
    padding: clamp(1rem, 4vw, 1.45rem);
}
.end-match-dialog :deep(.ui-dialog-header) {
    align-items: center;
    margin: 0;
}
.end-match-dialog :deep(.ui-dialog-header .eyebrow) {
    margin-block-end: 0.28rem;
    text-transform: none;
    letter-spacing: 0;
    font: 720 0.82rem / 1.3 var(--gb-font-display);
    color: var(--gb-accent);
}
.end-match-dialog :deep(.ui-dialog-header h2) {
    font: 835 clamp(1.5rem, 5.5vw, 2rem) / 1.08 var(--gb-font-display);
    letter-spacing: -0.04em;
}
.end-match-dialog :deep(.ui-dialog-header button) {
    border-radius: 50%;
    background: var(--gb-raised);
}
.end-match-dialog :deep(.ui-dialog-header button:hover) {
    background: var(--gb-line);
}
.end-match-copy {
    color: var(--gb-muted);
    font-size: 0.9rem;
    line-height: 1.48;
}
.end-match-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem;
    margin-block-start: 0.35rem;
}
.end-match-dialog .end-match-actions button {
    padding-inline: 0.65rem;
}
@media (max-width: 370px) and (orientation: portrait) {
    .end-match-actions {
        grid-template-columns: 1fr;
    }
}
@media (orientation: landscape) and (max-height: 380px) {
    .end-match-control {
        inline-size: 40px;
        block-size: 40px;
    }
}
</style>
