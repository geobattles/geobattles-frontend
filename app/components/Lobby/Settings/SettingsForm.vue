<template>
    <form
        v-if="draft"
        ref="form"
        novalidate
        class="settings-form"
        :data-edit-layout="editingLayout"
        :class="{ 'settings-searching': editingLayout === 'map', 'settings-edit-landscape': landscape && editingLayout }"
        @keydown.enter="finishInput"
        @submit.prevent
    >
        <div v-if="editingLayout" class="settings-edit-toolbar">
            <span>{{ editingLayout === "map" ? "Map selection" : sections.find((section) => section.id === index?.current)?.label }}</span>
            <UiKeyboardDone @click="finishEditing" />
        </div>
        <SocketConnectionBanner :status="connectionStatus" :round-running="false" />
        <p v-if="(socket.connectionState === 'disconnected' && socket.connectionError) || socket.conflict" class="field-error">
            Connection lost. Close settings to return to recovery options.
        </p>
        <p v-if="!lobby.isPlayerAdmin()" class="notice notice-warn" role="status">The host has changed. Only the current host can save settings.</p>
        <div v-if="loadingCountries" class="catalog-state" role="status">Loading available regions…</div>
        <div v-else-if="!catalog" class="catalog-state">
            <p class="field-error" role="alert">Region settings could not load. Check the connection and make sure the game server is up to date.</p>
            <button class="btn btn-secondary" type="button" @click="loadCatalog">Try again</button>
        </div>
        <fieldset :disabled="editorLocked" class="settings-fields">
            <LobbySettingsIndex ref="index" :sections="sections">
                <template #lobby
                    ><div class="chapter-controls">
                        <LobbySettingsName v-model="draft.name" />
                        <LobbySettingsMaxPlayers v-model="draft.maxPlayers" />
                        <LobbySettingsGameMode v-model="draft.mode" /></div
                ></template>
                <template #rounds
                    ><div class="chapter-controls round-controls">
                        <LobbySettingsTimer v-model="draft.roundTime" />
                        <LobbySettingsRounds v-model="draft.numRounds" /><LobbySettingsAttempts v-model="draft.numAttempt" />
                        <LobbySettingsToggle label="Dynamic lives" description="Carry unused guesses into the next round, with a limited refill." v-model="draft.dynLives" /></div
                ></template>
                <template #map
                    ><LobbySettingsRegionPicker
                        v-if="catalog && !loadingCountries"
                        :disabled="!lobby.isPlayerAdmin() || !socket.isConnected"
                        :model-value="draft.ccList"
                        :catalog="catalog"
                        @update:model-value="selectRegion"
                /></template>
                <template #scoring
                    ><div class="chapter-controls scoring-controls">
                        <template v-if="draft.mode === 1">
                            <LobbySettingsToggle label="Automatic scoring" description="Match the distance curve to the selected region." v-model="automaticScoring" />
                            <template v-if="!automaticScoring"
                                ><LobbySettingsScoreFactor v-model="draft.scoreFactor" />
                                <p class="field-help">Changing the region returns to automatic scoring.</p></template
                            >
                            <details v-if="draft.ccList.length && (!automaticScoring || previewScale !== undefined)" class="score-preview">
                                <summary>Preview base points</summary>
                                <LobbySettingsScoreVisualizer :score-factor="draft.scoreFactor" :score-scale-km="automaticScoring ? previewScale : undefined" />
                            </details>
                        </template>
                        <LobbySettingsToggle
                            class="placement-setting"
                            label="Placement bonus"
                            description="Reward the closest players at the end of each round."
                            v-model="draft.placeBonus"
                        />
                        <fieldset class="boost-controls">
                            <legend class="field-label">Powerups</legend>
                            <LobbySettingsToggle label="Double score" v-model="doubleScore" /><LobbySettingsToggle label="Duel" v-model="duel" />
                        </fieldset></div
                ></template>
            </LobbySettingsIndex>
        </fieldset>
        <p v-if="error" class="field-error" role="alert">{{ error }}</p>
        <footer class="settings-footer">
            <button v-if="invalidOnClose && !pending" class="btn btn-quiet" type="button" aria-label="Discard unsaved settings" @click="emit('close')">Discard</button>
            <button v-else-if="catalog && !loadingCountries && !draft.ccList.length" :disabled="editorLocked" type="button" class="draft-link" @click="index?.open('map')">
                Choose a country <UiIcon name="arrow" />
            </button>
            <span v-else class="draft-status" role="status">
                <span v-if="saved && !dirty" :key="saved" class="settings-saved"><UiIcon name="check" /> {{ savedMessage }}</span>
                <span v-else>{{
                    pending ? "Saving…" : dirty ? "Unsaved changes" : index?.current === "map" && confirmed ? "Saved · " + regionLabel(confirmed.ccList, catalog) : "Saved setup"
                }}</span>
            </span>
            <button v-if="error && dirty && !invalidOnClose" class="draft-link settings-retry" type="button" :disabled="editorLocked" @click="save()">Retry save</button>
            <button v-if="canDiscard" class="btn btn-quiet" type="button" aria-label="Discard unsaved settings" @click="emit('close')">Discard</button>
            <button v-else class="btn settings-done" type="button" @click="requestClose">Done</button>
        </footer>
    </form>
    <p v-else class="notice">Waiting for the lobby settings.</p>
</template>
<script setup lang="ts">
import type { LobbyInfo } from "~/types/appTypes";
import type { SettingsChapter } from "~/components/Lobby/Settings/SettingsIndex.vue";
import { regionLabel, regionScoreScale, sameCountries } from "~/utils/regionScoring";
const emit = defineEmits<{ close: [] }>();
const form = ref<HTMLFormElement | null>(null);
const index = ref<{ open: (id: SettingsChapter) => Promise<void>; current: SettingsChapter } | null>(null);
const { field, visibleHeight, editingHeightLoss, landscape, finishEditing } = useViewportForm(form);
function finishInput(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !["text", "number", "search"].includes(input.type)) return;
    event.preventDefault();
    input.blur();
}
const editingLayout = computed(() => {
    if (!field.value) return undefined;
    const shortLandscape = landscape.value && visibleHeight.value < 250;
    // Some browsers resize both viewports, leaving no height delta on first focus.
    if (!shortLandscape && visibleHeight.value >= 190 && editingHeightLoss.value < 64) return undefined;
    if (field.value?.closest('[data-section="map"]') && (shortLandscape || visibleHeight.value < 340)) return "map";
    return shortLandscape || visibleHeight.value < 300 ? "field" : undefined;
});
let editingScroll: { element: HTMLElement; top: number } | undefined;
watch(editingLayout, async (layout, previous) => {
    if (layout && !previous) {
        const element = field.value?.closest<HTMLElement>("[data-viewport-scroll]");
        if (element) editingScroll = { element, top: element.scrollTop };
    } else if (!layout && editingScroll) {
        const { element, top } = editingScroll;
        editingScroll = undefined;
        await nextTick();
        if (element.isConnected && !editingLayout.value) element.scrollTop = top;
    }
});
const lobby = useLobbyStore();
const socket = useWebSocketStore();
const connectionStatus = useConnectionNotice();
const actions = useLobbySocketActions();
const { catalog, fetchCountryCatalog } = useCountryCatalog();
const draft = ref<LobbyInfo["conf"] | null>(lobby.lobbySettings ? structuredClone(toRaw(lobby.lobbySettings.conf)) : null);
if (draft.value) {
    draft.value.scoringMode ??= "auto";
    draft.value.powerups ??= [false, false];
}
// Compare the wire shorthand for World and its expanded draft as the same selection.
const confirmed = computed(() => lobby.lobbySettings?.conf);
type Settings = LobbyInfo["conf"];
function sameSettings(a: Omit<Settings, "scoreScaleKm">, b: Omit<Settings, "scoreScaleKm">) {
    const world = catalog.value?.countries.map((country) => country.code) ?? [];
    return (
        sameCountries(a.ccList.length ? a.ccList : world, b.ccList.length ? b.ccList : world) &&
        [0, 1].every((i) => Boolean(a.powerups?.[i]) === Boolean(b.powerups?.[i])) &&
        a.name.trim() === b.name.trim() &&
        (a.scoringMode ?? "auto") === (b.scoringMode ?? "auto") &&
        (["mode", "maxPlayers", "numRounds", "roundTime", "numAttempt", "scoreFactor", "dynLives", "placeBonus"] as const).every((key) => a[key] === b[key])
    );
}
const dirty = computed(() => !!draft.value && !!confirmed.value && !sameSettings(draft.value, confirmed.value));
const pending = shallowRef<Omit<Settings, "scoreScaleKm">>();
const saved = ref(0);
const savedMessage = ref("");
const closeAfterSave = ref(false);
const invalidOnClose = shallowRef(false);
let debounce: ReturnType<typeof setTimeout> | undefined;
let acknowledgement: ReturnType<typeof setTimeout> | undefined;
let feedback: ReturnType<typeof setTimeout> | undefined;
const sections = computed<{ id: SettingsChapter; label: string; summary: string; icon: string }[]>(() => {
    const conf = draft.value;
    if (!conf) return [];
    const boosts = conf.powerups.filter(Boolean).length;
    return [
        { id: "lobby", label: "Lobby", icon: "users", summary: `${conf.maxPlayers || "—"} ${conf.maxPlayers === 1 ? "slot" : "slots"} · ${conf.name.trim() || "Name your lobby"}` },
        {
            id: "rounds",
            label: "Rounds",
            icon: "clock",
            summary: `${conf.numRounds || "—"} ${conf.numRounds === 1 ? "round" : "rounds"} · ${conf.roundTime}s · ${conf.numAttempt || "—"} ${conf.numAttempt === 1 ? "guess" : "guesses"}`,
        },
        {
            id: "map",
            label: "Map",
            icon: "globe",
            summary: loadingCountries.value
                ? "Loading regions…"
                : !catalog.value
                  ? "Regions unavailable"
                  : !conf.ccList.length
                    ? "Choose a country"
                    : regionLabel(conf.ccList, catalog.value),
        },
        {
            id: "scoring",
            label: "Scoring & powerups",
            icon: "trophy",
            summary: `${conf.scoringMode === "manual" ? "Manual" : "Auto"} · ${boosts} ${boosts === 1 ? "powerup" : "powerups"}`,
        },
    ];
});
const error = ref("");
const loadingCountries = ref(true);
const editorLocked = computed(() => !lobby.isPlayerAdmin() || !socket.isConnected || loadingCountries.value || !catalog.value);
const canDiscard = computed(() => dirty.value && !pending.value && !invalidOnClose.value && (closeAfterSave.value || !!error.value));
let active = true;
const automaticScoring = computed({
    get: () => draft.value?.scoringMode !== "manual",
    set: (automatic: boolean) => {
        if (!draft.value) return;
        draft.value.scoringMode = automatic ? "auto" : "manual";
        if (!Number.isInteger(draft.value.scoreFactor) || draft.value.scoreFactor < 1) draft.value.scoreFactor = 100;
    },
});
const previewScale = computed(() => {
    if (!catalog.value || !draft.value?.ccList.length) return undefined;
    try {
        return regionScoreScale(draft.value.ccList, catalog.value);
    } catch {
        return undefined;
    }
});
const doubleScore = computed({
    get: () => draft.value?.powerups[0] ?? false,
    set: (value: boolean) => {
        if (draft.value) draft.value.powerups[0] = value;
    },
});
const duel = computed({
    get: () => draft.value?.powerups[1] ?? false,
    set: (value: boolean) => {
        if (draft.value) draft.value.powerups[1] = value;
    },
});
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
        // The dedicated loading/error state has an explicit retry. Never save an unavailable region as World.
    } finally {
        if (active) loadingCountries.value = false;
    }
}
onMounted(() => {
    void loadCatalog();
});
onBeforeUnmount(() => {
    active = false;
    clearTimeout(debounce);
    clearTimeout(acknowledgement);
    clearTimeout(feedback);
});
async function requestClose() {
    clearTimeout(debounce);
    // An empty wire selection means World, but an empty custom draft is invalid.
    const emptySelection = !editorLocked.value && !draft.value?.ccList.length;
    if (!dirty.value && !pending.value && !emptySelection) {
        emit("close");
        return;
    }
    // Hidden chapters stay mounted. Reveal the first field blocking a save
    // before focusing it, and keep the draft open after the correction.
    const invalid = form.value?.querySelector<HTMLInputElement>("input:invalid");
    if ((!editorLocked.value && invalid) || emptySelection) {
        closeAfterSave.value = false;
        invalidOnClose.value = true;
        const chapter = invalid?.closest<HTMLElement>("[data-section]")?.dataset.section;
        const section = sections.value.find(({ id }) => id === chapter);
        await index.value?.open(section?.id ?? "map");
        if (invalid?.isConnected && invalid.type !== "search") invalid.focus();
        return;
    }
    invalidOnClose.value = false;
    closeAfterSave.value = true;
    if (!pending.value && !error.value) save();
}
defineExpose({ requestClose });
function save() {
    const conf = draft.value;
    const data = catalog.value;
    if (!conf || !data || !conf.ccList.length || !dirty.value || pending.value || editorLocked.value) return false;
    if (form.value?.querySelector("input:invalid")) return false;
    const allowed = new Set(data.countries.map((country) => country.code));
    if (!conf.name.trim() || conf.ccList.some((code) => !allowed.has(code))) {
        error.value = "Choose a lobby name and at least one available country.";
        return false;
    }
    const numeric = [conf.roundTime, conf.numRounds, conf.numAttempt, conf.maxPlayers];
    if (conf.mode === 1 && !automaticScoring.value) numeric.push(conf.scoreFactor);
    if (!numeric.every((value) => Number.isInteger(value) && value > 0) || (conf.mode === 1 && !automaticScoring.value && conf.scoreFactor > 500)) {
        error.value = "Use whole positive numbers within the shown limits.";
        return false;
    }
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
        powerups: [doubleScore.value, duel.value],
    };
    // scoreScaleKm belongs to the server. Never send a preview as authoritative configuration.
    error.value = "";
    if (!actions.updateSettings(payload)) {
        error.value = "Could not send settings. Retry when connected.";
        return false;
    }
    pending.value = payload;
    acknowledgement = setTimeout(() => {
        error.value = "The server hasn’t confirmed your settings.";
        pending.value = undefined;
    }, 5000);
    return true;
}
watch(confirmed, (conf, previous) => {
    if (!conf || !pending.value || !sameSettings(pending.value, conf)) return;
    clearTimeout(acknowledgement);
    pending.value = undefined;
    savedMessage.value = conf.roundTime === previous?.roundTime ? "Settings updated" : `Round time updated to ${conf.roundTime} s`;
    saved.value += 1;
    clearTimeout(feedback);
    feedback = setTimeout(() => (saved.value = 0), 1800);
    if (closeAfterSave.value) requestClose();
});
watch(
    [draft, editorLocked, pending],
    () => {
        clearTimeout(debounce);
        if (!dirty.value || editorLocked.value || pending.value || error.value) return;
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
</script>
<style scoped>
.settings-form {
    min-width: 0;
    min-height: 0;
    overflow: auto;
    font-size: 0.85rem;
    scrollbar-width: thin;
}
.settings-fields,
.boost-controls {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
}
.chapter-controls {
    display: grid;
    gap: 0.45rem;
    align-content: start;
    min-width: 0;
}
.boost-controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
    gap: 0.4rem;
}
.boost-controls legend {
    margin: 0.15rem 0 0.2rem;
    color: #b5d2c2;
    font-size: 0.72rem;
    font-weight: 720;
}
.settings-form :deep(.field-help) {
    font-size: 0.72rem;
    color: #a9c7b7;
}
.score-preview {
    border: 1px solid #9be0a52b;
    border-radius: 0.78rem;
    background: #06241ecc;
    overflow: hidden;
}
.score-preview summary {
    display: flex;
    align-items: center;
    min-height: 38px;
    padding: 0.3rem 0.68rem;
    cursor: pointer;
    font-weight: 740;
    color: #d8fda8;
    font-size: 0.78rem;
    list-style: none;
}
.score-preview summary::-webkit-details-marker {
    display: none;
}
.score-preview summary::after {
    content: "+";
    margin-left: auto;
    font-family: var(--gb-font-mono);
}
.score-preview[open] summary::after {
    content: "−";
}
.settings-footer {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    justify-content: space-between;
    min-width: 0;
    min-height: 3.1rem;
    padding: 0.38rem 0.85rem;
    border-top: 1px solid #9be0a52e;
    background: linear-gradient(128deg, #0e3328, #06211c);
}
.settings-retry {
    margin-left: auto;
}
.settings-done {
    min-width: 5.5rem;
    min-height: 38px;
    padding: 0.25rem 1.05rem;
    flex: none;
    margin-inline-start: auto;
    border-color: var(--gb-scenic-action-border);
    border-radius: 999px;
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    font-size: 0.82rem;
    font-weight: 800;
}
.settings-done:hover {
    box-shadow: var(--gb-scenic-action-shadow);
}
.settings-saved {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--gb-accent);
}
@media (prefers-reduced-motion: no-preference) {
    .settings-saved {
        animation: settings-confirmed 230ms ease-out;
    }
    @keyframes settings-confirmed {
        from {
            opacity: 0.35;
            translate: 0 3px;
        }
    }
}
.draft-link {
    display: inline-flex;
    min-width: 44px;
    min-height: 44px;
    gap: 0.25rem;
    align-items: center;
    background: none;
    color: var(--gb-accent);
    padding: 0;
    text-align: start;
    line-height: 1.15;
}
.draft-link:disabled {
    color: var(--gb-muted);
    opacity: 0.6;
}
.draft-status {
    color: var(--gb-muted);
    font-size: 0.71rem;
    line-height: 1.2;
    display: flex;
    gap: 0.4rem;
    align-items: center;
}
.catalog-state,
.settings-form > .field-error,
.settings-form > .notice {
    margin: 0.35rem 0.8rem;
}
@media (orientation: landscape) and (max-height: 540px) {
    .settings-form {
        font-size: 0.78rem;
    }
    .chapter-controls,
    .boost-controls {
        gap: 0.34rem;
    }
    .settings-form :deep(.field-label),
    .settings-form :deep(.region-modes button),
    .settings-form :deep(.continent-options button),
    .score-preview summary,
    .draft-link {
        font-size: 0.74rem;
    }
    .settings-form :deep(.field-help) {
        font-size: 0.68rem;
    }
    .settings-form :deep(.number-input),
    .settings-form :deep(.timer-value),
    .settings-form :deep(.name-setting input) {
        font-size: 0.88rem;
    }
    .settings-footer {
        min-height: 44px;
        padding: 0.28rem 0.72rem;
    }
    .settings-done {
        min-height: 34px;
        padding: 0.2rem 0.95rem;
        font-size: 0.78rem;
    }
}
@media (min-width: 560px) and (orientation: landscape) and (max-height: 540px) {
    .settings-form :deep(.name-setting) {
        grid-template-columns: auto minmax(0, 1fr) 32px;
        column-gap: 0.65rem;
    }
    .settings-form :deep(.name-setting input) {
        grid-column: 2;
    }
    .settings-form :deep(.name-pencil) {
        grid-column: 3;
        grid-row: 1;
    }
}
@media (max-width: 760px), (orientation: landscape) and (max-height: 540px), (orientation: landscape) and (pointer: coarse) and (max-width: 1100px) {
    .settings-form {
        display: flex;
        flex: 1;
        flex-direction: column;
        overflow: hidden;
    }
    .settings-fields {
        display: flex;
        flex: 1;
        min-height: 0;
    }
    .settings-footer {
        flex: none;
        min-height: 44px;
        border-top: 1px solid #9be0a52e;
    }
}
.settings-form[data-edit-layout] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: 100%;
    min-height: 0;
    padding: 0.25rem;
    overflow: hidden;
}
.settings-form.settings-edit-landscape {
    grid-template: minmax(0, 1fr) / minmax(0, 1fr) auto;
}
.settings-edit-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.35rem;
    padding: 0.1rem 0.45rem;
    font-size: 0.8rem;
    font-weight: 700;
}
.settings-edit-landscape .settings-edit-toolbar {
    grid-column: 2;
    grid-row: 1;
    align-self: start;
    flex-direction: column-reverse;
}
.settings-form[data-edit-layout] > :not(.settings-edit-toolbar, .settings-fields),
.settings-form[data-edit-layout] :deep(.folio-index),
.settings-form[data-edit-layout] :deep(.folio-page > .page-heading),
.settings-form[data-edit-layout="field"] .chapter-controls > :not(:focus-within),
.settings-form[data-edit-layout="field"] :deep(.timer-setting .timer-presets) {
    display: none;
}
.settings-form[data-edit-layout] .settings-fields,
.settings-form[data-edit-layout] :deep(.folio) {
    display: flex;
    flex: 1 1 0;
    min-height: 0;
    width: 100%;
}
.settings-form[data-edit-layout] :deep(.folio) {
    flex-direction: column;
    height: auto;
    border: 0;
}
.settings-form[data-edit-layout] :deep(.folio-page) {
    flex: 1 1 0;
}
.settings-form[data-edit-layout] :deep(.folio-leaf) {
    padding: 0.3rem 0.6rem;
}
.first-guess .settings-footer {
    background: var(--gb-surface);
    border-color: var(--gb-menu-border);
}
.first-guess .settings-done {
    min-height: 44px;
    min-width: 6.5rem;
    box-shadow: var(--gb-scenic-action-shadow);
    font-size: 0.9rem;
}
.first-guess .settings-done:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.first-guess .draft-status,
.first-guess .chapter-controls :deep(:is(.name-label, .field-help, legend)) {
    color: var(--gb-muted);
    font-size: 0.8rem;
}
.first-guess .chapter-controls :deep(:is(.name-setting, .check-row)),
.first-guess .score-preview {
    background: var(--gb-menu-panel);
    border-color: var(--gb-menu-border);
    color: var(--gb-text);
    min-height: 44px;
}
.first-guess .chapter-controls :deep(.name-setting:focus-within) {
    border-color: var(--gb-accent);
    box-shadow: 0 0 0 2px #bcfb6433;
}
.first-guess .chapter-controls :deep(.check-row:has(:checked)) {
    border-color: var(--settings-highlight);
    background: var(--gb-raised);
}
.first-guess .chapter-controls :deep(.check-row:has(:disabled)) {
    color: var(--gb-muted);
    background: transparent;
}
.first-guess .chapter-controls > :is(.timer-setting, .number-setting) {
    background: transparent;
    border: 0;
    padding-inline: 0;
}
.first-guess .score-preview summary,
.first-guess .chapter-controls :deep(:is(.timer-presets button, .number-stepper button)) {
    min-height: 44px;
    font-size: 0.85rem;
}
.first-guess .chapter-controls :deep(:is(.number-heading label, .toggle-label, .name-setting input)) {
    color: var(--gb-text);
}
.first-guess .chapter-controls :deep(:is(.number-stepper, .toggle-track, .timer-presets button:not([aria-pressed="true"]))) {
    border-color: var(--gb-line);
    background: var(--gb-bg);
    color: var(--gb-text);
}
.first-guess .chapter-controls :deep(.number-stepper) {
    width: 9.25rem;
    grid-template-columns: 44px minmax(0, 1fr) 44px;
}
.first-guess .chapter-controls :deep(.number-stepper > input.number-input) {
    min-height: 44px;
}
.first-guess .chapter-controls :deep(:is(.name-setting input, .number-input, .number-stepper button)) {
    font-size: 1rem;
}
.first-guess .chapter-controls :deep(:is(.number-stepper button, .name-pencil, .number-bounds)) {
    background: var(--gb-raised);
    color: var(--gb-accent);
}
.first-guess .chapter-controls :deep(.number-bounds) {
    color: var(--gb-muted);
    font-size: 0.72rem;
}
.first-guess .chapter-controls :deep(.number-bounds[role="alert"]) {
    color: var(--gb-danger);
    background: transparent;
    padding-inline: 0;
}
.first-guess .chapter-controls :deep(:is(.timer-presets button:not([aria-pressed="true"]), .number-stepper button):enabled:hover) {
    background: var(--gb-line);
    color: var(--gb-text);
}
.first-guess .chapter-controls :deep(.toggle-track > span) {
    background: var(--gb-muted);
}
.first-guess .chapter-controls :deep(input:checked + .toggle-track) {
    background: var(--gb-accent);
    border-color: var(--gb-accent);
}
.first-guess .chapter-controls :deep(input:checked + .toggle-track > span) {
    background: var(--gb-bg);
}
@media (min-height: 541px) {
    .first-guess .settings-footer {
        padding: 0.75rem 1rem;
    }
    .first-guess .settings-form:not([data-edit-layout]) .chapter-controls {
        gap: 0.8rem;
        padding-block: 0.55rem;
    }
    .first-guess .chapter-controls :deep(:is(.check-row, .number-heading label, .toggle-label)) {
        font-size: 0.9rem;
    }
}
@media (max-width: 559px), (max-width: 760px) and (orientation: portrait) {
    .settings-form:not([data-edit-layout]) {
        padding-top: var(--settings-bar);
    }
    .first-guess .settings-footer {
        padding: 0.35rem 0.625rem;
    }
    .chapter-controls :deep(.timer-presets) {
        max-width: none;
    }
    .settings-form > .connection-announcement:has(.connection-strip) {
        padding: 0.35rem 0.625rem 0;
    }
    .score-preview :deep(.score-examples) {
        padding: 0 0.68rem 0.5rem;
    }
    .score-preview :deep(dl) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
@media (max-width: 760px) and (max-height: 600px), (orientation: landscape) and (max-height: 540px) {
    .first-guess .settings-form:not([data-edit-layout]) .chapter-controls {
        gap: 0.55rem;
        padding-block: 0;
    }
    .first-guess .chapter-controls > :is(.timer-setting, .number-setting) {
        padding-block: 0.1rem;
    }
    .first-guess .chapter-controls :deep(.number-heading label) {
        font-size: 0.8125rem;
    }
}
/* Short landscape: the footer closes the dialog's rail and messages stay beside it. */
@media (min-width: 560px) and (orientation: landscape) and (max-height: 540px) {
    .settings-form:not([data-edit-layout]) {
        padding-inline-start: var(--settings-rail);
    }
    .settings-form:not([data-edit-layout]) .settings-footer {
        position: absolute;
        inset: auto auto 0 0;
        width: var(--settings-rail);
        height: var(--settings-rail-foot);
        flex-wrap: wrap;
        align-content: flex-end;
        gap: 0.2rem 0.375rem;
        padding: 0 0.5rem 0.375rem;
        border-top: 0;
        border-right: 1px solid var(--gb-menu-border);
        background: var(--gb-menu-panel);
    }
    .settings-form:not([data-edit-layout]) .settings-footer > * {
        flex: 1 1 0;
        min-width: 0;
        margin-inline: 0;
        padding-inline: 0.35rem;
    }
    .settings-form:not([data-edit-layout]) .settings-footer > .draft-status {
        flex-basis: 100%;
        font-size: 0.72rem;
        line-height: 1.15;
    }
    .settings-form:not([data-edit-layout]) .settings-footer > .draft-link {
        justify-content: center;
    }
    /* The country prompt takes the status line, above Done. */
    .settings-form:not([data-edit-layout]) .settings-footer > .draft-link:first-child {
        flex-basis: 100%;
        min-height: 1.75rem;
        white-space: nowrap;
    }
    .settings-form:not([data-edit-layout]) .settings-footer > .settings-retry {
        flex: none;
        padding-inline: 0;
        white-space: nowrap;
    }
    .settings-saved {
        gap: 0.25rem;
    }
    .settings-form > .connection-announcement:has(.connection-strip) {
        padding: 0.35rem 0.625rem 0;
    }
}
/* Roomier phones spread the controls instead of leaving the lower half empty. */
@media (min-width: 560px) and (orientation: landscape) and (min-height: 370px) and (max-height: 540px) {
    .first-guess .settings-form:not([data-edit-layout]) .chapter-controls {
        gap: 0.9rem;
        padding-block: 0.25rem;
    }
    .first-guess .settings-form:not([data-edit-layout]) .boost-controls {
        gap: 0.6rem;
    }
    .first-guess .chapter-controls :deep(:is(.name-setting, .check-row)) {
        min-height: 56px;
    }
}
/* The chapter container only exists while the dialog uses its rail. */
@container chapter (min-width: 0px) {
    .settings-form:not([data-edit-layout]) .round-controls {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        column-gap: 0.75rem;
    }
    .score-preview :deep(.score-examples) {
        padding: 0 0.68rem 0.5rem;
    }
    .round-controls > .timer-setting,
    .round-controls > .toggle-setting {
        grid-column: 1 / -1;
    }
}
@container chapter (max-width: 639px) {
    .settings-form:not([data-edit-layout]) .round-controls > .number-setting {
        flex-flow: column;
        align-items: stretch;
    }
    .settings-form:not([data-edit-layout]) .round-controls > .number-setting :deep(.number-heading) {
        flex: none;
    }
    .settings-form:not([data-edit-layout]) .round-controls > .number-setting :deep(.number-stepper) {
        width: 100%;
    }
}
@container chapter (min-width: 480px) {
    .settings-form:not([data-edit-layout]) .round-controls > .timer-setting {
        grid-template-columns: 1fr 0.8fr;
        align-items: center;
        gap: 0.75rem;
    }
    /* Scoring rules on the left, bonuses on the right, each read top to bottom. */
    .settings-form:not([data-edit-layout]) .scoring-controls {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-template-rows: repeat(4, auto) 1fr;
    }
    .scoring-controls > * {
        grid-column: 1;
    }
    .scoring-controls > .placement-setting {
        grid-area: 1 / 2;
    }
    .scoring-controls > .boost-controls {
        grid-area: 2 / 2 / -1;
        grid-template-columns: minmax(0, 1fr);
        align-self: start;
    }
}
</style>
