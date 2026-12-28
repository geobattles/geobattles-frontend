<template>
    <div ref="root" class="auth-experience" :data-auth-compact="compact || undefined" :data-auth-short="short || undefined" :data-auth-strip="step?.layout">
        <div class="auth-brand">
            <img src="/images/emerald-mark.svg" width="30" height="32" alt="" />
            <span>Geo<strong>Battles</strong></span>
        </div>
        <div class="auth-modes" role="group" aria-label="Account options">
            <button
                v-for="option in options"
                :key="option.mode"
                type="button"
                :aria-pressed="mode === option.mode"
                :aria-label="mode === option.mode ? `${option.label} form` : undefined"
                :disabled="busy"
                @click="mode = option.mode"
            >
                <UiIcon :name="option.icon" />
                <span>{{ option.label }}</span>
            </button>
        </div>

        <form :key="mode" ref="form" class="auth-form" :class="`auth-form--${mode}`" @input="error = ''" @pointerdown.capture="keepEditing" @submit.prevent="submit">
            <template v-if="step">
                <button v-if="step.previous" class="field-back" type="button" aria-label="Previous field" @click="step.previous.focus({ preventScroll: true })">
                    <UiIcon name="arrow" />
                </button>
                <img v-else class="field-mark" src="/images/emerald-mark.svg" width="26" height="28" alt="" />
            </template>
            <div v-if="mode !== 'guest'" class="auth-field" data-viewport-field>
                <label :for="`${id}-username`"
                    ><span v-if="step" class="field-step">{{ step.caption }}</span
                    >Username</label
                >
                <input
                    :id="`${id}-username`"
                    v-model="username"
                    class="input"
                    name="username"
                    autocomplete="username"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    enterkeyhint="next"
                    :minlength="mode === 'register' ? 3 : undefined"
                    required
                    @keydown.enter="focusNext"
                />
            </div>
            <div v-if="mode !== 'login'" class="auth-field" data-viewport-field>
                <label :for="`${id}-display`"
                    ><span v-if="step" class="field-step">{{ step.caption }}</span
                    >Display name</label
                >
                <input
                    :id="`${id}-display`"
                    v-model="displayName"
                    class="input"
                    name="displayname"
                    autocomplete="nickname"
                    autocapitalize="words"
                    :enterkeyhint="mode === 'guest' ? 'go' : 'next'"
                    minlength="3"
                    maxlength="15"
                    required
                    @keydown.enter="mode === 'register' && focusNext($event)"
                />
            </div>
            <div v-if="mode !== 'guest'" class="auth-field" data-viewport-field>
                <label :for="`${id}-password`"
                    ><span v-if="step" class="field-step">{{ step.caption }}</span
                    >Password</label
                >
                <AuthPassword :id="`${id}-password`" v-model="password" :autocomplete="mode === 'register' ? 'new-password' : 'current-password'" enterkeyhint="go" required />
            </div>
            <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
            <div class="auth-actions">
                <button v-if="step?.next" class="auth-submit" type="button" @click="advance(step.input, step.next)">Next <UiIcon name="arrow" /></button>
                <button v-else class="auth-submit" type="submit" :disabled="busy" :aria-busy="busy">
                    <span v-if="busy" class="spinner" aria-hidden="true" />
                    <span>{{ submitLabel }}</span>
                    <UiIcon v-if="!busy" name="arrow" />
                </button>
                <button v-if="step" class="hide-keyboard" type="button" aria-label="Done typing" title="Hide keyboard" @click="finishEditing">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <rect x="2" y="3" width="20" height="13" rx="2" />
                        <path d="M6 7h.1M10 7h.1M14 7h.1M18 7h.1M8 12h8M9 19l3 2.5 3-2.5" />
                    </svg>
                </button>
                <UiKeyboardDone v-else-if="compact" @click="finishEditing" />
            </div>
        </form>
    </div>
</template>

<script setup lang="ts">
const options = [
    { mode: "login", label: "Sign in", icon: "user" },
    { mode: "guest", label: "Play as guest", icon: "compass" },
    { mode: "register", label: "Create account", icon: "plus" },
] as const;
const mode = defineModel<(typeof options)[number]["mode"]>("mode", { required: true });
const emit = defineEmits<{ submitting: []; authenticated: [] }>();
const auth = useAuthStore();
const id = useId();
const form = useTemplateRef("form");
const root = useTemplateRef("root");
const route = useRoute();
const { zoomed, measurements } = useMobileViewport();
const { field, visibleHeight, editingHeightLoss, landscape, finishEditing } = useViewportForm(root);
const compact = computed(() => {
    if (!field.value || zoomed.value) return false;
    return (editingHeightLoss.value >= 64 && visibleHeight.value < 540) || (measurements.value?.coarsePointer && visibleHeight.value < 380);
});
const short = computed(() => compact.value && visibleHeight.value < 240);
// Taller keyboards can leave room for only one field. Keep the native
// controls mounted for autofill, validation, Tab and IME Next.
const step = computed(() => {
    const input = field.value;
    if (!input || !form.value || !compact.value || routeLobbyId(route)) return;
    const horizontal = landscape.value && (measurements.value?.layoutWidth ?? 0) >= 560;
    const requiredHeight = horizontal ? 180 : { register: 370, login: 290, guest: 190 }[mode.value];
    if (visibleHeight.value >= requiredHeight) return;
    const fields = Array.from(form.value.querySelectorAll("input"));
    const index = fields.findIndex((element) => element === input);
    const current = fields[index];
    if (!current) return;
    const caption = fields.length === 1 ? "Play as guest" : `${mode.value === "register" ? "Sign up" : "Sign in"} · ${index + 1} of ${fields.length}`;
    // Resizing the whole page for the keyboard can flip the CSS orientation on a portrait phone.
    const layout = visibleHeight.value >= 190 ? "stacked" : "row";
    return { input: current, previous: fields[index - 1], next: fields[index + 1], caption, layout };
});
const username = ref("");
const displayName = ref("");
const loginPassword = ref("");
const registerPassword = ref("");
const passwordField = computed(() => (mode.value === "register" ? registerPassword : loginPassword));
const password = computed({ get: () => passwordField.value.value, set: (value) => (passwordField.value.value = value) });
const busy = ref(false);
const error = ref("");
const submitLabel = computed(() => {
    if (mode.value === "guest") return busy.value ? "Joining as guest…" : "Continue as guest";
    if (mode.value === "register") return busy.value ? "Creating account…" : "Create account";
    return busy.value ? "Signing in…" : "Sign in";
});
let mounted = true;

watch(mode, () => (error.value = ""));
onBeforeUnmount(() => {
    mounted = false;
});

function keepEditing(event: PointerEvent) {
    // Let the eye and the step controls act before a blur dismisses the IME.
    if (compact.value && event.target instanceof Element && event.target.closest("button")) event.preventDefault();
}

function advance(input: HTMLInputElement, next?: HTMLInputElement) {
    if (input.reportValidity()) next?.focus({ preventScroll: true });
}

function focusNext(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || !(event.target instanceof HTMLInputElement)) return;
    const fields = Array.from(form.value?.querySelectorAll("input") ?? []);
    event.preventDefault();
    advance(event.target, fields[fields.indexOf(event.target) + 1]);
}

async function submit() {
    if (busy.value) return;
    // Let the keyboard commit its current word before reading the model.
    if (compact.value) finishEditing();
    const kind = mode.value;
    const name = displayName.value.trim();
    if (kind === "register" && username.value.trim().length < 3) {
        error.value = "Enter a username of at least 3 characters.";
        if (step.value) finishEditing();
        else form.value?.querySelector<HTMLInputElement>('[name="username"]')?.focus();
        return;
    }
    if (kind !== "login" && (name.length < 3 || name.length > 15)) {
        error.value = "Enter a display name of 3–15 characters.";
        if (step.value) finishEditing();
        else form.value?.querySelector<HTMLInputElement>('[name="displayname"]')?.focus();
        return;
    }

    error.value = "";
    busy.value = true;
    emit("submitting");
    try {
        if (kind === "login") await auth.login(username.value, loginPassword.value);
        else if (kind === "register") await auth.register(username.value, registerPassword.value, name);
        else await auth.register(null, null, name);
        if (!mounted) return;
        loginPassword.value = "";
        registerPassword.value = "";
        emit("authenticated");
    } catch (cause) {
        if (!mounted) return;
        if (step.value) finishEditing();
        const message = cause instanceof Error ? cause.message.toLowerCase() : "";
        if (message === "invalid credentials") error.value = "Username or password is incorrect.";
        else if (message.startsWith("could not create user;")) error.value = "Check your account details or try a different username.";
        else if (message.startsWith("could not create guest;")) error.value = "Check your display name and try again.";
        else if (cause instanceof TypeError) error.value = "Could not connect. Try again.";
        else error.value = "Authentication failed. Try again.";
    } finally {
        busy.value = false;
    }
}
</script>

<style>
.auth-surface.auth-dialog[open],
.auth-surface.auth-card {
    --auth-pad: clamp(0.9rem, 2.5vw, 1.45rem);
    overflow: auto;
    overscroll-behavior: contain;
    scroll-padding-block: 4rem 0.5rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.4rem;
    background: var(--gb-surface);
    box-shadow: 0 24px 80px #0108119c;
    color: var(--gb-text);
}
.auth-surface:has([data-auth-compact]) {
    --auth-pad: 0.65rem;
    background: var(--gb-surface);
    border-radius: 0.85rem;
}
@media (orientation: landscape) and (max-height: 500px) {
    .auth-surface.auth-dialog[open],
    .auth-surface.auth-card {
        --auth-pad: 0.75rem;
    }
}
@media (max-height: 470px) and (orientation: portrait), (max-height: 320px) and (orientation: landscape) {
    .auth-surface.auth-dialog[open],
    .auth-surface.auth-card {
        --auth-pad: 0.5rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .auth-surface.auth-dialog[open],
    .auth-surface.auth-card {
        animation: auth-surface-in 235ms cubic-bezier(0.2, 0.75, 0.24, 1);
    }
}
@keyframes auth-surface-in {
    from {
        opacity: 0;
        transform: translateY(5px);
    }
}
.first-guess .auth-surface.auth-card {
    background: var(--gb-menu-panel);
    border-radius: 1.5rem;
    border: 1px solid var(--gb-menu-border);
    box-shadow: 0 24px 80px #0108119c;
    backdrop-filter: blur(12px);
}
.first-guess .auth-surface:has([data-auth-strip]) {
    border-radius: 1rem;
}
.first-guess .auth-surface {
    --auth-heading: 850 clamp(1.3rem, 5vw, 1.7rem) / 1.1 var(--gb-font-display);
}
@media (max-width: 740px), (orientation: landscape) and (max-height: 540px) {
    .first-guess .auth-surface {
        --auth-heading: 810 1.25rem / 1.15 var(--gb-font-display);
    }
}
</style>

<style scoped>
.auth-experience {
    --auth-lime: #c8ff81;
    --auth-mint: #6be5ad;
    --auth-line: #a5ead83b;
    display: grid;
    gap: 0.9rem;
    min-width: 0;
}
.auth-brand {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    color: #f8fafc;
    font: italic 900 1.55rem/1 var(--gb-font-display);
    letter-spacing: -0.065em;
}
.auth-brand strong {
    color: var(--auth-lime);
}
.auth-modes {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.25rem;
    padding: 0.25rem;
    border: 1px solid var(--auth-line);
    border-radius: 0.95rem;
    background: #031c1bcc;
}
.auth-modes button {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 0.3rem;
    min-block-size: 44px;
    min-inline-size: 0;
    padding: 0.2rem;
    border: 1px solid transparent;
    border-radius: 0.65rem;
    color: #d8eee7;
    font-size: 0.8rem;
    font-weight: 700;
    line-height: 1.15;
}
.auth-modes .ui-icon {
    width: 1rem;
    height: 1rem;
    flex: none;
    color: var(--auth-mint);
}
.auth-modes button[aria-pressed="true"] {
    border-color: #c8ff818c;
    background: linear-gradient(145deg, #a4f55f37, #2a885754);
    box-shadow: inset 0 1px #e1ffbb3d;
    color: #f1ffd9;
}
.auth-modes button[aria-pressed="true"] .ui-icon {
    color: var(--auth-lime);
}
.auth-form {
    display: grid;
    gap: 0.7rem;
    min-width: 0;
}
.auth-actions {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    gap: 0.35rem;
}
.auth-actions .auth-submit {
    flex: 1;
}
.auth-experience[data-auth-short] .auth-form {
    gap: 0.35rem;
}
.auth-field {
    display: grid;
    gap: 0.28rem;
    min-width: 0;
}
.auth-field label {
    font-size: 0.8rem;
    font-weight: 700;
    color: #dceee9;
}
.auth-field :deep(.input) {
    width: 100%;
    min-height: 48px;
    border: 1px solid var(--auth-line);
    border-radius: 0.72rem;
    background: #072e2be6;
    color: #f8fafc;
    font-size: max(16px, 1rem);
}
.auth-field :deep(.input:focus) {
    border-color: var(--auth-mint);
    outline: 2px solid #6be5ad8f;
    outline-offset: 1px;
}
.auth-field :deep(.password-field button) {
    inset-block-start: 2px;
    min-width: 44px;
    min-height: 44px;
    border-radius: 0.6rem;
    color: #cce8df;
}
.auth-error {
    margin: 0;
    padding: 0.45rem 0.65rem;
    border-radius: 0.5rem;
    background: #65333766;
    color: #ffd2cf;
    font-size: 0.85rem;
}
.auth-submit {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    min-height: 48px;
    margin-top: 0.15rem;
    padding: 0.35rem 0.65rem;
    border: 1px solid var(--gb-scenic-action-border);
    border-radius: 0.8rem;
    background: var(--gb-scenic-action-fill);
    box-shadow: var(--gb-scenic-action-shadow);
    color: var(--gb-scenic-action-ink);
    font-weight: 800;
}
.auth-submit .spinner {
    color: inherit;
}
.auth-submit:disabled {
    cursor: wait;
}
[data-auth-compact="true"] .auth-brand,
[data-auth-compact="true"] .auth-modes {
    display: none;
}
[data-auth-compact="true"] .auth-field {
    gap: 0.15rem;
}
[data-auth-compact="true"] .auth-field :deep(.input),
[data-auth-compact="true"] .auth-submit {
    min-height: 44px;
}
[data-auth-compact="true"] .auth-field :deep(.password-field button) {
    inset-block-start: 0;
}
@media (hover: hover) {
    .auth-modes button:enabled:hover {
        border-color: #a5ead88c;
        background-color: #235647;
    }
    .auth-submit:enabled:hover {
        box-shadow: var(--gb-scenic-action-hover-shadow);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .auth-form {
        animation: auth-form-in 180ms ease-out;
    }
    .auth-submit,
    .auth-modes button {
        transition:
            box-shadow 150ms,
            background-color 150ms,
            border-color 150ms,
            transform 150ms;
    }
    .auth-submit:enabled:active {
        transform: translateY(1px);
    }
}
@keyframes auth-form-in {
    from {
        opacity: 0;
        transform: translateY(3px);
    }
}
@media (max-width: 420px) {
    .auth-modes button {
        flex-direction: column;
        gap: 0.2rem;
    }
}
@media (orientation: landscape) and (max-height: 500px) and (min-width: 560px) {
    .auth-experience,
    .auth-form {
        gap: 0.55rem 0.7rem;
    }
    .auth-brand {
        display: none;
    }
    .auth-form {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .auth-error {
        grid-column: 1 / -1;
    }
    .auth-submit {
        align-self: end;
    }
}
@media (max-height: 470px) and (orientation: portrait), (max-height: 320px) and (orientation: landscape) {
    .auth-brand {
        display: none;
    }
    .auth-form {
        gap: 0.45rem 0.7rem;
    }
    .auth-field {
        gap: 0.15rem;
    }
    .auth-field :deep(.input),
    .auth-submit {
        min-height: 44px;
    }
    .auth-field :deep(.password-field button) {
        inset-block-start: 0;
    }
}
@media (min-width: 560px) and (max-height: 320px) and (orientation: landscape) {
    .auth-experience {
        gap: 0.4rem;
    }
    .auth-modes {
        padding: 0.125rem;
    }
    .auth-form--register {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}
@media (min-width: 560px) {
    .auth-experience[data-auth-short] .auth-form--register {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}
.first-guess .auth-experience {
    --auth-line: var(--gb-line);
    --auth-lime: var(--gb-accent);
    --auth-mint: var(--gb-muted);
}
.first-guess .auth-brand {
    display: none;
}
.first-guess .auth-modes {
    grid-template-columns: 0.75fr 1.05fr 1.2fr;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-bg);
}
.first-guess .auth-modes button {
    border-radius: inherit;
    color: var(--gb-muted);
    background: transparent;
    box-shadow: none;
    font-weight: 750;
    letter-spacing: -0.02em;
}
.first-guess .auth-modes button:enabled:hover {
    border-color: var(--gb-line);
    background: var(--gb-raised);
}
.first-guess .auth-modes button[aria-pressed="true"] {
    background: var(--gb-raised);
    border-color: #bcfb6480;
    color: var(--gb-accent);
}
.first-guess .auth-field label {
    color: var(--gb-text);
}
.first-guess .auth-field :deep(.input) {
    border-radius: var(--gb-radius);
    background: var(--gb-bg);
}
.first-guess .auth-field :deep(.input:focus) {
    border-color: var(--gb-accent);
    outline-color: #bcfb6466;
}
.first-guess .auth-field :deep(.password-field button) {
    color: var(--gb-muted);
}
.first-guess .auth-submit {
    border-radius: 999px;
    font-weight: 850;
    letter-spacing: -0.02em;
    margin-top: 0.5rem;
}
.first-guess [data-auth-compact] .auth-submit {
    margin-top: 0;
}
.first-guess [data-auth-compact] .auth-actions {
    align-items: stretch;
}
.first-guess [data-auth-compact] .auth-form:not(:has(.field-mark, .field-back)) {
    gap: 0.5rem;
}
@media (orientation: landscape) and (max-height: 500px) and (min-width: 560px) {
    .first-guess .auth-form--register {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}
@media (max-width: 540px) {
    .first-guess .auth-modes .ui-icon {
        display: none;
    }
    .first-guess .auth-modes button {
        font-size: clamp(0.75rem, 3.2vw, 0.8125rem);
        text-wrap: balance;
    }
}
@media (min-height: 540px) {
    .first-guess .auth-experience:not([data-auth-compact]) {
        gap: 1.35rem;
    }
    .first-guess .auth-experience:not([data-auth-compact]) .auth-form {
        gap: 1rem;
    }
    .first-guess .auth-experience:not([data-auth-compact]) .auth-submit {
        min-height: 52px;
    }
}
/* One landscape keyboard row. Stack the native fields in the same grid cell
   so changing focus never moves the caret outside the visible viewport. */
.auth-experience[data-auth-strip] .auth-form {
    grid-template-columns: 44px minmax(0, 1fr) auto;
    align-items: center;
    gap: clamp(4px, 1vw, 10px);
}
[data-auth-strip] .auth-field {
    grid-area: 1 / 2;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: clamp(8px, 2vw, 18px);
    align-items: center;
}
[data-auth-strip] .auth-field:not(:focus-within) {
    clip-path: inset(50%);
    pointer-events: none;
}
[data-auth-strip] .auth-field label {
    display: grid;
    gap: 2px;
    font-size: 0.9375rem;
    font-weight: 750;
    line-height: 1.2;
}
.field-step {
    font-size: 0.75rem;
    color: var(--gb-muted);
    font-weight: 550;
}
.field-mark,
.field-back {
    grid-area: 1 / 1;
    justify-self: center;
}
.field-back,
.hide-keyboard {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    background: transparent;
    border-radius: var(--gb-radius);
    color: var(--gb-text);
}
.field-back .ui-icon {
    rotate: 180deg;
}
.hide-keyboard svg {
    width: 22px;
}
.field-back:active,
.hide-keyboard:active {
    background: var(--gb-raised);
}
[data-auth-strip] .auth-actions {
    grid-area: 1 / 3;
    flex-wrap: nowrap;
}
[data-auth-strip] .auth-actions .auth-submit {
    margin: 0;
    min-width: 44px;
    padding: 0.25rem 1rem;
    font-size: 0.9rem;
    white-space: nowrap;
    box-shadow: inset 0 1px 2px #ffffffa8;
}
[data-auth-strip] .auth-error {
    display: none;
}
@media (max-width: 650px) {
    [data-auth-strip] .auth-actions .auth-submit {
        padding-inline: 0.65rem;
        font-size: 0.8125rem;
        white-space: normal;
        line-height: 1.2;
        max-width: 7rem;
    }
    [data-auth-strip] .auth-submit .ui-icon {
        display: none;
    }
}
@media (max-width: 480px) {
    [data-auth-strip] .auth-actions .auth-submit {
        max-width: 4.875rem;
        padding-inline: 0.2rem;
    }
    [data-auth-strip] .auth-field label {
        font-size: 0.8125rem;
    }
    .field-step {
        font-size: 0.65rem;
    }
}
.auth-experience[data-auth-strip="stacked"] .auth-form {
    grid-template-columns: 44px minmax(0, 1fr);
    grid-template-rows: auto auto;
    gap: 0.625rem;
    padding-block: 0.5rem;
}
[data-auth-strip="stacked"] .auth-field {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.3rem;
}
[data-auth-strip="stacked"] .auth-field label {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
}
[data-auth-strip="stacked"] .field-step {
    order: 1;
}
[data-auth-strip="stacked"] .auth-actions {
    grid-area: 2 / 1 / 3 / -1;
}
[data-auth-strip="stacked"] .auth-actions .auth-submit {
    max-width: none;
}
</style>
