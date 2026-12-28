<template>
    <div class="open-lobbies" :class="[empty ? 'no-lobbies' : 'has-lobbies', { compact, 'several-listed': loaded && pageEntries.length > 1 }]">
        <div class="directory-tools">
            <label v-if="!empty" class="directory-search" data-viewport-field>
                <span class="sr-only">Find a lobby</span>
                <UiIcon name="search" />
                <input
                    :value="search"
                    type="search"
                    class="input"
                    placeholder="Find a game"
                    autocomplete="off"
                    autocorrect="off"
                    autocapitalize="off"
                    spellcheck="false"
                    enterkeyhint="search"
                    @input="search = ($event.target as HTMLInputElement).value"
                    @keydown.enter="finishSearch"
                />
            </label>
            <button
                v-if="!empty"
                type="button"
                class="scenic-button directory-button directory-sort"
                :class="{ active: filtersOpen || filter !== 'all' || sort !== 'name' }"
                aria-label="Filter and sort lobbies"
                :aria-expanded="filtersOpen"
                @click="filtersOpen = !filtersOpen"
            >
                <UiIcon name="settings" />
            </button>
            <button
                class="scenic-button directory-button refresh-lobbies"
                type="button"
                aria-label="Refresh lobbies"
                title="Refresh lobbies"
                :disabled="loading"
                @click="refresh()"
            >
                <span v-if="loading" class="spinner" aria-hidden="true" /><UiIcon v-else name="refresh" />
                <span v-if="empty" class="refresh-label">Refresh</span>
            </button>
            <button
                class="scenic-button directory-button create-lobby"
                aria-label="Create lobby"
                :class="{ 'scenic-button-primary': empty }"
                type="button"
                :disabled="!!working"
                :aria-busy="working === 'create'"
                @click="emit('create')"
            >
                <span v-if="working === 'create'" class="spinner" aria-hidden="true" /><UiIcon v-else name="plus" /><span class="create-label"
                    >Create<span class="create-suffix"> lobby</span></span
                >
            </button>
        </div>
        <LobbyJoinDirectoryFilters v-if="filtersOpen && !empty" v-model:filter="filter" v-model:sort="sort" class="directory-filters" />
        <div ref="listBody" class="directory-body">
            <div class="directory-results" :aria-busy="loading">
                <p v-if="error || actionError" class="directory-error" role="alert">{{ actionError || error }}</p>
                <p v-if="!loaded && !error" class="directory-empty" role="status">Loading lobbies…</p>
                <p v-else-if="loaded && !filtered.length && !error && !empty" class="directory-empty" role="status">No matching lobbies. Try a different search or filter.</p>
                <LobbyJoinEmptyDirectory v-else-if="loaded && empty && !error" class="directory-empty" />
                <ul v-else-if="loaded && filtered.length" class="lobby-list" aria-label="Available GeoBattles lobbies">
                    <LobbyJoinDirectoryRow v-for="entry in pageEntries" :key="entry.ID" :entry="entry" :working="working" @join="emit('join', entry.ID)" />
                </ul>
            </div>
            <div v-if="filtered.length" class="directory-footer" :class="{ 'single-page': pages === 1 }">
                <span role="status">{{ filtered.length }} {{ filtered.length === 1 ? "lobby" : "lobbies" }}</span>
                <LobbyJoinDirectoryPaging v-if="pages > 1" v-model:page="page" v-model:page-size="pageSize" class="directory-paging" :pages="pages" />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
const props = defineProps<{
    active: boolean;
    /** The software keyboard is up: keep only the search field and the results. */
    compact?: boolean;
    working?: string;
    actionError?: string;
}>();
const emit = defineEmits<{ join: [id: string]; create: [] }>();
const { loading, loaded, error, empty, search, filter, sort, page, pages, pageSize, filtered, pageEntries, refresh } = useLobbyDirectory(() => props.active);
const filtersOpen = ref(false);
const listBody = useTemplateRef("listBody");
watch(page, () => listBody.value?.scrollTo({ top: 0 }), { flush: "post" });

function finishSearch(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.target.blur();
}
</script>

<style scoped>
.open-lobbies {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 0.75rem;
    min-height: 0;
    min-width: 0;
}
.directory-tools {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    flex: none;
    align-items: center;
    gap: 0.5rem;
}
.directory-search {
    position: relative;
    min-width: 0;
}
.directory-search .ui-icon {
    position: absolute;
    top: 50%;
    left: 0.875rem;
    transform: translateY(-50%);
    color: var(--gb-muted);
    pointer-events: none;
}
.directory-search .input {
    width: 100%;
    height: 44px;
    padding: 0.35rem 0.5rem 0.35rem 2.5rem;
    border-color: var(--gb-line);
    border-radius: 999px;
    background: #020b14a8;
    outline-offset: var(--search-outline-offset, 2px);
}
.directory-search .input::placeholder {
    color: var(--gb-muted);
    font-size: 0.875rem;
}
.scenic-button.directory-button {
    min-width: 44px;
    min-height: 44px;
    padding-inline: 0.75rem;
    gap: 0.35rem;
}
.directory-button .ui-icon {
    width: 1.075rem;
    height: 1.075rem;
    flex: none;
}
.directory-button:disabled {
    opacity: 0.72;
}
.directory-sort.active {
    color: var(--gb-accent);
    border-color: currentColor;
}
.directory-body {
    display: contents;
}
.directory-results {
    /* Keep absolutely positioned screen-reader labels inside the scrolling list. */
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 4.875rem;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    border-block: 1px solid var(--gb-menu-border);
}
.directory-error,
.directory-empty {
    padding: 0.75rem;
    color: var(--gb-muted);
    font-size: 0.925rem;
}
.directory-empty {
    display: grid;
    flex: 1 1 auto;
    align-content: center;
    justify-items: center;
    gap: 0.45rem;
    text-align: center;
    text-wrap: balance;
}
.directory-error {
    color: var(--gb-danger);
}
.lobby-list {
    margin: 0;
    padding: 0;
    list-style: none;
}
.directory-footer {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    font-size: 0.8rem;
    color: var(--gb-muted);
    font-weight: 600;
}
.directory-paging {
    margin-inline-start: auto;
}
.no-lobbies .directory-results {
    border: 0;
    min-height: min(8.5rem, 25dvh);
}
.no-lobbies .directory-tools {
    order: 1;
    grid-template-columns: auto auto;
    justify-content: center;
    gap: 0.75rem;
}
.no-lobbies .directory-button {
    padding-inline: 1.375rem;
    min-height: 52px;
    font-size: 1rem;
}
.compact .directory-tools {
    grid-template-columns: minmax(0, 1fr) auto;
}
.compact .directory-results {
    min-height: 2.75rem;
}
@media (max-width: 799px), screen(phone-landscape) {
    .has-lobbies .create-lobby {
        color: var(--gb-accent);
        border-color: currentColor;
        background: #bcfb6417;
    }
}
@media (max-width: 620px) {
    .open-lobbies {
        gap: 0.5rem;
    }
    .no-lobbies .directory-button {
        padding-inline: 0.65rem;
        font-size: 0.875rem;
    }
    .directory-tools {
        gap: 5px;
    }
    .directory-tools .directory-button:not(.scenic-button-primary) {
        padding-inline: 0.5rem;
    }
    .has-lobbies .create-suffix {
        display: none;
    }
    .has-lobbies .create-lobby {
        font-size: 0.8125rem;
        gap: 0.2rem;
    }
    .directory-search .input {
        padding-left: 2rem;
    }
    .directory-search .ui-icon {
        left: 9px;
    }
    .directory-search .input::placeholder {
        font-size: 0.76rem;
    }
}
@media (max-width: 389px) {
    .directory-search .ui-icon {
        display: none;
    }
    .directory-search .input {
        padding-left: 0.6rem;
    }
}
@media (max-width: 359px) {
    .has-lobbies .create-label {
        display: none;
    }
}
@media screen(phone-landscape) {
    .open-lobbies {
        gap: 0.4rem;
    }
    /* Paging follows the last lobby, so the list keeps the full height. */
    .directory-body {
        display: block;
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
    }
    .directory-body .directory-results {
        overflow: visible;
    }
    .directory-footer {
        padding-block: 0.4rem;
    }
    /* One page needs no count: the list already shows it. */
    .directory-footer.single-page {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }
}
/* The gateway's mode switch fills the first column of the tools row, so the panel
   takes its columns and rows from the card. */
@media screen(phone-landscape) and (min-width: 560px) {
    .has-lobbies:not(.compact) {
        display: grid;
        grid-template: subgrid / subgrid;
        gap: 0;

        .directory-tools {
            grid-area: 1 / 2;
            margin-inline-start: 0.5rem;
        }
        .directory-filters {
            grid-area: 2 / 1 / auto / -1;
            margin-top: 0.4rem;
        }
        .directory-body {
            grid-area: 3 / 1 / auto / -1;
            /* Run to the panel edge so a cut-off row shows that the list scrolls. */
            margin-block: 0.4rem -0.6rem;
        }
    }
}
@media screen(phone-landscape) and (min-width: 560px) and (max-width: 799px) {
    .has-lobbies .create-label {
        @apply sr-only;
    }
}
@media screen(phone-landscape) and (min-width: 560px) and (max-width: 639px) {
    .directory-search .ui-icon {
        display: none;
    }
    .directory-search .input {
        padding-inline: 0.6rem 0.25rem;
    }
    .directory-search .input::placeholder {
        font-size: 0.7rem;
    }
}
.compact :is(.directory-footer, .directory-sort, .directory-filters, .create-lobby) {
    display: none;
}
@media (prefers-reduced-motion: no-preference) {
    .refresh-lobbies .ui-icon {
        transition: transform 230ms;
    }
    .refresh-lobbies:is(:hover, :focus-visible) .ui-icon {
        transform: rotate(65deg);
    }
}
</style>
