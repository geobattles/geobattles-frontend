<template>
    <UiDialog v-model:open="auth.isLoginDialog" class="auth-dialog auth-surface" :title="title">
        <UiAuthExperience v-model:mode="auth.loginDialogMode" @authenticated="auth.isLoginDialog = false" />
    </UiDialog>
</template>

<script setup lang="ts">
const auth = useAuthStore();
const titles = { login: "Sign in", guest: "Play as guest", register: "Create account" };
const title = computed(() => titles[auth.loginDialogMode]);
</script>

<style scoped>
.auth-dialog {
    --dialog-gap: 0.5rem;
    width: min(31rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    height: fit-content;
}
.auth-dialog :deep(.ui-dialog-inner) {
    padding: 0;
    animation: none;
}
.auth-dialog :deep(.ui-dialog-header) {
    position: sticky;
    z-index: 1;
    top: 0;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    padding: 0.65rem var(--auth-pad);
    background: var(--gb-surface);
    border-bottom: 0;
    padding-bottom: 0;
}
.auth-dialog :deep(.ui-dialog-header h2) {
    margin: 0;
    font: var(--auth-heading);
    letter-spacing: -0.045em;
}
.auth-dialog :deep(.ui-dialog-header .btn) {
    min-width: 44px;
    min-height: 44px;
    padding: 0;
    background: transparent;
    border-radius: 50%;
    border: 1px solid var(--gb-menu-border);
    color: var(--gb-muted);
}
.auth-dialog :deep(.ui-dialog-header .btn:hover) {
    background: var(--gb-raised);
    color: var(--gb-text);
}
.auth-dialog :deep(.auth-experience) {
    padding: var(--auth-pad);
}
.auth-dialog:has([data-auth-compact]) :deep(.ui-dialog-header) {
    padding-block: 0;
}
.auth-dialog:has([data-auth-compact]) :deep(.ui-dialog-header .btn:focus-visible) {
    outline-offset: -3px;
}
.auth-dialog:has([data-auth-short]) :deep(.ui-dialog-header) {
    display: none;
}
.auth-dialog:has([data-auth-strip]) {
    --dialog-top: 0px;
    --dialog-bottom: 0px;
    width: min(54rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    scroll-padding-block: 0;
}
.auth-dialog:has([data-auth-strip]) :deep(.auth-experience) {
    padding: 5px 8px;
}
@media (prefers-reduced-motion: no-preference) {
    .auth-dialog[open]::backdrop {
        animation: auth-backdrop-in 200ms ease-out;
    }
}
@keyframes auth-backdrop-in {
    from {
        opacity: 0;
    }
}
@media (orientation: landscape) and (max-height: 500px) and (min-width: 560px) {
    .auth-dialog {
        width: min(41rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    }
    .auth-dialog :deep(.ui-dialog-header) {
        padding-block: 0.25rem;
    }
}
.first-guess .auth-dialog[open] {
    margin-inline: auto;
}
.first-guess .auth-dialog[open]::backdrop {
    background: #020916a6;
}
</style>
