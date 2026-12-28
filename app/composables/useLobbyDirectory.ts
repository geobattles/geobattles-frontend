import type { LobbySummary } from "~/types/appTypes";
import { continentArtwork } from "~/utils/regionArtwork";

export type DirectoryFilter = "all" | "play" | "watch";
export type DirectorySort = "name" | "players" | "round";
/** A listed lobby with everything the row shows about it. */
export interface DirectoryEntry extends LobbySummary {
    region: string;
    art?: string;
    live: boolean;
    access: "play" | "watch" | "closed";
    action: string;
}

const pollDelay = 5000;
const requestTimeout = 10_000;

const isLive = (entry: LobbySummary) => entry.phase === "PLAYING" || entry.phase === "MID-ROUND";
const isJoinable = (entry: LobbySummary) => (entry.retained ? !entry.starting || entry.spectating : entry.openToNew || entry.openToSpectators) === true;
function actionLabel(entry: LobbySummary) {
    if (entry.retained) return isJoinable(entry) ? "Return" : "Starting";
    if (entry.openToNew) return "Join";
    if (entry.openToSpectators) return "Watch";
    return entry.starting ? "Starting" : isLive(entry) ? "In progress" : "Full";
}
const access = (entry: LobbySummary): DirectoryEntry["access"] => (!isJoinable(entry) ? "closed" : (entry.retained ? entry.spectating : !entry.openToNew) ? "watch" : "play");
const accessOrder = { play: 0, watch: 1, closed: 2 };

// The open-lobby list: polling while the panel is active, then search, filter, order and pages.
export function useLobbyDirectory(active: () => boolean) {
    const lobby = useLobbyStore();
    const player = usePlayerInfo();
    const auth = useAuthStore();
    const { catalog, fetchCountryCatalog } = useCountryCatalog();
    const { getFlag } = useCountryFlags();

    const request = shallowRef<{ controller: AbortController; timeout: number }>();
    const loading = computed(() => !!request.value);
    const loaded = ref(false);
    const error = ref("");
    const search = ref("");
    const filter = ref<DirectoryFilter>("all");
    const sort = ref<DirectorySort>("name");
    const page = ref(1);
    const pageSize = ref(10);

    const entries = computed(() =>
        Object.values(lobby.lobbyList).map((entry): DirectoryEntry => {
            const codes = entry.ccList;
            const region = !codes ? "" : codes.length === 1 ? countryDisplayName(codes[0]!, getFlag(codes[0]!)?.name) : regionLabel(codes, catalog.value);
            const continent = codes && catalog.value?.continents.find((c) => sameCountries(codes, c.codes));
            return {
                ...entry,
                region,
                art: continent ? continentArtwork[continent.id] : region === "Whole world" ? "/images/orbit-day.webp" : undefined,
                live: isLive(entry),
                access: access(entry),
                action: actionLabel(entry),
            };
        })
    );
    const empty = computed(() => !entries.value.length && !search.value);
    const filtered = computed(() =>
        entries.value
            .filter((entry) => filter.value === "all" || entry.access === filter.value)
            .filter((entry) => (entry.name + " " + entry.ID + " " + entry.region).toLowerCase().includes(search.value.toLowerCase().trim()))
            .sort(
                (a, b) =>
                    accessOrder[a.access] - accessOrder[b.access] ||
                    (sort.value === "players" ? b.connected - a.connected : sort.value === "round" ? b.currentRound - a.currentRound : a.name.localeCompare(b.name))
            )
    );
    const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)));
    const pageEntries = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
    watch([search, filter, sort, pageSize], () => {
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

    async function load(background: boolean) {
        if (!active() || loading.value || (background && (document.hidden || !navigator.onLine))) return;
        const controller = new AbortController();
        const timeout = window.setTimeout(() => {
            if (request.value?.controller !== controller) return;
            cancelRefresh();
            error.value = "Loading lobbies timed out. Refresh to try again.";
        }, requestTimeout);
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
        void fetchCountryCatalog().catch(() => {});
        // Count from completion. A fixed interval could start a new poll on the
        // same tick as a timeout, immediately disabling the manual retry button.
        watch([active, loading], ([isActive, busy], _, onCleanup) => {
            if (!isActive || busy) return;
            const timer = window.setTimeout(() => void load(true), pollDelay);
            onCleanup(() => window.clearTimeout(timer));
        });
        watch(
            [active, () => player.value.ID, () => auth.isAuthenticated],
            ([isActive, id, authenticated], previous, onCleanup) => {
                if (previous[0] === undefined || previous[1] !== id || previous[2] !== authenticated) {
                    lobby.lobbyList = {};
                    error.value = "";
                    loaded.value = false;
                }
                if (!isActive) return;
                void load(false);
                const resume = () => void load(true);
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

    return { loading, loaded, error, empty, search, filter, sort, page, pages, pageSize, filtered, pageEntries, refresh: () => load(false) };
}
