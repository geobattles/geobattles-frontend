<template>
    <div class="scenic-page join-gateway" :class="{ 'join-editing': compact, 'join-editing-landscape': horizontal }" :style="viewportStyle">
        <div class="gateway-frame">
            <Header navigation :install-blocked="busy || !!pending" />
            <main id="main-content" class="page-shell gateway-main">
                <section class="gateway-stack" :class="{ 'directory-mode': mode === 'open' }" aria-labelledby="join-title">
                    <h1 id="join-title" class="menu-title gateway-heading">Join a lobby</h1>
                    <div ref="card" class="gateway-card" data-viewport-scroll>
                        <div v-if="compact" class="join-typing">
                            <span>{{ mode === "code" ? "Game code" : "Find a lobby" }}</span>
                            <UiKeyboardDone @click="finishEditing" />
                        </div>
                        <div class="join-modes" role="group" aria-label="Ways to join">
                            <button
                                ref="directoryTab"
                                type="button"
                                :aria-pressed="mode === 'open'"
                                :aria-controls="directoryVisited ? directoryPanelId : undefined"
                                :disabled="busy"
                                @click="setMode('open')"
                            >
                                <UiIcon name="users" />Open Lobbies
                            </button>
                            <button type="button" :aria-pressed="mode === 'code'" :aria-controls="codePanelId" :disabled="busy" @click="openGameCode">
                                <UiIcon name="ticket" />Game Code
                            </button>
                        </div>

                        <form v-show="mode === 'code'" :id="codePanelId" class="code-form" aria-label="Join with a game code" @submit.prevent="submitForm">
                            <LobbyJoinCodeInput
                                ref="codeInput"
                                v-model="code"
                                :readonly="!!working"
                                :invalid="!!codeError"
                                :describedby="codeError ? errorId : helpId"
                                @error="handleCodeError"
                                @composing="previewCode"
                                @edit="handleCodeEdit"
                            />
                            <div :id="helpId" role="status" aria-atomic="true" :class="{ 'sr-only': !!codeError }">
                                <p v-if="busy" class="join-status"><span class="spinner" aria-hidden="true" />{{ codeCheck ? "Checking code…" : "Joining…" }}</p>
                                <p v-else-if="preview?.found" class="join-status"><UiIcon name="check" />Lobby found</p>
                                <p v-else-if="!codeError" class="code-help">Enter 4 characters or paste an invite link.</p>
                            </div>
                            <p v-if="codeError" :id="errorId" class="code-error" role="alert"><UiIcon name="info" />{{ codeError }}</p>
                            <button
                                v-if="!pending && (codeInput?.compositionComplete ?? canSubmit)"
                                class="scenic-button scenic-button-primary retry-code"
                                type="submit"
                                @pointerdown.prevent
                            >
                                {{ joinError ? "Try again" : "Join lobby" }}
                            </button>
                            <button class="browse-lobbies" type="button" :disabled="busy" @click="browseLobbies">Browse open lobbies <UiIcon name="arrow" /></button>
                        </form>
                        <div v-if="directoryVisited" v-show="mode === 'open'" :id="directoryPanelId" class="directory-panel">
                            <LobbyJoinOpenLobbies
                                :active="mode === 'open'"
                                :working="working?.target"
                                :action-error="directoryError"
                                @join="perform({ target: $event, mode: 'open' })"
                                @create="perform({ target: 'create', mode: 'open' })"
                            />
                        </div>
                    </div>
                </section>
            </main>
        </div>
    </div>
</template>

<script setup lang="ts">
import { createLobbyService } from "~/services/lobbyService";
import { isLobbyCode, normalizeLobbyCode } from "~/utils/lobbyCode";

type JoinMode = "code" | "open";
type JoinAction = { target: string; mode: JoinMode };
const props = defineProps<{ initialMode: JoinMode }>();
const route = useRoute();
const app = useNuxtApp();
const auth = useAuthStore();
const lobby = useLobbyStore();
const lobbyService = createLobbyService(useRuntimeConfig().public.BACKEND_HOST);
const routeName = route.name;
const mode = ref<JoinMode>(props.initialMode);
const directoryVisited = ref(props.initialMode === "open");
const panelId = useId();
const codePanelId = panelId + "-code";
const directoryPanelId = panelId + "-directory";
const errorId = panelId + "-error";
const helpId = panelId + "-help";

function readInvite() {
    const raw = route.query.id;
    if (props.initialMode !== "code" || raw === undefined) return { code: "", error: "" };
    const code = typeof raw === "string" ? normalizeLobbyCode(raw.trim()) : "";
    return isLobbyCode(code) ? { code, error: "" } : { code: "", error: "This invite doesn’t contain a valid game code." };
}

const invite = readInvite();
const code = ref(invite.code);
const inputError = ref(invite.error);
const joinError = ref("");
const directoryError = ref("");
const codeError = computed(() => inputError.value || joinError.value);
const working = shallowRef<JoinAction>();
const pending = shallowRef<JoinAction>();
const codeCheck = shallowRef<{ target: string; controller: AbortController; provisional: boolean }>();
const preview = shallowRef<{ target: string; found: boolean }>();
let previewTimer: ReturnType<typeof setTimeout> | undefined;
const busy = computed(() => !!working.value || !!codeCheck.value);
const canSubmit = computed(() => !busy.value && !inputError.value && isLobbyCode(code.value));
const codeInput = useTemplateRef("codeInput");
const directoryTab = useTemplateRef("directoryTab");
const card = useTemplateRef("card");
const { field, visibleHeight, editingHeightLoss, landscape, finishEditing } = useViewportForm(card);
const { measurements, zoomed } = useMobileViewport();
const viewportStyle = useViewportFit(() => !!field.value);
const compact = computed(() => {
    if (!field.value || zoomed.value) return false;
    // A focused code field alone should not hide navigation on a landscape phone.
    return (editingHeightLoss.value >= 64 && visibleHeight.value < 540) || (measurements.value?.coarsePointer && visibleHeight.value < 260);
});
const horizontal = computed(() => compact.value && landscape.value && (measurements.value?.layoutWidth ?? 0) >= 480);
let active = true;
let joinedCode: string | undefined;

function setMode(next: JoinMode) {
    if (busy.value) return;
    if (next !== mode.value) cancelCodeCheck();
    mode.value = next;
    if (next === "open") directoryVisited.value = true;
}

async function focusCode() {
    await nextTick();
    if (active && mode.value === "code" && !busy.value && !auth.isLoginDialog) codeInput.value?.focus();
}

function openGameCode() {
    setMode("code");
    void focusCode();
}

async function browseLobbies() {
    setMode("open");
    await nextTick();
    directoryTab.value?.focus({ preventScroll: true });
}

// Some keyboards keep the last letter in composition indefinitely. Validate
// the visible code, but only enter a lobby after the IME or the player commits.
function previewCode(target: string) {
    if (working.value || pending.value) return;
    if (target && (codeCheck.value?.target === target || preview.value?.target === target)) return;
    cancelCodeCheck();
    inputError.value = "";
    joinError.value = "";
    if (target) previewTimer = setTimeout(() => void checkAndJoinCode(target, true), 250);
}

function handleCodeEdit() {
    if (working.value || pending.value) return;
    if (codeCheck.value?.target === code.value) {
        codeCheck.value.provisional = false;
        return;
    }
    const result = preview.value;
    cancelCodeCheck();
    inputError.value = "";
    joinError.value = "";
    if (result?.target === code.value) {
        resolveCode(code.value, result.found);
        return;
    }
    submitCode();
}

function handleCodeError(message: string) {
    cancelCodeCheck();
    inputError.value = message;
    joinError.value = "";
}

function submitCode() {
    if (canSubmit.value) void checkAndJoinCode(code.value);
}

function submitForm() {
    if (joinError.value) preview.value = undefined;
    if (codeInput.value?.finishComposition()) return;
    if (!pending.value && code.value !== joinedCode) submitCode();
}

function cancelCodeCheck() {
    clearTimeout(previewTimer);
    preview.value = undefined;
    codeCheck.value?.controller.abort();
    codeCheck.value = undefined;
}

async function checkAndJoinCode(target: string, provisional = false) {
    if (!active || busy.value || mode.value !== "code" || pending.value) return;
    joinError.value = "";
    const isNavigationCurrent = app.$gameRuntime.captureNavigation();
    const controller = new AbortController();
    const check = { target, controller, provisional };
    codeCheck.value = check;
    const timeout = setTimeout(() => controller.abort(), 3000);
    let found: boolean | undefined;
    try {
        found = (await lobbyService.find(target, controller.signal)) !== null;
    } catch {
        // A failed directory request cannot establish absence. Admission can still proceed via the socket.
    } finally {
        clearTimeout(timeout);
    }

    if (codeCheck.value !== check) return;
    codeCheck.value = undefined;
    // A newer navigation may still be loading while this page is mounted.
    if (!isNavigationCurrent()) return;
    if (check.provisional) {
        if (found === undefined) {
            joinError.value = "Couldn’t check code.";
            return;
        }
        preview.value = { target, found };
        if (!found) joinError.value = "Lobby not found.";
        return;
    }
    resolveCode(target, found);
}

function resolveCode(target: string, found?: boolean) {
    if (found === false) {
        joinError.value = "Lobby not found.";
        return;
    }
    // Release the software keyboard before authentication or navigation.
    codeInput.value?.blur();
    void perform({ target, mode: "code" });
}

async function perform(action: JoinAction) {
    if (!active || working.value) return;
    if (action.mode === "code") joinError.value = "";
    else directoryError.value = "";

    if (!auth.isAuthenticated) {
        pending.value = action;
        auth.openLoginDialog("guest");
        return;
    }

    pending.value = undefined;
    working.value = action;
    try {
        if (action.target === "create") await lobby.createLobby();
        else {
            await lobby.joinLobby(action.target);
            // Enter can submit the form after the keyboard has already committed and joined.
            if (action.mode === "code") joinedCode = action.target;
        }
    } catch (cause) {
        if (active && route.name === routeName) {
            const message = cause instanceof Error ? cause.message : "Please try again.";
            if (action.mode === "code") joinError.value = message;
            else directoryError.value = message;
        }
    } finally {
        if (active) working.value = undefined;
    }
}

function applyInvite() {
    if (route.name !== routeName || props.initialMode !== "code") return;
    cancelCodeCheck();
    const next = readInvite();
    pending.value = undefined;
    joinedCode = undefined;
    setMode("code");
    code.value = next.code;
    inputError.value = next.error;
    const editing = route.query.edit === "1";
    joinError.value = "";
    if (next.code && !editing) void checkAndJoinCode(next.code);
    else void focusCode();
}

watch(
    () => auth.isAuthenticated,
    (signedIn) => {
        if (signedIn && pending.value) void perform(pending.value);
    }
);
watch(
    () => auth.isLoginDialog,
    (open) => {
        if (!open && !auth.isAuthenticated) pending.value = undefined;
    }
);

onMounted(() => {
    watch([() => route.query.id, () => route.query.edit], applyInvite, { immediate: true });
});
onBeforeUnmount(() => {
    active = false;
    cancelCodeCheck();
    pending.value = undefined;
});

useHead({ title: "Join a lobby" });
</script>

<style scoped>
.join-gateway {
    height: var(--gb-viewport-height);
    overflow: hidden;
}
.gateway-frame {
    position: absolute;
    top: max(0px, var(--visible-top, 0px) - var(--gb-screen-top, 0px));
    inset-inline: 0;
    display: flex;
    flex-direction: column;
    height: var(--visible-height, var(--gb-viewport-height));
}
.gateway-frame :deep(.site-header) {
    flex: none;
}
.gateway-main {
    display: grid;
    flex: 1 1 0;
    width: 100%;
    align-items: center;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
    padding-block: clamp(0.5rem, 2dvh, 1.25rem) max(clamp(1rem, 8dvh, 6rem), var(--gb-safe-bottom));
}
.gateway-stack {
    display: grid;
    justify-self: center;
    grid-template-rows: auto minmax(0, 1fr);
    gap: clamp(0.75rem, 3dvh, 1.75rem);
    width: min(100%, 42rem);
    max-height: 100%;
    min-width: 0;
    min-height: 0;
}
.gateway-heading {
    margin-inline: auto;
    text-align: center;
}
.gateway-card {
    --panel-inset: clamp(0.75rem, 2.4vw, 1.5rem);
    display: flex;
    flex-direction: column;
    min-width: 0;
    /* Hold the mode controls still between the empty directory and code entry.
       Release the extra space as the keyboard or a short viewport closes in. */
    min-height: clamp(0px, var(--visible-height, var(--gb-viewport-height)) - 20rem, clamp(21rem, 27vw, 23rem));
    max-height: 100%;
    padding: var(--panel-inset);
    overflow: auto;
    overscroll-behavior: contain;
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.5rem;
    background: var(--gb-menu-panel);
    backdrop-filter: blur(14px);
    box-shadow: 0 20px 60px #01081180;
}
.join-modes {
    --track-padding: 4px;
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    flex: none;
    padding: var(--track-padding);
    background: #020b14a8;
    border: 1px solid #aac3dd42;
    border-radius: 999px;
    margin-bottom: var(--panel-inset);
}
.join-modes::after {
    content: "";
    position: absolute;
    z-index: -1;
    inset: var(--track-padding) auto var(--track-padding) var(--track-padding);
    width: calc(50% - var(--track-padding));
    background: var(--gb-raised);
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px #bddcff52;
    transform: translateX(100%);
}
.directory-mode .join-modes::after {
    transform: translateX(0);
}
.join-modes button,
.join-status,
.browse-lobbies,
.code-error {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    gap: 0.5em;
    border: none;
    background: transparent;
    line-height: 1.25;
}
.join-modes button,
.browse-lobbies {
    min-height: 44px;
    padding: 0.35rem 0;
    border-radius: 999px;
    color: var(--gb-muted);
    font-size: clamp(0.8rem, 3.5vw, 1rem);
    font-weight: 780;
    letter-spacing: -0.025em;
}
.join-modes button {
    min-height: clamp(44px, 6dvh, 52px);
    outline-offset: -3px;
}
.join-modes .ui-icon,
.browse-lobbies .ui-icon {
    width: 1.22em;
    height: 1.22em;
    flex: none;
}
.join-modes button[aria-pressed="true"] {
    color: var(--gb-text);
}
.join-modes button[aria-pressed="true"] .ui-icon,
.browse-lobbies:enabled:hover {
    color: var(--gb-accent);
}
.join-modes button[aria-pressed="false"]:enabled:hover {
    color: var(--gb-text);
    background: #ffffff08;
}
.code-form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    align-content: center;
    margin-block: auto;
    gap: 1rem;
    min-width: 0;
    padding-top: clamp(0.5rem, 2dvh, 1.5rem);
}
.code-form :deep(.lobby-code) {
    width: min(100%, 22rem);
}
.join-status {
    color: var(--gb-accent);
    font-weight: 650;
}
.browse-lobbies {
    color: var(--gb-text);
    padding-inline: 0.5rem;
    font-size: 0.875rem;
}
.code-help,
.code-error {
    text-align: center;
    font-size: 0.875rem;
}
.code-help {
    max-width: 26rem;
    color: var(--gb-muted);
    font-weight: 550;
    text-wrap: balance;
}
.code-error {
    color: var(--gb-danger);
    font-weight: 700;
}
.code-error .ui-icon {
    width: 1rem;
    height: 1rem;
    flex: none;
}
.directory-panel {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
}

/* Fit the active form into the visual viewport above the keyboard. */
.join-editing :deep(.site-header),
.join-editing .gateway-heading,
.join-editing .join-modes,
.join-editing .browse-lobbies,
.join-editing :deep(.directory-footer),
.join-editing :deep(.directory-sort),
.join-editing :deep(.directory-filters),
.join-editing :deep(.create-lobby) {
    display: none;
}
.join-editing .gateway-main {
    align-items: center;
    padding-block: max(0.25rem, var(--gb-safe-top)) max(0.25rem, var(--gb-safe-bottom));
}
.join-editing .gateway-stack {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: min(100%, 34rem);
}
.join-editing .gateway-card {
    --code-height: 48px;
    min-height: 0;
    padding: 0.75rem;
    border-radius: 1rem;
    gap: 0.75rem;
}
.join-editing :deep(.directory-tools) {
    grid-template-columns: minmax(0, 1fr) auto;
}
.join-editing :deep(.directory-search) {
    grid-column: auto;
}
.join-editing :deep(.directory-results) {
    min-height: 2.75rem;
}
.join-typing {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 800;
    letter-spacing: -0.02em;
}
.join-editing .retry-code {
    min-height: 44px;
    width: min(100%, 18rem);
}
.join-editing .code-form {
    padding-block: 0;
    gap: 0.65rem;
}
.join-editing :is(.code-error, .join-status) {
    font-size: 0.875rem;
}
.join-editing-landscape .gateway-main {
    /* A landscape keyboard can leave just enough height for the code row. */
    padding-block-start: clamp(0px, var(--gb-safe-top), var(--visible-height, var(--gb-viewport-height)) - 60px);
}
.join-editing-landscape .gateway-stack {
    width: min(100%, 50rem);
}
.join-editing-landscape .gateway-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    padding: 3px 0.5rem;
    gap: 0.5rem;
}
.join-editing-landscape .join-typing {
    grid-column: 2;
    grid-row: 1;
}
.join-editing-landscape .join-typing span {
    display: none;
}
.join-editing-landscape .join-typing :deep(button) {
    outline-offset: -3px;
}
.join-editing-landscape .code-form {
    grid-template-columns: minmax(0, 1fr) minmax(6rem, 0.75fr) auto;
    gap: 0.35rem;
    align-items: center;
}
.join-editing-landscape .retry-code {
    width: auto;
    padding-inline: 0.8rem;
    font-size: 0.8125rem;
}
.join-editing-landscape :is(.code-error, .join-status, .code-help) {
    font-size: 0.8rem;
}
.join-editing-landscape .code-error .ui-icon {
    display: none;
}
.join-editing-landscape :deep(.directory-search .input) {
    outline-offset: -3px;
}
:global(.app-root:has(.join-gateway) > .build-notice) {
    @apply sr-only;
}
.directory-mode {
    width: min(100%, 48rem);
}
@media (orientation: portrait) and (min-width: 601px) {
    .join-gateway:not(.join-editing) .gateway-main:has(.directory-mode .lobby-list li:nth-child(2)) {
        align-items: start;
        padding-top: clamp(8px, 4dvh, 44px);
        padding-bottom: max(12px, var(--gb-safe-bottom));
    }
    .gateway-main {
        align-items: end;
        padding-bottom: max(5dvh, var(--gb-safe-bottom));
    }
}
@media (orientation: portrait) and (max-width: 600px), (orientation: landscape) and (max-height: 540px) {
    .gateway-main {
        align-items: start;
        padding-block: 0.5rem max(0.5rem, var(--gb-safe-bottom));
    }
}
@media (max-width: 540px) {
    .gateway-stack {
        gap: 0.625rem;
    }
    .gateway-card {
        --panel-inset: 0.5rem;
        --code-height: clamp(3.5rem, 16vw, 4rem);
        border-radius: 1.125rem;
        min-height: clamp(0px, var(--visible-height, var(--gb-viewport-height)) - 14rem, 16rem);
    }
    .join-modes {
        --track-padding: 3px;
    }
    .join-modes button {
        min-height: 44px;
        font-size: clamp(0.8125rem, 3.75vw, 0.9375rem);
        gap: 0.375em;
    }
    .code-form {
        gap: 0.75rem;
        padding-block: 0.75rem;
    }
    .code-form :deep(.lobby-code) {
        max-width: 18rem;
    }
    .browse-lobbies {
        display: none;
    }
    .code-help,
    .code-error {
        font-size: 0.8125rem;
    }
}
@media (max-height: 540px) {
    .gateway-stack {
        gap: 0.5rem;
    }
    .gateway-card {
        --code-height: 48px;
        --panel-inset: 0.625rem;
        border-radius: 1.125rem;
    }
    .join-modes button {
        min-height: 44px;
    }
    .browse-lobbies {
        display: none;
    }
}
@media (max-height: 410px) {
    .gateway-stack {
        grid-template-rows: minmax(0, 1fr);
    }
    .gateway-heading {
        @apply sr-only;
    }
    .code-form {
        padding-top: 0;
        gap: 0.45rem;
    }
}
/* Short landscape: the mode switch and the directory tools share one row. */
@media (orientation: landscape) and (max-height: 540px) and (min-width: 560px) {
    .join-gateway:not(.join-editing) .gateway-stack:not(.directory-mode) .gateway-card {
        min-height: min(100%, 12rem);
        --code-height: 3.5rem;
    }
    .join-gateway:not(.join-editing) .directory-mode:has(.directory-search) {
        width: min(100%, 54rem);

        .gateway-card {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr);
            grid-template-rows: auto auto minmax(0, 1fr) auto;
            align-content: stretch;
            column-gap: 0.5rem;
        }
        .join-modes {
            grid-area: 1 / 1;
            align-self: center;
            margin: 0;
        }
        .join-modes button {
            min-height: 44px;
            padding-inline: 0.7rem;
            font-size: 0.8125rem;
            white-space: nowrap;
        }
        .join-modes .ui-icon {
            display: none;
        }
        .directory-panel,
        :deep(.open-lobbies) {
            display: contents;
        }
        :deep(.directory-tools) {
            grid-area: 1 / 2;
        }
        :deep(.directory-filters) {
            grid-column: 1 / -1;
            grid-row: 2;
            margin-top: 0.4rem;
        }
        :deep(.directory-body) {
            grid-column: 1 / -1;
            grid-row: 3;
            /* Run to the panel edge so a cut-off row shows that the list scrolls. */
            margin-bottom: -0.6rem;
            margin-top: 0.4rem;
            min-height: 0;
        }
    }
}
@media (orientation: landscape) and (max-height: 540px) and (min-width: 560px) and (max-width: 799px) {
    .directory-mode :deep(.open-lobbies:not(.no-lobbies) .create-lobby > span:last-child) {
        @apply sr-only;
    }
}
@media (orientation: landscape) and (max-height: 540px) and (min-width: 560px) and (max-width: 639px) {
    .join-gateway:not(.join-editing) .directory-mode .join-modes button {
        padding-inline: 0.45rem;
        font-size: 0.75rem;
    }
    .directory-mode :deep(.directory-search .ui-icon) {
        display: none;
    }
    .directory-mode :deep(.directory-search .input) {
        padding-left: 0.6rem;
        padding-right: 0.25rem;
    }
    .directory-mode :deep(.directory-search .input::placeholder) {
        font-size: 0.7rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .join-modes::after {
        transition: transform 230ms cubic-bezier(0.2, 0.8, 0.25, 1);
    }
    .join-modes button,
    .join-modes .ui-icon,
    .browse-lobbies {
        transition:
            color 160ms,
            background-color 160ms;
    }
    .browse-lobbies .ui-icon {
        transition: transform 180ms ease-out;
    }
    .browse-lobbies:is(:hover, :focus-visible) .ui-icon {
        transform: translateX(0.2em);
    }
    .code-form,
    .directory-panel {
        animation: mode-in 210ms ease-out;
    }
    .directory-panel {
        --mode-offset: -12px;
    }
}
@keyframes mode-in {
    from {
        opacity: 0.35;
        transform: translateX(var(--mode-offset, 12px));
    }
}
</style>
