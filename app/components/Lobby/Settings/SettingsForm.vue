<template>
    <form
        v-if="draft"
        ref="form"
        novalidate
        class="settings-form"
        :class="{ 'is-landscape': landscape }"
        :data-edit-layout="editLayout"
        @keydown.enter="finishInput"
        @submit.prevent
    >
        <div v-if="editLayout" class="settings-edit-toolbar">
            <span>{{ editLayout === "map" ? "Map selection" : sections.find((section) => section.id === index?.current)?.label }}</span>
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
        <fieldset :disabled="locked" class="settings-fields">
            <LobbySettingsIndex ref="index" :sections="sections">
                <template #lobby>
                    <div class="chapter-controls">
                        <LobbySettingsName v-model="draft.name" />
                        <LobbySettingsNumberStepper v-model="draft.maxPlayers" input-id="lobby-max-players" label="Max players" :min="1" :max="12" />
                        <LobbySettingsGameMode v-model="draft.mode" />
                    </div>
                </template>
                <template #rounds>
                    <div class="chapter-controls round-controls">
                        <LobbySettingsTimer v-model="draft.roundTime" />
                        <LobbySettingsNumberStepper v-model="draft.numRounds" input-id="lobby-rounds" label="Rounds" :min="1" :max="10" :stacked="!editLayout" />
                        <LobbySettingsNumberStepper v-model="draft.numAttempt" input-id="lobby-attempts" label="Guesses per round" :min="1" :max="5" :stacked="!editLayout" />
                        <LobbySettingsToggle v-model="draft.dynLives" label="Dynamic lives" description="Carry unused guesses into the next round, with a limited refill." />
                    </div>
                </template>
                <template #map>
                    <LobbySettingsRegionPicker
                        v-if="catalog && !loadingCountries"
                        :disabled="!lobby.isPlayerAdmin() || !socket.isConnected"
                        :model-value="draft.ccList"
                        :catalog="catalog"
                        @update:model-value="selectRegion"
                    />
                </template>
                <template #scoring>
                    <LobbySettingsScoringSection
                        v-model:automatic="automaticScoring"
                        v-model:score-factor="draft.scoreFactor"
                        v-model:place-bonus="draft.placeBonus"
                        v-model:powerups="draft.powerups"
                        class="chapter-controls"
                        :battle-royale="draft.mode === 1"
                        :has-region="draft.ccList.length > 0"
                        :score-scale-km="previewScale"
                    />
                </template>
            </LobbySettingsIndex>
        </fieldset>
        <p v-if="error" class="field-error" role="alert">{{ error }}</p>
        <LobbySettingsFooter
            :status="status"
            :saved="dirty ? 0 : saved"
            :saved-message="savedMessage"
            :invalid="invalidOnClose && !pending"
            :needs-region="!!catalog && !loadingCountries && !draft.ccList.length"
            :can-retry="!!error && dirty && !invalidOnClose"
            :can-discard="canDiscard"
            :disabled="locked"
            @choose-region="index?.open('map')"
            @retry="save"
            @discard="emit('close')"
            @done="requestClose"
        />
    </form>
    <p v-else class="notice waiting-notice">Waiting for the lobby settings.</p>
</template>

<script setup lang="ts">
import type { SettingsChapter, SettingsSection } from "~/components/Lobby/Settings/SettingsIndex.vue";
import { regionLabel } from "~/utils/regionScoring";

const emit = defineEmits<{ close: [] }>();
const form = useTemplateRef<HTMLFormElement>("form");
const index = useTemplateRef<{ open: (id: SettingsChapter) => Promise<void>; current: SettingsChapter }>("index");
const lobby = useLobbyStore();
const socket = useWebSocketStore();
const connectionStatus = useConnectionNotice();
const { layout: editLayout, landscape, finishEditing } = useSettingsEditing(form);
const {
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
} = useSettingsDraft({
    invalidField: () => form.value?.querySelector<HTMLInputElement>("input:invalid") ?? null,
    async reveal(field) {
        // Hidden sections stay mounted. Open the one holding the field before focusing it.
        const chapter = field?.closest<HTMLElement>("[data-section]")?.dataset.section;
        await index.value?.open(sections.value.find(({ id }) => id === chapter)?.id ?? "map");
        if (field?.isConnected && field.type !== "search") field.focus();
    },
    close: () => emit("close"),
});
defineExpose({ requestClose });

const automaticScoring = computed({
    get: () => draft.value?.scoringMode !== "manual",
    set: (automatic: boolean) => {
        if (!draft.value) return;
        draft.value.scoringMode = automatic ? "auto" : "manual";
        if (!Number.isInteger(draft.value.scoreFactor) || draft.value.scoreFactor < 1) draft.value.scoreFactor = 100;
    },
});

const count = (value: number, noun: string) => `${value || "—"} ${noun}${value === 1 ? "" : "s"}`;
const regionSummary = computed(() => {
    if (loadingCountries.value) return "Loading regions…";
    if (!catalog.value) return "Regions unavailable";
    return draft.value?.ccList.length ? regionLabel(draft.value.ccList, catalog.value) : "Choose a country";
});
const sections = computed<SettingsSection[]>(() => {
    const conf = draft.value;
    if (!conf) return [];
    const boosts = conf.powerups.filter(Boolean).length;
    return [
        { id: "lobby", label: "Lobby", icon: "users", summary: `${count(conf.maxPlayers, "slot")} · ${conf.name.trim() || "Name your lobby"}` },
        {
            id: "rounds",
            label: "Rounds",
            icon: "clock",
            summary: `${count(conf.numRounds, "round")} · ${conf.roundTime}s · ${conf.numAttempt || "—"} ${conf.numAttempt === 1 ? "guess" : "guesses"}`,
        },
        { id: "map", label: "Map", icon: "globe", summary: regionSummary.value },
        {
            id: "scoring",
            label: "Scoring & powerups",
            icon: "trophy",
            summary: `${conf.scoringMode === "manual" ? "Manual" : "Auto"} · ${boosts} ${boosts === 1 ? "powerup" : "powerups"}`,
        },
    ];
});
const status = computed(() => {
    if (pending.value) return "Saving…";
    if (dirty.value) return "Unsaved changes";
    return index.value?.current === "map" && confirmed.value ? `Saved · ${regionLabel(confirmed.value.ccList, catalog.value)}` : "Saved setup";
});

function finishInput(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !["text", "number", "search"].includes(input.type)) return;
    event.preventDefault();
    input.blur();
}
</script>

<style scoped>
/* The fields read these, so every section keeps one rhythm. */
.settings-form {
    --setting-height: 44px;
    --setting-radius: 0.78rem;
    --setting-label: 0.9rem;
    --setting-number-label: 0.9rem;
    --setting-padding: 0.42rem;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    font-size: 0.85rem;
}
.settings-fields {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
}
.chapter-controls {
    display: grid;
    gap: 0.8rem;
    align-content: start;
    min-width: 0;
    padding-block: 0.55rem;
}
.catalog-state,
.settings-form > .field-error,
.settings-form > .notice {
    margin: 0.35rem 0.8rem;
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
@media (max-height: 540px) {
    .settings-form {
        --setting-label: 0.8rem;
    }
}
@media (max-width: 760px) and (max-height: 600px), screen(phone-landscape) {
    .settings-form {
        --setting-number-label: 0.8125rem;
        --setting-padding: 0.1rem;
    }
    .chapter-controls {
        gap: 0.55rem;
        padding-block: 0;
    }
}
@media screen(settings-column) {
    .settings-form {
        padding-top: var(--settings-bar);
    }
    .waiting-notice {
        margin-top: var(--settings-bar);
    }
}
@media screen(phone-landscape) {
    .settings-form {
        font-size: 0.78rem;
    }
}
/* Short landscape: the rail takes the left edge and messages stay beside it. */
@media screen(phone-landscape) and (min-width: 560px) {
    .settings-form {
        padding-inline-start: var(--settings-rail);
    }
    .waiting-notice {
        margin-inline-start: var(--settings-rail);
    }
}
@media screen(settings-column), screen(phone-landscape) {
    .settings-form > .connection-announcement:has(.connection-strip) {
        padding: 0.35rem 0.625rem 0;
    }
}
/* Roomier phones spread the controls instead of leaving the lower half empty. */
@media screen(phone-landscape) and (min-width: 560px) and (min-height: 370px) {
    .settings-form {
        --setting-height: 56px;
    }
    .chapter-controls {
        gap: 0.9rem;
        padding-block: 0.25rem;
    }
}
/* The chapter container only exists while the dialog uses its rail. */
@container chapter (min-width: 0px) {
    .settings-form:not([data-edit-layout]) .round-controls {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .round-controls > .timer-setting,
    .round-controls > .toggle-setting {
        grid-column: 1 / -1;
    }
}
/* Typing in little room: only the toolbar and the field in use remain. */
.settings-form[data-edit-layout] {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: 100%;
    padding: 0.25rem;
}
.settings-form.is-landscape[data-edit-layout] {
    grid-template: minmax(0, 1fr) / minmax(0, 1fr) auto;
}
.is-landscape .settings-edit-toolbar {
    grid-column: 2;
    grid-row: 1;
    align-self: start;
    flex-direction: column-reverse;
}
.settings-form[data-edit-layout] > :not(.settings-edit-toolbar, .settings-fields),
.settings-form[data-edit-layout="field"] .chapter-controls > :not(:focus-within) {
    display: none;
}
[data-edit-layout] .chapter-controls {
    padding-block: 0;
}
</style>
