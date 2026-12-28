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
                v-if="!emptyDirectory"
                type="button"
                class="scenic-button directory-button directory-sort"
                :class="{ active: filters || filter !== 'all' || sort !== 'name' }"
                aria-label="Filter and sort lobbies"
                :aria-expanded="filters"
                @click="filters = !filters"
            >
                <UiIcon name="settings" />
            </button>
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
                aria-label="Create lobby"
                :class="{ 'scenic-button-primary': emptyDirectory }"
                type="button"
                :disabled="!!working"
                :aria-busy="working === 'create'"
                @click="emit('create')"
            >
                <span v-if="working === 'create'" class="spinner" aria-hidden="true" /><UiIcon v-else name="plus" /><span>Create<span class="create-suffix"> lobby</span></span>
            </button>
        </div>
        <div v-if="filters && !emptyDirectory" class="directory-filters">
            <label
                >Show<select class="input" v-model="filter">
                    <option value="all">All games</option>
                    <option value="play">Can play</option>
                    <option value="watch">Can watch</option>
                </select></label
            >
            <label
                >Sort by<select class="input" v-model="sort">
                    <option value="name">Name</option>
                    <option value="players">Players</option>
                    <option value="round">Round</option>
                </select></label
            >
        </div>
        <div ref="listBody" class="directory-body">
            <div class="directory-results" :aria-busy="loading">
                <p v-if="error || actionError" class="directory-error" role="alert">{{ actionError || error }}</p>
                <p v-if="!loaded && !error" class="directory-empty" role="status">Loading lobbies…</p>
                <p v-else-if="loaded && !filtered.length && !error && !emptyDirectory" class="directory-empty" role="status">
                    No matching lobbies. Try a different search or filter.
                </p>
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
                        <div class="region-thumb" aria-hidden="true">
                            <SettingsFlags v-if="entry.ccList?.length === 1" :codes="entry.ccList" />
                            <img v-else-if="entry.art" :src="entry.art" alt="" />
                            <UiIcon v-else name="map" />
                        </div>
                        <div class="lobby-identity">
                            <div class="lobby-title">
                                <strong :title="entry.name">{{ entry.name }}</strong
                                ><code>{{ entry.ID }}</code>
                            </div>
                            <div class="lobby-meta">
                                <span v-if="entry.region">{{ entry.region }} · </span
                                >{{ isActive(entry) ? "Round " + entry.currentRound + "/" + entry.numRounds : entry.numRounds + (entry.numRounds === 1 ? " round" : " rounds")
                                }}<span v-if="entry.roundTime"> · {{ entry.roundTime }}s</span>
                            </div>
                        </div>
                        <div class="lobby-details">
                            <span class="room-state" :class="{ live: isActive(entry) }">{{
                                entry.starting ? "Starting" : entry.phase === "FINISHED" ? "Rematch" : isActive(entry) ? "Live" : "Waiting"
                            }}</span>
                            <span class="lobby-capacity"
                                ><span class="avatars" aria-hidden="true"
                                    ><i v-for="(avatar, i) in entry.avatars" :key="i" :style="{ backgroundColor: avatar.color }">{{ avatar.initial }}</i></span
                                ><span class="sr-only">Connected players</span>{{ entry.connected }}/{{ entry.maxPlayers
                                }}<small v-if="entry.occupied > entry.connected">+{{ entry.occupied - entry.connected }} reserved</small></span
                            >
                        </div>
                        <button
                            class="scenic-button directory-button lobby-join"
                            :class="{ 'scenic-button-primary': priority(entry) === 0 }"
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
    </div>
</template>

<script setup lang="ts">
import SettingsFlags from "~/components/Lobby/Settings/RegionFlags.vue";
import { countryDisplayName } from "~/utils/countryDisplayName";
import { regionLabel, sameCountries } from "~/utils/regionScoring";
import { continentArtwork } from "~/utils/regionArtwork";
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
const filters = ref(false);
const filter = ref("all");
const { catalog, fetchCountryCatalog } = useCountryCatalog();
const { getFlag } = useCountryFlags();
onMounted(() => {
    void fetchCountryCatalog().catch(() => {});
});
const sort = ref("name");
const page = ref(1);
const listBody = ref<HTMLElement>();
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
const priority = (entry: LobbySummary) => (!joinable(entry) ? 2 : (entry.retained ? entry.spectating : !entry.openToNew) ? 1 : 0);
const entries = computed(() =>
    Object.values(lobby.lobbyList).map((entry) => {
        const codes = entry.ccList;
        const region = !codes ? "" : codes.length === 1 ? countryDisplayName(codes[0]!, getFlag(codes[0]!)?.name) : regionLabel(codes, catalog.value);
        const continent = codes && catalog.value?.continents.find((c) => sameCountries(codes, c.codes));
        return { ...entry, region, art: continent ? continentArtwork[continent.id] : region === "Whole world" ? "/images/orbit-day.webp" : undefined };
    })
);
const emptyDirectory = computed(() => !entries.value.length && !search.value);
const filtered = computed(() =>
    entries.value
        .filter((entry) => filter.value === "all" || priority(entry) === (filter.value === "play" ? 0 : 1))
        .filter((entry) => (entry.name + " " + entry.ID + " " + entry.region).toLowerCase().includes(search.value.toLowerCase().trim()))
        .sort(
            (a, b) =>
                priority(a) - priority(b) ||
                (sort.value === "players" ? b.connected - a.connected : sort.value === "round" ? b.currentRound - a.currentRound : a.name.localeCompare(b.name))
        )
);
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)));
const pageEntries = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

watch([search, filter, sort, pageSize], () => {
    page.value = 1;
});
watch(page, () => listBody.value?.scrollTo({ top: 0 }), { flush: "post" });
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
.directory-sort.active {
    color: var(--gb-accent);
    border-color: currentColor;
}
.directory-filters,
.directory-filters label {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
    font-size: 0.8rem;
    white-space: nowrap;
}
.directory-filters label {
    flex: 1;
}
.directory-filters select {
    min-width: 0;
    height: 44px;
    font-size: 0.85rem;
    padding: 0.25rem;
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
    grid-template-columns: 48px minmax(0, 1fr) auto 5.5rem;
    align-items: center;
    gap: 14px;
    padding: 16px 6px;
}
.directory-row + .directory-row {
    border-top: 1px solid #aac3dd2b;
}
.directory-row:is(:hover, :focus-within) {
    background: #81caff09;
}
.region-thumb {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 14px;
    background: #1a3246;
    color: #94dafa;
    overflow: hidden;
}
.region-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.lobby-title,
.lobby-details,
.lobby-capacity,
.room-state,
.avatars {
    display: flex;
    align-items: center;
    gap: 0.45rem;
}
.lobby-title strong {
    font-weight: 800;
    letter-spacing: -0.03em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.lobby-title code {
    font: 600 0.75rem var(--gb-font-mono);
    color: var(--gb-muted);
    letter-spacing: 0.04em;
}
.lobby-meta,
.directory-footer,
.lobby-details {
    font-size: 0.8rem;
    color: var(--gb-muted);
    font-weight: 600;
}
.lobby-meta {
    margin-top: 3px;
}
.lobby-details {
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
}
.room-state {
    gap: 6px;
    color: var(--gb-accent);
    font-size: 0.72rem;
    font-weight: 750;
}
.room-state.live {
    color: #7edcff;
}
.room-state:before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 100%;
    background: currentColor;
    box-shadow: 0 0 8px currentColor;
}
.lobby-capacity {
    font-variant-numeric: tabular-nums;
    color: var(--gb-text);
    font-weight: 700;
}
.avatars {
    gap: 0;
}
.avatars:empty {
    display: none;
}
.avatars i {
    display: grid;
    place-items: center;
    border: 2px solid #081926;
    border-radius: 50%;
    width: 24px;
    height: 24px;
    color: #071420;
    font-weight: 850;
    font-size: 11px;
    font-style: normal;
    text-transform: uppercase;
}
.avatars i + i {
    margin-left: -6px;
}
.directory-body {
    display: contents;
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
.directory-pagination.single-page {
    display: none;
}
@media (max-width: 799px), (orientation: landscape) and (max-height: 540px) {
    .directory-filters select,
    .directory-pagination .input {
        font-size: 1rem;
    }
    .open-lobbies:not(.no-lobbies) .create-lobby {
        color: var(--gb-accent);
        border-color: currentColor;
        background: #bcfb6417;
    }
}
@media (max-width: 620px) {
    .open-lobbies {
        gap: 0.5rem;
    }
    .avatars {
        display: none;
    }
    .no-lobbies .directory-button {
        padding-inline: 0.65rem;
        font-size: 0.875rem;
    }

    .directory-row {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 2px 8px;
        padding: 6px 0;
        line-height: 1.3;
    }
    .region-thumb {
        display: none;
    }
    .lobby-details {
        grid-column: 1;
        flex-direction: row;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }
    .lobby-join {
        grid-area: 1/2/3/3;
    }
    .directory-button.lobby-join {
        min-width: 4.55rem;
        font-size: 0.815rem;
        padding-inline: 0.6rem;
        max-width: 5.25rem;
        white-space: normal;
    }
    .lobby-title strong {
        font-size: 0.94rem;
    }
    .lobby-title code,
    .lobby-meta,
    .lobby-details {
        font-size: 0.745rem;
    }
    .directory-tools {
        gap: 5px;
    }
    .directory-tools .directory-button:not(.scenic-button-primary) {
        padding-inline: 0.5rem;
    }
    .open-lobbies:not(.no-lobbies) .create-suffix {
        display: none;
    }
    .open-lobbies:not(.no-lobbies) .create-lobby {
        font-size: 0.8125rem;
        gap: 0.2rem;
    }
    @media (max-width: 359px) {
        .open-lobbies:not(.no-lobbies) .create-lobby > span:last-child {
            display: none;
        }
    }
    .directory-filters label {
        display: grid;
        gap: 2px;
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
@media (min-width: 380px) and (max-width: 620px) {
    .directory-row {
        grid-template-columns: 34px minmax(0, 1fr) auto;
    }
    .region-thumb {
        display: grid;
        align-self: start;
        grid-row: 1;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        margin-top: 3px;
    }
    .region-thumb :deep(.region-flags) {
        transform: scale(0.8);
    }
    .lobby-details {
        grid-column: 2;
    }
    .lobby-join {
        grid-area: 1/3/3/4;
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
@media (orientation: landscape) and (max-height: 540px) {
    .empty-map {
        display: none;
    }
    .directory-row {
        grid-template-columns: 40px minmax(0, 1fr) auto 5.5rem;
        padding-block: 4px;
    }
    .region-thumb {
        width: 40px;
        height: 40px;
        border-radius: 12px;
    }
    .lobby-meta {
        margin-top: 0;
    }
    .lobby-details {
        gap: 0;
    }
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
    .directory-footer:has(.single-page) {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }
}
/* Landscape phones under the narrow breakpoint still have room for one line per lobby. */
@media (orientation: landscape) and (max-height: 540px) and (min-width: 560px) and (max-width: 620px) {
    .directory-row {
        grid-template-columns: 34px minmax(0, 1fr) auto auto;
        gap: 8px;
        padding: 4px 0;
    }
    .region-thumb {
        display: grid;
        grid-area: auto;
        align-self: center;
        width: 34px;
        height: 34px;
        margin: 0;
    }
    .lobby-details {
        grid-column: auto;
        flex-direction: column;
        align-items: flex-end;
        gap: 0;
    }
    .lobby-join {
        grid-area: auto;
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
