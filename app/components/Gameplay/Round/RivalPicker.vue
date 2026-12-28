<template>
    <form :id="`${id}-form`" class="rival-body" @submit.prevent="emit('confirm')">
        <div class="rival-tools">
            <label class="rival-search" data-viewport-field>
                <UiIcon name="search" />
                <span class="sr-only">Search players</span>
                <input
                    :value="search"
                    type="search"
                    placeholder="Search players…"
                    autocomplete="off"
                    autocorrect="off"
                    autocapitalize="off"
                    spellcheck="false"
                    enterkeyhint="search"
                    @input="search = ($event.target as HTMLInputElement).value"
                    @keydown.enter.prevent="emit('finishEditing')"
                />
            </label>
            <UiKeyboardDone v-if="compactSearch" @click="emit('finishEditing')" />
            <GameplayRoundPowerupTimer v-if="compactSearch && windowOpen" :seconds="choiceSeconds" />
        </div>
        <fieldset class="rival-list" tabindex="0">
            <legend class="sr-only">Choose an opponent</legend>
            <label v-for="rival in filteredRivals" :key="rival.id" class="rival-row">
                <input v-model="target" class="sr-only" type="radio" :name="`${id}-rival`" :value="rival.id" :disabled="!rival.player.connected || !canDuel" />
                <PlayerAvatar :name="rival.player.name" :color="rival.player.color" />
                <span class="rival-identity">
                    <strong>{{ rival.player.name }}</strong>
                    <small v-if="!rival.player.connected">Disconnected</small>
                    <small v-else-if="rival.standing">{{ rival.standing.score }} pts</small>
                </span>
                <span v-if="rival.standing" class="rival-rank" :data-rank="rival.standing.rank"><span class="sr-only">Rank </span>{{ rival.standing.rank }}</span>
                <span class="rival-check" aria-hidden="true"><UiIcon v-if="target === rival.id" name="check" /></span>
            </label>
            <p v-if="!filteredRivals.length" class="sheet-empty">{{ search.trim() ? "No players match your search." : "No rivals available." }}</p>
        </fieldset>
    </form>
</template>
<script setup lang="ts">
import PlayerAvatar from "~/components/Ui/PlayerAvatar.vue";
import type { PowerupRival } from "~/composables/usePowerupChoices";
defineProps<{ id: string; filteredRivals: PowerupRival[]; canDuel: boolean; compactSearch: boolean; windowOpen: boolean; choiceSeconds: number }>();
const emit = defineEmits<{ confirm: []; finishEditing: [] }>();
const search = defineModel<string>("search", { required: true });
const target = defineModel<string>("target", { required: true });
</script>
<style scoped>
.rival-body {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    flex: 1;
    min-height: 0;
    gap: 0.4rem;
}
.rival-tools {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    min-width: 0;
}
.rival-search {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    gap: 0.45rem;
    min-height: 44px;
    padding-inline: 0.65rem;
    border: 1px solid var(--gb-line);
    border-radius: 999px;
    background: var(--gb-bg);
    color: var(--gb-text);
}
.rival-search:focus-within {
    border-color: var(--gb-accent);
    outline: 1px solid var(--gb-accent);
}
.rival-search input {
    width: 100%;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: none;
    background: transparent;
    color: inherit;
    font-size: 16px;
}
.rival-search input::placeholder {
    color: var(--gb-muted);
}
.rival-list {
    display: grid;
    align-content: start;
    gap: 0.28rem;
    min-width: 0;
    min-height: 0;
    padding: 0.16rem;
    border: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
}
.rival-row {
    --player-avatar-size: 1.9rem;
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto 1.35rem;
    align-items: center;
    min-height: 44px;
    gap: 0.5rem;
    padding: 0.26rem 0.5rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.65rem;
    background: var(--gb-menu-panel);
    cursor: pointer;
}
.rival-row:has(input:checked) {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
}
.rival-row:hover:has(input:enabled) {
    background: var(--gb-raised);
}
.rival-row:has(input:focus-visible) {
    outline: 2px solid var(--gb-accent);
    outline-offset: -2px;
}
.rival-row:has(input:disabled) {
    color: var(--gb-muted);
    cursor: default;
}
.rival-identity {
    display: grid;
    min-width: 0;
    font-size: 0.88rem;
    line-height: 1.15;
}
.rival-identity strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.rival-identity small {
    color: var(--gb-muted);
    font-size: 0.72rem;
}
.rival-rank {
    font: 740 0.84rem / 1.2 var(--gb-font-mono);
    color: var(--gb-text);
}
.rival-rank[data-rank="1"] {
    color: #ffe18d;
}
.rival-rank[data-rank="2"] {
    color: #deebef;
}
.rival-rank[data-rank="3"] {
    color: #ffba91;
}
.rival-check {
    grid-column: 4;
    display: grid;
    place-items: center;
    width: 1.22rem;
    aspect-ratio: 1;
    border: 1px solid var(--gb-line);
    border-radius: 50%;
    font-size: 0.78rem;
}
.rival-row:has(input:checked) .rival-check {
    border-color: var(--gb-accent);
    background: var(--gb-accent);
    color: var(--gb-on-accent);
}
.sheet-empty {
    color: var(--gb-muted);
    text-align: center;
    font-size: 0.77rem;
    line-height: 1.3;
    padding: 0.65rem;
}
@media (orientation: landscape) {
    .short-viewport .rival-body {
        grid-template-columns: minmax(8rem, 0.64fr) minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
    }
    .short-viewport .rival-tools {
        align-self: start;
    }
}
@media screen(phone-landscape) {
    .rival-sheet:not(.rival-searching) .rival-body {
        display: contents;
    }
    .rival-sheet:not(.rival-searching) .rival-tools {
        grid-area: 2 / 1;
    }
    .rival-sheet:not(.rival-searching) .rival-list {
        grid-area: 2 / 2 / -1;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
    }
}
.rival-searching .rival-body {
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
}
@media (prefers-reduced-motion: no-preference) {
    .rival-row {
        transition:
            border-color 140ms ease,
            background-color 140ms ease;
    }
}
</style>
