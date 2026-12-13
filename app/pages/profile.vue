<template>
    <div class="scenic-page">
        <Header navigation />
        <main id="main-content" class="page-shell profile-page">
            <h1 class="menu-title">Profile</h1>
            <ClientOnly>
                <div v-if="player.ID" class="profile-layout" :data-compact-form="compact || undefined" :style="viewportStyle">
                    <aside class="identity-panel" aria-label="Player identity">
                        <div class="identity-main">
                            <div class="profile-avatar" aria-hidden="true">
                                <span>{{ (player.displayName || "E").slice(0, 1).toUpperCase() }}</span>
                            </div>
                            <div class="identity-copy">
                                <h2>{{ player.displayName || "Explorer" }}</h2>
                                <p v-if="player.guest" class="identity-kind">Guest player</p>
                                <p v-else class="identity-kind">
                                    <span :class="{ 'account-kind': player.username }">Registered player</span>
                                    <span v-if="player.username" class="mobile-username"><span class="sr-only">Username </span>@{{ player.username }}</span>
                                </p>
                            </div>
                        </div>
                        <NuxtLink to="/journal" class="journal-link" aria-label="Expedition journal"><UiIcon name="journal" /><span>Journal</span></NuxtLink>
                    </aside>
                    <section v-if="!player.guest" class="account-panel">
                        <div class="panel-title-row">
                            <h2>Account settings</h2>
                            <p v-if="player.username" class="identity-details">
                                Username <strong>{{ player.username }}</strong>
                            </p>
                        </div>
                        <form
                            ref="editor"
                            class="form-stack profile-form"
                            :data-short="(compact && visibleHeight < 180) || undefined"
                            @input="clearFeedback"
                            @keydown.enter="handleEnter"
                            @submit.prevent="submit"
                        >
                            <div class="profile-fields" :data-viewport-scroll="compact || undefined">
                                <div class="field" data-viewport-field>
                                    <label for="profile-display">Display name</label
                                    ><input
                                        id="profile-display"
                                        :value="form.displayName"
                                        class="input"
                                        autocomplete="nickname"
                                        autocapitalize="words"
                                        autocorrect="off"
                                        spellcheck="false"
                                        enterkeyhint="done"
                                        minlength="3"
                                        maxlength="15"
                                        required
                                        :aria-invalid="invalidName || undefined"
                                        :aria-describedby="invalidName ? 'profile-name-error' : 'profile-name-help'"
                                        @input="form.displayName = ($event.target as HTMLInputElement).value"
                                    />
                                    <p v-if="!invalidName" id="profile-name-help" class="field-help">3–15 characters, visible to players.</p>
                                </div>
                                <div class="field" data-viewport-field>
                                    <label for="profile-password">New password <span class="label-optional">(optional)</span></label
                                    ><UiPassword
                                        id="profile-password"
                                        v-model="form.password"
                                        autocomplete="new-password"
                                        describedby="profile-password-help"
                                        enterkeyhint="next"
                                    />
                                    <p id="profile-password-help" class="field-help">Leave blank to keep your password.</p>
                                </div>
                                <div class="field" data-viewport-field>
                                    <label for="profile-confirm">Confirm password</label
                                    ><UiPassword
                                        id="profile-confirm"
                                        v-model="form.confirmPassword"
                                        autocomplete="new-password"
                                        enterkeyhint="done"
                                        :required="!!form.password"
                                        :invalid="showMismatch"
                                        :describedby="showMismatch ? 'profile-confirm-help' : undefined"
                                    />
                                </div>
                            </div>
                            <p v-if="invalidName" id="profile-name-error" class="field-error" role="status">Enter a display name of 3–15 characters.</p>
                            <p v-if="showMismatch" id="profile-confirm-help" class="field-error" role="status">The passwords do not match.</p>
                            <p v-if="error" class="field-error" role="alert">{{ error }}</p>
                            <p v-if="saved" class="save-confirmation" role="status"><UiIcon name="check" />Your profile has been updated.</p>
                            <div class="btn-row profile-actions">
                                <UiKeyboardDone v-if="compact" @click="finishEditing" />
                                <button v-else class="scenic-button profile-reset" type="button" :disabled="busy" @click="reset">
                                    <span>Reset<span class="reset-suffix"> changes</span></span></button
                                ><button
                                    class="scenic-button scenic-button-primary profile-save"
                                    type="submit"
                                    :disabled="!valid || busy"
                                    :aria-busy="busy"
                                    @pointerdown="compact && $event.preventDefault()"
                                >
                                    <span v-if="busy" class="spinner" /><UiIcon v-else name="check" />Save changes
                                </button>
                            </div>
                        </form>
                    </section>
                    <section v-else class="guest-profile">
                        <h2>Play across devices</h2>
                        <p class="guest-lead">Use the same profile and edit your display name on any device.</p>
                        <p class="field-help">Your guest journal stays here. A new account starts with an empty journal.</p>
                        <NuxtLink to="/signup" class="scenic-button scenic-button-primary guest-cta">Create an account <UiIcon name="arrow" /></NuxtLink>
                    </section>
                </div>
                <template #fallback>
                    <p class="profile-layout loading" role="status">Loading your profile…</p>
                </template>
            </ClientOnly>
        </main>
    </div>
</template>
<script setup lang="ts">
const player = usePlayerInfo();
const auth = useAuthStore();
const editor = useTemplateRef("editor");
const { field, visibleHeight, editingHeightLoss, finishEditing } = useViewportForm(editor);
const keyboardOpen = computed(() => editingHeightLoss.value >= 64);
const compact = computed(() => keyboardOpen.value && visibleHeight.value < 640);
const viewportStyle = useViewportFit(() => compact.value);
const busy = ref(false);
const error = ref("");
const saved = ref(false);
const form = reactive({ displayName: player.value.displayName || "", password: "", confirmPassword: "" });
const trimmedName = computed(() => form.displayName.trim());
const invalidName = computed(() => trimmedName.value.length < 3 || trimmedName.value.length > 15);
const showMismatch = computed(() => !!form.confirmPassword && form.password !== form.confirmPassword);
const valid = computed(() => !invalidName.value && form.password === form.confirmPassword && (trimmedName.value !== player.value.displayName || !!form.password));

// Inline feedback can shrink the field area without a viewport resize.
watch(
    [invalidName, showMismatch, error],
    () => {
        if (compact.value) field.value?.scrollIntoView({ block: "nearest" });
    },
    { flush: "post" }
);

function handleEnter(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || !(event.target instanceof HTMLInputElement)) return;
    if (event.target.id === "profile-password") {
        event.preventDefault();
        editor.value?.querySelector<HTMLInputElement>("#profile-confirm")?.focus({ preventScroll: compact.value });
    } else if (keyboardOpen.value) {
        // Mobile Done dismisses the keyboard. Saving is a separate action.
        event.preventDefault();
        finishEditing();
    }
}

const clearFeedback = () => {
    error.value = "";
    saved.value = false;
};
const clearPasswords = () => {
    form.password = "";
    form.confirmPassword = "";
};
const reset = () => {
    form.displayName = player.value.displayName || "";
    clearPasswords();
    clearFeedback();
};
watch(() => player.value.ID, reset);
const submit = async () => {
    // The visible draft includes the keyboard's current word. Commit it before saving.
    if (compact.value) finishEditing();
    if (!valid.value || busy.value) return;
    const owner = player.value.ID;
    const { displayName, password } = form;
    const current = () => editor.value && player.value.ID === owner;
    busy.value = true;
    clearFeedback();
    try {
        await auth.updateUser(displayName.trim() !== player.value.displayName ? displayName.trim() : null, password || null);
        // Keep edits made while saving. Only acknowledge the submitted draft.
        if (!current() || form.password !== password || form.confirmPassword !== password) return;
        clearPasswords();
        if (form.displayName !== displayName) return;
        form.displayName = player.value.displayName || "";
        saved.value = true;
    } catch (cause) {
        if (!current()) return;
        error.value = cause instanceof Error ? cause.message : "Could not update your profile. Please try again.";
    } finally {
        busy.value = false;
    }
};
useHead({ title: "Profile" });
</script>
<style scoped>
.profile-page {
    padding-top: clamp(1.25rem, 3.5vh, 3rem);
}
.profile-layout {
    --pad: clamp(1rem, 2.4vw, 1.75rem);
    width: min(100%, 35rem);
    margin-top: clamp(1.2rem, 3vh, 2rem);
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.5rem;
    background: var(--gb-menu-panel);
    box-shadow: 0 16px 50px #01081160;
    backdrop-filter: blur(12px);
}
.identity-panel,
.identity-main,
.journal-link,
.save-confirmation,
.panel-title-row {
    display: flex;
    align-items: center;
    gap: 1rem;
}
.identity-panel {
    justify-content: space-between;
    padding: 1.25rem var(--pad);
    border-bottom: 1px solid var(--gb-menu-border);
    background:
        linear-gradient(90deg, var(--gb-surface), #07182794),
        url("/images/orbit-night.webp") 70% 59% / cover;
    border-radius: inherit;
    border-end-start-radius: 0;
    border-end-end-radius: 0;
}
.identity-main,
.identity-copy {
    min-width: 0;
}
.identity-kind {
    color: var(--gb-muted);
    font-size: 0.825rem;
    font-weight: 580;
    margin-top: 0.25rem;
    overflow-wrap: anywhere;
}
.mobile-username {
    display: none;
}
.profile-avatar {
    display: grid;
    place-items: center;
    width: 3.1rem;
    aspect-ratio: 1;
    flex: none;
    border-radius: 50% 50% 2px;
    border: 3px solid var(--gb-bg);
    box-shadow: 3px 4px 9px #0007;
    background: var(--gb-text);
    font: 900 1.5rem/1 var(--gb-font-display);
    color: var(--gb-bg);
    rotate: 45deg;
    margin-bottom: 0.5rem;
}
.profile-avatar span {
    rotate: -45deg;
}
.identity-panel h2 {
    font-size: clamp(1.15rem, 3vw, 1.5rem);
    text-wrap: initial;
}
.profile-layout h2 {
    font-weight: 850;
    letter-spacing: -0.04em;
}
.journal-link {
    min-height: 44px;
    min-width: 44px;
    justify-content: center;
    gap: 0.45rem;
    padding: 0.35rem 0.85rem;
    background: var(--gb-menu-panel);
    border: 1px solid var(--gb-line);
    border-radius: 999px;
    font-weight: 750;
    font-size: 0.85rem;
    text-decoration: none;
}
.journal-link:hover {
    color: var(--gb-accent);
    background: var(--gb-raised);
    border-color: var(--gb-accent);
}
.loading,
.account-panel,
.guest-profile {
    padding: var(--pad);
}
.panel-title-row {
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.45rem;
    margin-bottom: 1.25rem;
}
.panel-title-row h2,
.guest-profile h2 {
    font-size: 1.275rem;
}
.identity-details,
.label-optional,
.guest-lead {
    color: var(--gb-muted);
}
.identity-details {
    font-size: 0.8rem;
    overflow-wrap: anywhere;
}
.profile-form .field {
    gap: 0.35rem;
}
.profile-form label {
    font-weight: 680;
}
.label-optional {
    font-weight: 500;
}
.profile-form :deep(.input:not([aria-invalid="true"])) {
    border-color: var(--gb-line);
}
.profile-form :deep(.input) {
    min-height: 48px;
}
.profile-form :deep(.input:focus) {
    outline: 2px solid var(--gb-accent);
}
.profile-actions {
    margin-top: 0.5rem;
    justify-content: flex-end;
}
.profile-actions .scenic-button {
    flex: 1;
}
.profile-actions .profile-save:disabled {
    cursor: not-allowed;
    color: var(--gb-muted);
    background: var(--gb-raised);
    border-color: transparent;
    box-shadow: none;
}
.save-confirmation {
    gap: 0.4rem;
    color: var(--gb-accent);
    font-size: 0.9rem;
    font-weight: 650;
}
.guest-profile {
    display: grid;
    gap: 0.9rem;
}
.guest-cta {
    margin-top: 0.5rem;
}
.profile-fields {
    display: contents;
}
@media (prefers-reduced-motion: no-preference) {
    .profile-avatar {
        animation: arrive 400ms 100ms cubic-bezier(0.25, 1.6, 0.4, 1) backwards;
    }
    .save-confirmation {
        animation: atlas-arrive 240ms ease-out;
    }
    @keyframes arrive {
        from {
            scale: 0.6;
            opacity: 0;
            translate: 0 -12px;
        }
    }
}
@media (max-width: 560px), (max-height: 540px) and (orientation: landscape) {
    .profile-page {
        padding-block-start: clamp(0.5rem, 2dvh, 1rem);
    }
    .profile-layout {
        --pad: clamp(0.75rem, 3.75vw, 1rem);
        margin-top: 0.75rem;
        border-radius: 1.125rem;
    }
    .identity-panel {
        gap: 0.5rem;
        padding-block: 0.75rem;
    }
    .identity-main {
        gap: 0.5rem;
    }
    .profile-layout h2 {
        font-size: 1.0625rem;
        overflow-wrap: anywhere;
    }
    .identity-kind {
        font-size: 0.75rem;
    }
    .profile-avatar {
        width: 2.25rem;
        font-size: 1rem;
    }
    .journal-link {
        flex: none;
        padding-inline: 0.625rem;
        gap: 0.3rem;
        font-size: 0.8125rem;
    }
    .guest-profile {
        gap: 0.625rem;
    }
    .guest-lead {
        font-size: 0.875rem;
    }
    .panel-title-row,
    .account-kind {
        display: none;
    }
    .mobile-username {
        display: inline;
    }
    .profile-form .field {
        gap: 0.25rem;
    }
    .profile-form :deep(.input) {
        min-height: 44px;
    }
    .profile-actions {
        gap: 0.5rem;
        margin-top: 0.25rem;
    }
    .profile-actions .scenic-button {
        flex: 1 0 auto;
        padding-inline: 0.625rem;
        font-size: 0.9375rem;
    }
    .reset-suffix {
        @apply sr-only;
    }
}
@media (max-width: 359px) {
    .journal-link .ui-icon {
        display: none;
    }
}
@media (min-width: 550px) and (orientation: landscape) and (max-height: 540px) {
    .profile-layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 70%;
        width: min(100%, 44rem);
        --pad: 0.75rem;
    }
    .identity-panel {
        flex-direction: column;
        justify-content: center;
        text-align: center;
        gap: 0.875rem;
        border-radius: inherit;
        border-start-end-radius: 0;
        border-end-end-radius: 0;
        border-bottom: 0;
        border-right: 1px solid var(--gb-menu-border);
    }
    .identity-main {
        flex-direction: column;
        gap: 0.375rem;
        max-width: 100%;
    }
    .profile-layout:not([data-compact-form]) .profile-form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.5rem;
    }
    .profile-form > :not(.profile-fields),
    .profile-fields .field:first-child {
        grid-column: 1 / -1;
    }
    .profile-actions {
        margin-top: 0;
    }
    .guest-profile {
        gap: 0.375rem;
    }
    .guest-cta {
        margin-top: 0.125rem;
    }
}
/* Keep the same native fields and caret when the keyboard opens. Only
   the inputs scroll, so feedback and the actions stay within reach. */
.profile-layout[data-compact-form] {
    --pad: 0.5rem;
    position: fixed;
    z-index: 21;
    inset: var(--visible-top, 0px) var(--gb-safe-right) auto var(--gb-safe-left);
    width: auto;
    max-width: 35rem;
    margin: 0 auto;
    display: block;
    border-radius: 1rem;
    background: var(--gb-surface);
}
[data-compact-form] .identity-panel,
[data-compact-form] .panel-title-row {
    display: none;
}
[data-compact-form] .profile-form {
    max-height: calc(var(--visible-height, 100dvh) - 2 * var(--pad) - 2px);
    gap: 0.35rem;
}
[data-compact-form] .profile-fields {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    min-height: 0;
    padding: 0.3rem;
    overflow: auto;
    overscroll-behavior: contain;
    scroll-padding-block: 0.3rem;
}
[data-compact-form] .profile-actions {
    flex: none;
    margin: 0;
}
[data-compact-form] .profile-actions .scenic-button {
    min-height: 44px;
}
@media (min-width: 550px) {
    .profile-form[data-short] {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-rows: minmax(0, 1fr);
    }
    .profile-form[data-short] .profile-actions {
        grid-area: 1 / 2;
        flex-wrap: nowrap;
    }
    .profile-form[data-short] .field-error {
        grid-column: 1 / -1;
    }
}
@media (orientation: landscape) and (max-height: 410px) {
    .profile-page .menu-title {
        @apply sr-only;
    }
    .profile-layout {
        margin-top: 0;
    }
}
@media (orientation: landscape) and (max-width: 650px) {
    .label-optional {
        @apply sr-only;
    }
}
@media (orientation: landscape) and (max-height: 350px) {
    .profile-layout {
        --pad: 0.5rem;
    }
    #profile-name-help {
        @apply sr-only;
    }
    .profile-form .field {
        gap: 0.125rem;
    }
    .profile-actions .scenic-button {
        min-height: 44px;
    }
}
</style>
