<script setup lang="ts">
import PlayerAvatar from "~/components/Ui/PlayerAvatar.vue";
defineProps<{ compact?: boolean; journey?: boolean }>();
const emit = defineEmits<{ replay: [] }>();
const { reveal, replayGuesses, renderError } = useNuxtApp().$gameRuntime.battleRoyale;
const { active, featured, skip, ascent } = reveal;
const player = usePlayerInfo();
const { getPlayerNameFromID, getPlayerColorByID } = usePlayerLookup();
function toggle() {
    if (active.value) return skip();
    if (!replayGuesses.value || renderError.value) return;
    emit("replay");
    replayGuesses.value();
}
</script>
<template>
    <div v-if="ascent === null && (active || (replayGuesses && !renderError))" class="pin-reveal" :class="{ compact, journey }">
        <div v-if="active && featured" :key="featured.id" class="pin-caption" :class="{ 'is-closest': featured.closest }">
            <PlayerAvatar :name="getPlayerNameFromID(featured.id)" :color="getPlayerColorByID(featured.id)" />
            <span
                ><small>{{ featured.perfect ? "Perfect pin" : featured.closest ? "Closest pin" : "Best guess" }}</small
                ><strong>{{ featured.id === player.ID ? "You" : getPlayerNameFromID(featured.id) }}</strong></span
            >
            <b>{{ featured.distance }}</b>
        </div>
        <button type="button" class="reveal-action" :aria-label="active ? 'Skip reveal' : 'Replay guesses'" :title="active ? 'Skip reveal' : 'Replay guesses'" @click="toggle">
            <template v-if="active">Skip <UiIcon name="arrow" /></template>
            <template v-else><UiIcon name="play" /><span>Replay</span></template>
        </button>
    </div>
</template>
<style scoped>
.pin-reveal {
    position: absolute;
    inset: clamp(0.4rem, 1.8vw, 1.5rem) clamp(0.4rem, 1.8vw, 1.5rem) auto;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    pointer-events: none;
}
.reveal-action {
    margin-left: auto;
    pointer-events: auto;
}
.pin-caption {
    --player-avatar-size: 2rem;
    display: flex;
    align-items: center;
    gap: 0.65em;
    min-width: 0;
    padding: 0.62em 0.95em;
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    font-weight: 740;
    border: 1px solid var(--gb-menu-border);
    border-radius: 1em;
    box-shadow: 0 6px 24px #01081140;
    font-size: clamp(0.92rem, 1.35vw, 1.35rem);
    line-height: 1.18;
}
.pin-caption span {
    min-width: 0;
    display: grid;
    gap: 0.12em;
}
.pin-caption strong {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.pin-caption small {
    font-size: 0.72em;
    color: var(--gb-muted);
    font-weight: 620;
    white-space: nowrap;
}
.pin-caption b {
    flex: none;
    font-weight: 840;
    letter-spacing: -0.03em;
}
.pin-caption.is-closest {
    border-color: var(--gb-gold);
}
.is-closest :is(small, b) {
    color: var(--gb-gold);
}
.compact .pin-caption {
    --player-avatar-size: 1.35rem;
    padding: 0.45em 0.66em;
    font-size: 0.81rem;
}
@media (prefers-reduced-motion: no-preference) {
    .pin-caption {
        animation: pin-arrival 165ms cubic-bezier(0.15, 0.83, 0.3, 1) both;
    }
    @keyframes pin-arrival {
        from {
            opacity: 0;
            translate: 0 -0.5rem;
        }
    }
}

.reveal-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4em;
    min-width: 44px;
    min-height: 44px;
    padding-inline: 0.82em;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    box-shadow: 0 3px 10px #01081154;
    color: var(--gb-text);
    font-size: 0.79rem;
    font-weight: 740;
    flex: none;
}
.reveal-action:hover {
    background: var(--gb-raised);
    color: var(--gb-accent);
}
.compact {
    inset: 0.32rem 0.32rem auto;
}
.journey {
    inset: 0.42rem 3.8rem auto 0.45rem;
}
.journey .reveal-action:only-child {
    margin-inline: 0 auto;
}
.compact .reveal-action {
    font-size: 0.72rem;
}
@media (max-width: 575px), (max-height: 430px) {
    .reveal-action span {
        display: none;
    }
    .journey .pin-caption {
        --player-avatar-size: 1.12rem;
        font-size: 0.73rem;
    }
}
@media (prefers-reduced-motion: reduce) {
    .pin-reveal {
        display: none;
    }
}
</style>
