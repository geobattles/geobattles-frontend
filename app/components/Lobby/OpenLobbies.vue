<template>
    <div class="open-lobbies" :class="{ 'no-lobbies': emptyDirectory }">
        <div class="directory-tools">
            <label v-if="!emptyDirectory" class="directory-search" data-viewport-field>
                <span class="sr-only">Find a lobby</span>
                <UiIcon name="search" />
                <input
                    :value="search"
                    type="search"
                    class="input"
                    placeholder="Name or code"
                    autocomplete="off"
                    autocorrect="off"
                    autocapitalize="off"
                    spellcheck="false"
                    enterkeyhint="search"
                    @input="search = ($event.target as HTMLInputElement).value"
                    @keydown.enter="finishSearch"
                />
            </label>
            <label v-if="!emptyDirectory" class="directory-sort">
                <span class="sr-only">Sort by</span>
                <select v-model="sort" class="input">
                    <option value="name">Lobby name</option>
                    <option value="players">Most players</option>
                    <option value="round">Round</option>
                </select>
            </label>
            <button
                class="scenic-button directory-button refresh-lobbies"
                type="button"
                aria-label="Refresh lobbies"
                title="Refresh lobbies"
                :disabled="loading"
                @click="refresh(false)"
            >
                <span v-if="loading" class="spinner" aria-hidden="true" /><UiIcon v-else name="refresh" />
                <span v-if="emptyDirectory" class="refresh-label">Refresh</span>
            </button>
            <button
                class="scenic-button directory-button create-lobby"
                :class="{ 'scenic-button-primary': emptyDirectory }"
                type="button"
                :disabled="!!working"
                :aria-busy="working === 'create'"
                @click="emit('create')"
            >
                <span v-if="working === 'create'" class="spinner" aria-hidden="true" /><UiIcon v-else name="plus" /><span>Create lobby</span>
            </button>
        </div>
        <div class="directory-results" :aria-busy="loading">
            <p v-if="error || actionError" class="directory-error" role="alert">{{ actionError || error }}</p>
            <p v-if="!loaded && !error" class="directory-empty" role="status">Loading lobbies…</p>
            <p v-else-if="loaded && !filtered.length && !error && !emptyDirectory" class="directory-empty" role="status">No matching lobbies. Try a different name or code.</p>
            <div v-else-if="loaded && emptyDirectory && !error" class="directory-empty" role="status">
                <svg class="empty-map" aria-hidden="true" viewBox="0 0 152 68" fill="none" stroke-linecap="round">
                    <path d="M2 62Q76 18 150 62" stroke="#90d5ff" stroke-width="2" />
                    <path d="M21 62Q76 44 131 62M49 63Q60 41 76 40Q92 41 103 63M76 40V64" stroke="var(--gb-line)" />
                    <path class="empty-route" d="M36 49Q57 -6 109 45" stroke="var(--gb-text)" stroke-width="2.5" stroke-dasharray="3 6" />
                    <circle cx="36" cy="49" r="4" fill="var(--gb-text)" />
                    <ellipse cx="109" cy="46" rx="14" ry="5" stroke="currentColor" />
                    <path class="empty-pin" fill="currentColor" fill-rule="evenodd" d="M109 46Q93 28 93 20a16 16 0 1 1 32 0q0 8-16 26ZM103 20a6 6 0 1 0 12 0 6 6 0 1 0-12 0Z" />
                </svg>
                <strong>No open lobbies yet</strong>
                <p>Create one to play solo or invite friends.</p>
            </div>
            <ul v-else-if="loaded && filtered.length" class="lobby-list" aria-label="Available GeoBattles lobbies">
                <li v-for="entry in pageEntries" :key="entry.ID" class="directory-row">
                    <div class="lobby-identity">
                        <div class="lobby-title">
                            <strong>{{ entry.name }}</strong
                            ><code>{{ entry.ID }}</code>
                        </div>
                        <span v-if="entry.hostName" class="lobby-host">Host {{ entry.hostName }}</span>
                    </div>
                    <div class="lobby-details">
                        <span class="lobby-capacity"
                            ><UiIcon name="users" /><span class="sr-only">Connected players</span> {{ entry.connected }} / {{ entry.maxPlayers }}
                            <span v-if="entry.occupied > entry.connected">· {{ entry.occupied - entry.connected }} reserved</span>
                        </span>
                        <span>{{ entry.phase === "FINISHED" ? "Rematch" : isActive(entry) ? "Round " + entry.currentRound + " / " + entry.numRounds : "Waiting" }}</span>
                    </div>
                    <button
                        class="scenic-button directory-button lobby-join"
                        :class="{ 'scenic-button-primary': joinable(entry) }"
                        type="button"
                        :disabled="!joinable(entry) || !!working"
                        :aria-busy="working === entry.ID"
                        :aria-label="joinLabel(entry) + ' ' + entry.name"
                        @click="emit('join', entry.ID)"
                    >
                        <span v-if="working === entry.ID" class="spinner" aria-hidden="true" />{{ joinLabel(entry) }}
                    </button>
                </li>
            </ul>
        </div>
        <div v-if="filtered.length" class="directory-footer">
            <span role="status">{{ filtered.length }} {{ filtered.length === 1 ? "lobby" : "lobbies" }}</span>
            <div class="directory-pagination" :class="{ 'single-page': pages === 1 }">
                <label class="sr-only" for="lobby-page-size">Lobbies per page</label>
                <select id="lobby-page-size" v-model.number="pageSize" class="input">
                    <option :value="5">5</option>
                    <option :value="10">10</option>
                    <option :value="20">20</option>
                </select>
                <button class="scenic-button directory-button page-previous" :disabled="page <= 1" type="button" aria-label="Previous page" @click="page--">
                    <UiIcon name="arrow" />
                </button>
                <span aria-label="Current page">{{ page }} / {{ pages }}</span>
                <button class="scenic-button directory-button" :disabled="page >= pages" type="button" aria-label="Next page" @click="page++"><UiIcon name="arrow" /></button>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { LobbySummary } from "~/types/appTypes";

const props = defineProps<{ active: boolean; working?: string; actionError?: string }>();
const emit = defineEmits<{ join: [id: string]; create: [] }>();
const lobby = useLobbyStore();
const player = usePlayerInfo();
const auth = useAuthStore();
const search = ref("");
function finishSearch(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.target.blur();
}
const sort = ref("name");
const page = ref(1);
const pageSize = ref(10);
const request = shallowRef<{ controller: AbortController; timeout: number }>();
const loading = computed(() => !!request.value);
const loaded = ref(false);
const error = ref("");
const isActive = (entry: LobbySummary) => entry.phase === "PLAYING" || entry.phase === "MID-ROUND";
const joinable = (entry: LobbySummary) => (entry.retained ? !entry.starting || entry.spectating : entry.openToNew || entry.openToSpectators) === true;
const joinLabel = (entry: LobbySummary) => {
    if (entry.retained) return joinable(entry) ? "Return" : "Starting";
    if (entry.openToNew) return "Join";
    if (entry.openToSpectators) return "Watch";
    return entry.starting ? "Starting" : isActive(entry) ? "In progress" : "Full";
};
const entries = computed(() => Object.values(lobby.lobbyList));
const emptyDirectory = computed(() => !entries.value.length && !search.value);
const filtered = computed(() =>
    entries.value
        .filter((entry) => (entry.name + " " + entry.ID).toLowerCase().includes(search.value.toLowerCase().trim()))
        .sort((a, b) => (sort.value === "players" ? b.connected - a.connected : sort.value === "round" ? b.currentRound - a.currentRound : a.name.localeCompare(b.name)))
);
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)));
const pageEntries = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

watch([search, sort, pageSize], () => {
    page.value = 1;
});
watch(pages, (count) => {
    page.value = Math.min(page.value, count);
});

function cancelRefresh() {
    const current = request.value;
    if (!current) return;
    window.clearTimeout(current.timeout);
    current.controller.abort();
    request.value = undefined;
}

async function refresh(background: boolean) {
    if (!props.active || loading.value || (background && (document.hidden || !navigator.onLine))) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
        if (request.value?.controller !== controller) return;
        cancelRefresh();
        error.value = "Loading lobbies timed out. Refresh to try again.";
    }, 10_000);
    request.value = { controller, timeout };
    try {
        await lobby.fetchLobbyList(controller.signal);
        if (!controller.signal.aborted) {
            loaded.value = true;
            error.value = "";
        }
    } catch {
        if (!controller.signal.aborted) error.value = "Couldn’t load lobbies. Refresh to try again.";
    } finally {
        window.clearTimeout(timeout);
        if (request.value?.controller === controller) request.value = undefined;
    }
}

onMounted(() => {
    // Count from completion. A fixed interval could start a new poll on the
    // same tick as a timeout, immediately disabling the manual retry button.
    watch([() => props.active, loading], ([active, busy], _, onCleanup) => {
        if (!active || busy) return;
        const timer = window.setTimeout(() => void refresh(true), 5000);
        onCleanup(() => window.clearTimeout(timer));
    });
    watch(
        [() => props.active, () => player.value.ID, () => auth.isAuthenticated],
        ([active, id, authenticated], previous, onCleanup) => {
            if (previous[0] === undefined || previous[1] !== id || previous[2] !== authenticated) {
                lobby.lobbyList = {};
                error.value = "";
                loaded.value = false;
            }
            if (!active) return;
            void refresh(false);
            const resume = () => void refresh(true);
            document.addEventListener("visibilitychange", resume);
            window.addEventListener("online", resume);
            onCleanup(() => {
                document.removeEventListener("visibilitychange", resume);
                window.removeEventListener("online", resume);
                cancelRefresh();
            });
        },
        { immediate: true }
    );
});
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
.directory-tools label {
    min-width: 0;
}
.directory-tools .input,
.directory-pagination .input {
    width: 100%;
    height: 44px;
    padding: 0.35rem 0.5rem;
    border-color: var(--gb-line);
    border-radius: 999px;
    background: #020b14a8;
}
.directory-sort .input {
    padding-left: 0.875rem;
}
.directory-search {
    position: relative;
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
    padding-left: 2.5rem;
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
.directory-button .ui-icon,
.lobby-capacity .ui-icon {
    width: 1.075rem;
    height: 1.075rem;
    flex: none;
}
.directory-button:disabled {
    opacity: 0.72;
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
.directory-empty strong {
    color: var(--gb-text);
    font-size: clamp(1.125rem, 4vw, 1.5rem);
    font-weight: 810;
    letter-spacing: -0.04em;
}
.directory-error {
    color: var(--gb-danger);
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
.empty-map {
    width: 8.5rem;
    margin-bottom: 0.5rem;
    color: var(--gb-accent);
    overflow: visible;
}
.lobby-list {
    margin: 0;
    padding: 0;
    list-style: none;
}
.directory-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(4.5rem, auto);
    align-items: center;
    gap: 1rem;
    padding: 0.875rem 0.75rem;
}
.directory-row + .directory-row {
    border-top: 1px solid #aac3dd2b;
}
.directory-row:focus-within,
.directory-row:hover {
    background: var(--gb-raised);
}
.lobby-title {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.15rem 0.5rem;
}
.lobby-title strong,
.lobby-host {
    overflow-wrap: anywhere;
}
.lobby-title strong {
    font-weight: 750;
    letter-spacing: -0.025em;
}
.lobby-title code {
    color: var(--gb-accent);
    font: 700 0.875rem / 1 var(--gb-font-mono);
    letter-spacing: 0.075em;
}
.lobby-host,
.lobby-details,
.directory-footer {
    color: var(--gb-muted);
    font-size: 0.8125rem;
}
.lobby-details {
    display: grid;
    justify-items: end;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}
.lobby-capacity {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--gb-text);
    font-weight: 650;
}
.lobby-capacity .ui-icon {
    color: var(--gb-accent);
}
.directory-footer,
.directory-pagination {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
}
.directory-footer {
    flex-wrap: wrap;
}
.directory-pagination {
    margin-inline-start: auto;
}
.directory-pagination .input {
    width: auto;
}
.page-previous .ui-icon {
    rotate: 180deg;
}
.directory-button.lobby-join {
    min-width: 5rem;
}
@media (max-width: 700px) {
    .directory-tools {
        grid-template-columns: minmax(0, 1fr) auto 44px;
    }
    .directory-search {
        grid-column: 1 / -2;
    }
    .directory-sort + .refresh-lobbies {
        grid-row: 1;
        grid-column: -2 / -1;
    }
    .create-lobby:not(.scenic-button-primary) {
        grid-column: 2 / -1;
    }
    .directory-empty,
    .directory-error {
        font-size: 0.875rem;
        padding: 0.375rem 0;
    }
    .empty-map {
        width: 7rem;
        margin-bottom: 0.125rem;
    }
    .directory-empty strong {
        font-size: 1.0625rem;
    }
    .no-lobbies .directory-tools {
        gap: 0.5rem;
    }
    .no-lobbies .directory-button {
        padding-inline: 1rem;
        min-height: 48px;
        font-size: 0.9375rem;
    }
    .directory-row {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.2rem 0.42rem;
        padding: 0.625rem 0.25rem;
    }
    .lobby-title strong {
        font-size: 0.9375rem;
    }
    .lobby-details,
    .lobby-host {
        font-size: 0.75rem;
    }
    .lobby-details {
        grid-row: 2;
        display: flex;
        flex-wrap: wrap;
        gap: 0.12rem 0.75rem;
    }
    .lobby-join {
        grid-area: 1 / 2 / span 2;
    }
    .lobby-capacity {
        flex-wrap: wrap;
    }
}
@media (max-width: 420px) {
    .scenic-button.directory-button {
        padding-inline: 0.5rem;
    }
    .no-lobbies .directory-button {
        padding-inline: 0.65rem;
        font-size: 0.875rem;
    }
    .directory-sort .input {
        padding-left: 0.5rem;
    }
    .create-lobby {
        font-size: 0.8125rem;
    }
    .directory-pagination .input {
        padding-inline: 0.25rem;
    }
}
@media (max-width: 359px) {
    .no-lobbies .refresh-lobbies .ui-icon,
    .create-lobby:not(.scenic-button-primary) .ui-icon {
        display: none;
    }
}
@media (max-height: 540px) {
    .empty-map {
        display: none;
    }
    .open-lobbies {
        gap: 0.5rem;
    }
    .directory-empty {
        padding-block: 0.25rem;
    }
    .directory-results {
        min-height: 4rem;
    }
    .no-lobbies .directory-results {
        min-height: 3.75rem;
    }
    .no-lobbies .directory-button {
        min-height: 44px;
    }
    .directory-row {
        padding-block: 0.5rem;
    }
}
@media (min-width: 490px) and (max-width: 700px) and (max-height: 470px) {
    .directory-tools {
        grid-template-columns: minmax(0, 1fr) auto auto auto;
    }
    .directory-search,
    .directory-sort + .refresh-lobbies,
    .create-lobby:not(.scenic-button-primary) {
        grid-area: auto;
    }
}
@media (min-width: 560px) and (max-width: 700px) and (max-height: 470px) {
    .directory-row {
        grid-template-columns: minmax(0, 1fr) auto auto;
        gap: 0.75rem;
    }
    .lobby-details {
        grid-row: auto;
        display: grid;
    }
    .lobby-join {
        grid-area: auto;
    }
}
@media (max-width: 700px), (max-height: 540px) {
    .directory-pagination.single-page {
        display: none;
    }
}
@media (min-width: 490px) and (max-width: 579px) and (max-height: 470px) {
    .create-lobby:not(.scenic-button-primary) > span:last-child {
        @apply sr-only;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .empty-route {
        animation: trace-route 510ms ease-out both;
    }
    .empty-pin {
        animation: drop-pin 320ms 250ms cubic-bezier(0.25, 1.8, 0.5, 1) both;
    }
    .refresh-lobbies .ui-icon {
        transition: transform 230ms;
    }
    .directory-row {
        transition: background-color 140ms;
    }
    .refresh-lobbies:is(:hover, :focus-visible) .ui-icon {
        transform: rotate(65deg);
    }
}
@keyframes trace-route {
    from {
        clip-path: inset(0 100% 0 0);
    }
    to {
        clip-path: inset(0);
    }
}
@keyframes drop-pin {
    from {
        opacity: 0;
        transform: translateY(-14px);
    }
}
</style>
