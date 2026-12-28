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

                        <LobbyJoinCodeForm
                            v-show="mode === 'code'"
                            :id="codePanelId"
                            ref="codeForm"
                            v-model="code"
                            class="code-panel"
                            :status="codeStatus"
                            :error="codeError"
                            :retry="canRetry"
                            :pending="!!pending"
                            :compact="compact"
                            :single-row="horizontal"
                            @submit="submit"
                            @error="handleCodeError"
                            @composing="previewCode"
                            @edit="handleCodeEdit"
                            @browse="browseLobbies"
                        />
                        <LobbyJoinOpenLobbies
                            v-if="directoryVisited"
                            v-show="mode === 'open'"
                            :id="directoryPanelId"
                            class="directory-panel"
                            :active="mode === 'open'"
                            :compact="compact"
                            :working="working?.target"
                            :action-error="directoryError"
                            @join="joinListed"
                            @create="create"
                        />
                    </div>
                </section>
            </main>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { JoinMode } from "~/composables/useLobbyJoin";

const props = defineProps<{ initialMode: JoinMode }>();
const auth = useAuthStore();
const panelId = useId();
const codePanelId = panelId + "-code";
const directoryPanelId = panelId + "-directory";
const codeForm = useTemplateRef("codeForm");
const directoryTab = useTemplateRef("directoryTab");
const card = useTemplateRef("card");
const { mode, setMode, code, codeError, codeStatus, canRetry, directoryError, working, pending, busy, previewCode, handleCodeEdit, handleCodeError, submit, joinListed, create } =
    useLobbyJoin(props.initialMode, { input: () => codeForm.value, focusCode });
// The directory starts polling on the first visit and then stays mounted.
const directoryVisited = ref(mode.value === "open");
watch(
    mode,
    (next) => {
        if (next === "open") directoryVisited.value = true;
    },
    { flush: "sync" }
);

const { field, visibleHeight, editingHeightLoss, landscape, finishEditing } = useViewportForm(card);
const { measurements, zoomed } = useMobileViewport();
const viewportStyle = useViewportFit(() => !!field.value);
const compact = computed(() => {
    if (!field.value || zoomed.value) return false;
    // A focused code field alone should not hide navigation on a landscape phone.
    return (editingHeightLoss.value >= 64 && visibleHeight.value < 540) || (measurements.value?.coarsePointer === true && visibleHeight.value < 260);
});
const horizontal = computed(() => compact.value && landscape.value && (measurements.value?.layoutWidth ?? 0) >= 480);

let mounted = true;
onBeforeUnmount(() => (mounted = false));
async function focusCode() {
    await nextTick();
    if (mounted && mode.value === "code" && !busy.value && !auth.isLoginDialog) codeForm.value?.focus();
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
.gateway-frame .site-header {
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
.join-modes button {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    gap: 0.5em;
    min-height: clamp(44px, 6dvh, 52px);
    padding: 0.35rem 0;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--gb-muted);
    font-size: clamp(0.8rem, 3.5vw, 1rem);
    font-weight: 780;
    letter-spacing: -0.025em;
    line-height: 1.25;
    outline-offset: -3px;
}
.join-modes .ui-icon {
    width: 1.22em;
    height: 1.22em;
    flex: none;
}
.join-modes button[aria-pressed="true"] {
    color: var(--gb-text);
}
.join-modes button[aria-pressed="true"] .ui-icon {
    color: var(--gb-accent);
}
.join-modes button[aria-pressed="false"]:enabled:hover {
    color: var(--gb-text);
    background: #ffffff08;
}
/* Fit the active form into the visual viewport above the keyboard. */
.join-editing :is(.site-header, .gateway-heading, .join-modes) {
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
.join-typing {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 800;
    letter-spacing: -0.02em;
}
.join-editing-landscape .gateway-main {
    /* A landscape keyboard can leave just enough height for the code row. */
    padding-block-start: clamp(0px, var(--gb-safe-top), var(--visible-height, var(--gb-viewport-height)) - 60px);
}
.join-editing-landscape .gateway-stack {
    width: min(100%, 50rem);
}
.join-editing-landscape .gateway-card {
    --search-outline-offset: -3px;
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
.join-editing-landscape .join-typing button {
    outline-offset: -3px;
}
:global(.app-root:has(.join-gateway) > .build-notice) {
    @apply sr-only;
}
.directory-mode {
    width: min(100%, 48rem);
}
@media (orientation: portrait) and (min-width: 601px) {
    .join-gateway:not(.join-editing) .gateway-main:has(.directory-mode .several-listed) {
        align-items: start;
        padding-top: clamp(8px, 4dvh, 44px);
        padding-bottom: max(12px, var(--gb-safe-bottom));
    }
    .gateway-main {
        align-items: end;
        padding-bottom: max(5dvh, var(--gb-safe-bottom));
    }
}
@media screen(phone) {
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
}
@media (max-height: 410px) {
    .gateway-stack {
        grid-template-rows: minmax(0, 1fr);
    }
    .gateway-heading {
        @apply sr-only;
    }
}
/* Short landscape: the mode switch and the directory tools share one row. */
@media screen(phone-landscape) and (min-width: 560px) {
    .join-gateway:not(.join-editing) .gateway-stack:not(.directory-mode) .gateway-card {
        min-height: min(100%, 12rem);
        --code-height: 3.5rem;
    }
    .join-gateway:not(.join-editing) .directory-mode:has(.has-lobbies) {
        width: min(100%, 54rem);

        .gateway-card {
            display: grid;
            grid-template: auto auto minmax(0, 1fr) / auto minmax(0, 1fr);
        }
        .join-modes {
            z-index: 1;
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
        .directory-panel {
            grid-area: 1 / 1 / -1 / -1;
        }
    }
}
@media screen(phone-landscape) and (min-width: 560px) and (max-width: 639px) {
    .join-gateway:not(.join-editing) .directory-mode .join-modes button {
        padding-inline: 0.45rem;
        font-size: 0.75rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .join-modes::after {
        transition: transform 230ms cubic-bezier(0.2, 0.8, 0.25, 1);
    }
    .join-modes button,
    .join-modes .ui-icon {
        transition:
            color 160ms,
            background-color 160ms;
    }
    .code-panel,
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
