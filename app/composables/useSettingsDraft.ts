import type { LobbyInfo } from "~/types/appTypes";
import { regionScoreScale, sameCountries } from "~/utils/regionScoring";

type Settings = LobbyInfo["conf"];
type SettingsPayload = Omit<Settings, "scoreScaleKm">;

interface SettingsDraftOptions {
    /** The first field the browser rejects, including fields of hidden sections. */
    invalidField: () => HTMLInputElement | null;
    /** Shows what blocks closing: the rejected field, or an empty country selection. */
    reveal: (field: HTMLInputElement | null) => void | Promise<void>;
    close: () => void;
}

// Edits a copy of the lobby settings: saves after a pause, waits for the server to
// confirm, and keeps the editor open while something is unsaved.
export function useSettingsDraft({ invalidField, reveal, close }: SettingsDraftOptions) {
    const lobby = useLobbyStore();
    const socket = useWebSocketStore();
    const actions = useLobbySocketActions();
    const { catalog, fetchCountryCatalog } = useCountryCatalog();

    const draft = ref<Settings | null>(lobby.lobbySettings ? structuredClone(toRaw(lobby.lobbySettings.conf)) : null);
    if (draft.value) {
        draft.value.scoringMode ??= "auto";
        draft.value.powerups ??= [false, false];
    }
    const confirmed = computed(() => lobby.lobbySettings?.conf);
    const dirty = computed(() => !!draft.value && !!confirmed.value && !sameSettings(draft.value, confirmed.value));
    const pending = shallowRef<SettingsPayload>();
    const error = ref("");
    const saved = ref(0);
    const savedMessage = ref("");
    const closeAfterSave = ref(false);
    const invalidOnClose = shallowRef(false);
    const loadingCountries = ref(true);
    const locked = computed(() => !lobby.isPlayerAdmin() || !socket.isConnected || loadingCountries.value || !catalog.value);
    const canDiscard = computed(() => dirty.value && !pending.value && !invalidOnClose.value && (closeAfterSave.value || !!error.value));
    const previewScale = computed(() => {
        if (!catalog.value || !draft.value?.ccList.length) return undefined;
        try {
            return regionScoreScale(draft.value.ccList, catalog.value);
        } catch {
            return undefined;
        }
    });

    let debounce: ReturnType<typeof setTimeout> | undefined;
    let acknowledgement: ReturnType<typeof setTimeout> | undefined;
    let feedback: ReturnType<typeof setTimeout> | undefined;
    let active = true;

    function sameSettings(a: SettingsPayload, b: SettingsPayload) {
        // World is an empty list on the wire and every country in the draft.
        const world = catalog.value?.countries.map((country) => country.code) ?? [];
        return (
            sameCountries(a.ccList.length ? a.ccList : world, b.ccList.length ? b.ccList : world) &&
            [0, 1].every((i) => Boolean(a.powerups?.[i]) === Boolean(b.powerups?.[i])) &&
            a.name.trim() === b.name.trim() &&
            (a.scoringMode ?? "auto") === (b.scoringMode ?? "auto") &&
            (["mode", "maxPlayers", "numRounds", "roundTime", "numAttempt", "scoreFactor", "dynLives", "placeBonus"] as const).every((key) => a[key] === b[key])
        );
    }

    function selectRegion(codes: string[]) {
        if (!draft.value) return;
        if (!sameCountries(draft.value.ccList, codes)) draft.value.scoringMode = "auto";
        draft.value.ccList = [...codes];
        error.value = "";
    }

    async function loadCatalog() {
        loadingCountries.value = true;
        try {
            const data = await fetchCountryCatalog();
            if (active && draft.value && !draft.value.ccList.length) draft.value.ccList = data.countries.map((country) => country.code);
        } catch {
            // The form shows a retry. Never save an unavailable region as World.
        } finally {
            if (active) loadingCountries.value = false;
        }
    }

    function save() {
        const conf = draft.value;
        const data = catalog.value;
        if (!conf || !data || !conf.ccList.length || !dirty.value || pending.value || locked.value) return;
        if (invalidField()) return;
        const allowed = new Set(data.countries.map((country) => country.code));
        if (!conf.name.trim() || conf.ccList.some((code) => !allowed.has(code))) {
            error.value = "Choose a lobby name and at least one available country.";
            return;
        }
        const manualScoring = conf.mode === 1 && conf.scoringMode === "manual";
        const numeric = [conf.roundTime, conf.numRounds, conf.numAttempt, conf.maxPlayers];
        if (manualScoring) numeric.push(conf.scoreFactor);
        if (!numeric.every((value) => Number.isInteger(value) && value > 0) || (manualScoring && conf.scoreFactor > 500)) {
            error.value = "Use whole positive numbers within the shown limits.";
            return;
        }
        // scoreScaleKm belongs to the server. Never send a preview as authoritative configuration.
        const payload = {
            name: conf.name.trim(),
            mode: conf.mode,
            maxPlayers: conf.maxPlayers,
            numAttempt: conf.numAttempt,
            numRounds: conf.numRounds,
            roundTime: conf.roundTime,
            scoreFactor: conf.mode === 1 ? conf.scoreFactor : 0,
            scoringMode: conf.scoringMode,
            ccList: sameCountries(conf.ccList, [...allowed]) ? [] : [...new Set(conf.ccList)],
            dynLives: conf.dynLives,
            placeBonus: conf.placeBonus,
            powerups: [conf.powerups[0] ?? false, conf.powerups[1] ?? false],
        };
        error.value = "";
        if (!actions.updateSettings(payload)) {
            error.value = "Could not send settings. Retry when connected.";
            return;
        }
        pending.value = payload;
        acknowledgement = setTimeout(() => {
            error.value = "The server hasn’t confirmed your settings.";
            pending.value = undefined;
        }, 5000);
    }

    async function requestClose() {
        clearTimeout(debounce);
        // An empty wire selection means World, but an empty custom draft is invalid.
        const emptySelection = !locked.value && !draft.value?.ccList.length;
        if (!dirty.value && !pending.value && !emptySelection) {
            close();
            return;
        }
        const invalid = invalidField();
        if ((!locked.value && invalid) || emptySelection) {
            closeAfterSave.value = false;
            invalidOnClose.value = true;
            await reveal(invalid);
            return;
        }
        invalidOnClose.value = false;
        closeAfterSave.value = true;
        if (!pending.value && !error.value) save();
    }

    watch(confirmed, (conf, previous) => {
        if (!conf || !pending.value || !sameSettings(pending.value, conf)) return;
        clearTimeout(acknowledgement);
        pending.value = undefined;
        savedMessage.value = conf.roundTime === previous?.roundTime ? "Settings updated" : `Round time updated to ${conf.roundTime} s`;
        saved.value += 1;
        clearTimeout(feedback);
        feedback = setTimeout(() => (saved.value = 0), 1800);
        if (closeAfterSave.value) void requestClose();
    });
    watch(
        [draft, locked, pending],
        () => {
            clearTimeout(debounce);
            if (!dirty.value || locked.value || pending.value || error.value) return;
            debounce = setTimeout(save, 350);
        },
        { deep: true }
    );
    watch(
        draft,
        () => {
            error.value = "";
            invalidOnClose.value = false;
            closeAfterSave.value = false;
        },
        { deep: true, flush: "sync" }
    );
    onMounted(() => void loadCatalog());
    onBeforeUnmount(() => {
        active = false;
        clearTimeout(debounce);
        clearTimeout(acknowledgement);
        clearTimeout(feedback);
    });

    return {
        draft,
        confirmed,
        catalog,
        loadingCountries,
        locked,
        dirty,
        pending,
        error,
        saved,
        savedMessage,
        invalidOnClose,
        canDiscard,
        previewScale,
        selectRegion,
        loadCatalog,
        save,
        requestClose,
    };
}
