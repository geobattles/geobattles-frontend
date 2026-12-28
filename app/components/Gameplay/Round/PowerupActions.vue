<template>
    <footer v-if="choosingRival || notice || pending?.uncertain" class="sheet-footer">
        <p v-if="notice" class="sheet-notice" role="status">{{ notice }}</p>
        <button v-if="pending?.uncertain" type="button" class="sheet-confirm" :disabled="!online" @click="emit('retry')">Retry same request <UiIcon name="refresh" /></button>
        <button v-else-if="choosingRival" type="submit" :form="`${id}-form`" class="sheet-confirm" :aria-busy="!!pending" :disabled="!canConfirm">
            <span v-if="pending" class="spinner" aria-hidden="true" />
            <span>{{ pending ? "Sending challenge…" : selectedName !== undefined ? `Challenge ${selectedName}` : "Choose a rival" }}</span>
            <UiIcon v-if="!pending" name="arrow" />
        </button>
    </footer>
</template>
<script setup lang="ts">
import type { PowerupPending } from "~/types/powerups";
defineProps<{ id: string; choosingRival: boolean; notice: string; pending: PowerupPending | null; online: boolean; canConfirm: boolean; selectedName?: string }>();
const emit = defineEmits<{ retry: [] }>();
</script>
<style scoped>
.sheet-footer {
    display: grid;
    flex: none;
    gap: 0.35rem;
}
.sheet-notice {
    color: var(--gb-muted);
    text-align: center;
    font-size: 0.77rem;
    line-height: 1.3;
}
.sheet-confirm {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.52rem;
    min-width: 0;
    min-height: 46px;
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--gb-scenic-action-border);
    border-radius: 999px;
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    font: 830 1rem / 1.2 var(--gb-font-display);
}
.sheet-confirm:enabled {
    box-shadow: var(--gb-scenic-action-shadow);
}
.sheet-confirm:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.sheet-confirm span:not(.spinner) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.sheet-confirm :is(.ui-icon, .spinner) {
    flex: none;
}
.sheet-confirm:disabled {
    border-color: var(--gb-menu-border);
    background: var(--gb-raised);
    color: var(--gb-muted);
}
@media screen(phone) {
    .sheet-confirm span:not(.spinner) {
        white-space: normal;
        overflow-wrap: anywhere;
        text-wrap: balance;
    }
    .sheet-confirm {
        min-height: 52px;
    }
}
@media screen(phone-landscape) {
    .rival-sheet:not(.rival-searching) .sheet-footer {
        grid-area: 3 / 1;
        align-self: end;
    }
}
@media screen(phone-landscape) and (max-width: 699px) {
    .rival-sheet .sheet-confirm {
        gap: 0.3rem;
        font-size: 0.88rem;
    }
}
</style>
