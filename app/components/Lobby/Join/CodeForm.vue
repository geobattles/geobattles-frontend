<template>
    <form class="code-form" :class="{ compact, 'single-row': singleRow }" aria-label="Join with a game code" @submit.prevent="emit('submit')">
        <LobbyJoinCodeInput
            ref="input"
            v-model="code"
            class="code-field"
            :readonly="status === 'joining'"
            :invalid="!!error"
            :describedby="error ? errorId : helpId"
            @error="emit('error', $event)"
            @composing="emit('composing', $event)"
            @edit="emit('edit')"
        />
        <div :id="helpId" role="status" aria-atomic="true" :class="{ 'sr-only': !!error }">
            <p v-if="busy" class="join-status"><span class="spinner" aria-hidden="true" />{{ status === "checking" ? "Checking code…" : "Joining…" }}</p>
            <p v-else-if="status === 'found'" class="join-status"><UiIcon name="check" />Lobby found</p>
            <p v-else-if="!error" class="code-help">Enter 4 characters or paste an invite link.</p>
        </div>
        <p v-if="error" :id="errorId" class="code-error" role="alert"><UiIcon name="info" />{{ error }}</p>
        <button v-if="canSubmit" class="scenic-button scenic-button-primary retry-code" type="submit" @pointerdown.prevent>
            {{ retry ? "Try again" : "Join lobby" }}
        </button>
        <button class="browse-lobbies" type="button" :disabled="busy" @click="emit('browse')">Browse open lobbies <UiIcon name="arrow" /></button>
    </form>
</template>

<script setup lang="ts">
import { isLobbyCode } from "~/utils/lobbyCode";

const props = defineProps<{
    status?: "checking" | "joining" | "found";
    error?: string;
    /** The last attempt failed, so submitting repeats it. */
    retry?: boolean;
    /** Waiting for the player to sign in. */
    pending?: boolean;
    /** The software keyboard is up. */
    compact?: boolean;
    singleRow?: boolean;
}>();
const code = defineModel<string>({ required: true });
const emit = defineEmits<{ submit: []; error: [message: string]; composing: [preview: string]; edit: []; browse: [] }>();
const input = useTemplateRef("input");
const id = useId();
const errorId = id + "-error";
const helpId = id + "-help";
const busy = computed(() => props.status === "checking" || props.status === "joining");
const canSubmit = computed((): boolean => !props.pending && (input.value?.compositionComplete ?? (!busy.value && (!props.error || !!props.retry) && isLobbyCode(code.value))));

defineExpose({
    focus: () => input.value?.focus(),
    blur: () => input.value?.blur(),
    finishComposition: () => input.value?.finishComposition() ?? false,
});
</script>

<style scoped>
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
.code-field {
    width: min(100%, 22rem);
}
.join-status,
.code-error,
.browse-lobbies {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    gap: 0.5em;
    line-height: 1.25;
}
.join-status {
    color: var(--gb-accent);
    font-weight: 650;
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
.browse-lobbies {
    min-height: 44px;
    padding: 0.35rem 0.5rem;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--gb-text);
    font-size: 0.875rem;
    font-weight: 780;
    letter-spacing: -0.025em;
}
.browse-lobbies .ui-icon {
    width: 1.22em;
    height: 1.22em;
    flex: none;
}
.browse-lobbies:enabled:hover {
    color: var(--gb-accent);
}
@media (max-width: 540px) {
    .code-form {
        gap: 0.75rem;
        padding-block: 0.75rem;
    }
    .code-field {
        max-width: 18rem;
    }
    .code-help,
    .code-error {
        font-size: 0.8125rem;
    }
}
@media (max-width: 540px), (max-height: 540px) {
    .browse-lobbies {
        display: none;
    }
}
@media (max-height: 410px) {
    .code-form {
        padding-top: 0;
        gap: 0.45rem;
    }
}
.compact {
    padding-block: 0;
    gap: 0.65rem;
}
.compact .browse-lobbies {
    display: none;
}
.compact :is(.code-error, .join-status) {
    font-size: 0.875rem;
}
.compact .retry-code {
    min-height: 44px;
    width: min(100%, 18rem);
}
.single-row {
    grid-template-columns: minmax(0, 1fr) minmax(6rem, 0.75fr) auto;
    gap: 0.35rem;
    align-items: center;
}
.single-row :is(.code-error, .join-status, .code-help) {
    font-size: 0.8rem;
}
.single-row .code-error .ui-icon {
    display: none;
}
.single-row .retry-code {
    width: auto;
    padding-inline: 0.8rem;
    font-size: 0.8125rem;
}
@media (prefers-reduced-motion: no-preference) {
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
}
</style>
