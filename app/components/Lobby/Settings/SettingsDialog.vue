<template>
    <UiDialog :open="open" title="Lobby settings" wide class="lobby-settings-dialog" @update:open="requestClose">
        <template #header="{ titleId, close }">
            <header class="settings-header" data-viewport-sticky>
                <h2 :id="titleId">Lobby settings</h2>
                <button class="btn btn-icon btn-quiet settings-close" type="button" aria-label="Close dialog" @click="close"><UiIcon name="close" /></button>
            </header>
        </template>
        <LobbySettingsForm ref="editor" @close="open = false" />
    </UiDialog>
</template>

<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });
const editor = ref<{ requestClose: () => void } | null>(null);
function requestClose() {
    if (editor.value) editor.value.requestClose();
    else open.value = false;
}
</script>

<style scoped>
.ui-dialog.lobby-settings-dialog {
    --settings-highlight: color-mix(in srgb, var(--gb-accent) 45%, transparent);
    --dialog-gap: 0.75rem;
    width: min(68rem, calc(100% - 2.5rem));
}
.lobby-settings-dialog :deep(.ui-dialog-inner) {
    position: relative;
    padding: 0;
}
.settings-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: none;
    gap: 0.5rem;
    min-height: 56px;
    padding: 0.65rem 1.1rem;
    background: var(--gb-surface);
}
.settings-header h2 {
    font: 850 clamp(1.15rem, 3vw, 1.5rem) / 1.1 var(--gb-font-display);
    letter-spacing: -0.045em;
}
.settings-header .settings-close {
    width: 44px;
    height: 44px;
    border-color: var(--gb-menu-border);
    border-radius: 50%;
}
.settings-header .settings-close:enabled:hover {
    border-color: var(--gb-menu-border);
}
/* The on-screen keyboard is open: fill what is left of the screen. */
.lobby-settings-dialog:is([data-viewport-fit], :has([data-edit-layout]))[open] {
    --folio-height: auto;
    height: var(--dialog-height);
    overflow: hidden;
}
.lobby-settings-dialog:is([data-viewport-fit], :has([data-edit-layout])) :deep(.ui-dialog-inner) {
    display: flex;
    flex-direction: column;
    height: 100%;
}
.lobby-settings-dialog:has([data-edit-layout]) .settings-header {
    display: none;
}
@media screen(settings-sheet) {
    .ui-dialog.lobby-settings-dialog[open] {
        --folio-height: auto;
        inset: var(--visible-top, 0px) 0 auto;
        width: 100%;
        max-width: none;
        height: var(--visible-height, var(--gb-viewport-height));
        max-height: none;
        margin: 0;
        overflow: hidden;
        border: 0;
        border-radius: 0;
        padding: var(--gb-safe-top) var(--gb-safe-right) var(--gb-safe-bottom) var(--gb-safe-left);
        box-shadow: none;
    }
    .lobby-settings-dialog :deep(.ui-dialog-inner) {
        display: flex;
        flex-direction: column;
        height: 100%;
    }
    .settings-header {
        padding: 0.25rem clamp(0.85rem, 2vw, 1.1rem);
    }
    .settings-header h2 {
        font-size: 1.125rem;
        font-weight: 780;
        letter-spacing: -0.035em;
    }
}
/* Narrow screens: the section tabs and the close button share one bar. */
@media screen(settings-column) {
    .lobby-settings-dialog {
        --settings-bar: 52px;
    }
    .settings-header {
        position: absolute;
        inset: 0 0 auto auto;
        z-index: 1;
        height: var(--settings-bar);
        min-height: 0;
        padding: 0 0.25rem;
        background: transparent;
    }
    .settings-header h2 {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }
}
/* Short landscape: title, sections and footer share one rail, so the open
   section gets the full height. The rail parts are placed over the padding
   reserved by the form; reading and focus order stay the same. */
@media screen(phone-landscape) and (min-width: 560px) {
    .lobby-settings-dialog {
        --settings-rail: clamp(10.5rem, 24vw, 13rem);
        --settings-rail-head: 48px;
        --settings-rail-foot: 5rem;
    }
    .settings-header {
        position: absolute;
        inset: 0 auto auto 0;
        z-index: 1;
        width: var(--settings-rail);
        height: var(--settings-rail-head);
        min-height: 0;
        padding: 0 0.25rem 0 0.75rem;
        gap: 0.25rem;
        border-right: 1px solid var(--gb-menu-border);
        background: var(--gb-menu-panel);
    }
    .settings-header h2 {
        font-size: 0.95rem;
        white-space: nowrap;
    }
}
@media screen(settings-column), screen(phone-landscape) {
    .settings-header .settings-close,
    .settings-header .settings-close:enabled:hover {
        border-color: transparent;
    }
}
</style>
