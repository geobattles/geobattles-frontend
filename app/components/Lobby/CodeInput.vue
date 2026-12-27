<template>
    <div class="lobby-code" :class="{ 'code-complete': complete, 'code-invalid': invalid, 'code-pending': readonly }" data-viewport-field>
        <label :for="id" class="sr-only">Game code</label>
        <div class="code-cells" aria-hidden="true">
            <span
                v-for="index in 4"
                :key="index"
                class="code-cell"
                :class="{ 'cell-current': caret === index - 1, 'cell-selected': index - 1 >= selection.start && index - 1 < selection.end }"
            >
                <Transition name="code-character">
                    <span v-if="visibleCode[index - 1]" :key="visibleCode[index - 1]" class="code-glyph">{{ visibleCode[index - 1] }}</span>
                </Transition>
                <span v-if="!visibleCode[index - 1]" class="code-caret" />
            </span>
        </div>
        <input
            :id="id"
            ref="field"
            class="code-native"
            type="text"
            inputmode="text"
            enterkeyhint="go"
            autocapitalize="characters"
            autocomplete="off"
            autocorrect="off"
            spellcheck="false"
            :value="composingText ?? code"
            :readonly="readonly"
            :aria-invalid="invalid || undefined"
            :aria-describedby="describedby"
            @input="onInput"
            @compositionstart="startComposition"
            @compositionend="finishComposition"
            @change="finishComposition"
            @paste.prevent="onPaste"
            @select="syncSelection"
            @focus="syncSelection"
            @keyup="syncSelection"
            @click="placeCaret"
        />
    </div>
</template>

<script setup lang="ts">
import { isLobbyCode, normalizeLobbyCode, parseLobbyCode, readLobbyCodeInput } from "~/utils/lobbyCode";

const props = defineProps<{ readonly?: boolean; invalid?: boolean; describedby?: string }>();
const code = defineModel<string>({ required: true });
const emit = defineEmits<{ error: [message: string]; edit: []; composing: [preview: string] }>();
const id = useId();
const field = useTemplateRef("field");
const selection = reactive({ start: 0, end: 0 });
// The keyboard owns the raw input during composition. Only the decorative cells uppercase its preview.
const composingText = ref<string>();
const composingCaret = ref(0);
const composed = computed(() =>
    composingText.value === undefined ? undefined : readLobbyCodeInput(code.value, composingText.value, composingCaret.value, window.location.origin)
);
const visibleCode = computed(() => {
    if (!composed.value) return code.value;
    return "code" in composed.value ? composed.value.code : normalizeLobbyCode(composingText.value!);
});
const complete = computed(() => isLobbyCode(visibleCode.value));
const compositionComplete = computed(() => (composingText.value === undefined ? undefined : complete.value));
const caret = computed(() => Math.min(selection.start, 3));

function focus() {
    field.value?.focus({ preventScroll: true });
}

function blur() {
    field.value?.blur();
}

defineExpose({ focus, blur, compositionComplete, finishComposition });

function syncSelection() {
    selection.start = field.value?.selectionStart ?? 0;
    selection.end = field.value?.selectionEnd ?? selection.start;
}

function placeCaret(event: MouseEvent) {
    const input = field.value;
    if (!input) return;
    if (composingText.value === undefined && event.detail && !event.shiftKey && input.selectionStart === input.selectionEnd) {
        const bounds = input.getBoundingClientRect();
        const position = (event.clientX - bounds.left) / (bounds.width / 4);
        if (complete.value) {
            // A full input cannot accept another keystroke. Replace the tapped cell.
            const cell = Math.max(0, Math.min(Math.floor(position), 3));
            input.setSelectionRange(cell, cell + 1);
        } else {
            const caret = Math.max(0, Math.min(Math.round(position), code.value.length));
            input.setSelectionRange(caret, caret);
        }
    }
    syncSelection();
}

function trackComposition(input: HTMLInputElement) {
    composingText.value = input.value;
    composingCaret.value = input.selectionStart ?? input.value.length;
}

function onInput(event: Event) {
    if (composingText.value !== undefined || (event as InputEvent).isComposing) {
        const input = event.target as HTMLInputElement;
        trackComposition(input);
        const result = composed.value!;
        // Wait for four characters: shorter previews can still become valid.
        if ("error" in result && input.value.length >= 4) emit("error", result.error);
        else emit("composing", complete.value ? visibleCode.value : "");
        syncSelection();
        return;
    }
    commitInput(event.target as HTMLInputElement);
}

function startComposition(event: Event) {
    emit("composing", "");
    trackComposition(event.target as HTMLInputElement);
    syncSelection();
}

function finishComposition() {
    if (composingText.value === undefined || !field.value) return false;
    composingText.value = undefined;
    commitInput(field.value, true);
    return true;
}

function commitInput(input: HTMLInputElement, fromComposition = false) {
    const result = readLobbyCodeInput(code.value, input.value, input.selectionStart ?? input.value.length, window.location.origin);
    if ("error" in result) {
        input.value = code.value;
        input.setSelectionRange(selection.start, selection.end);
        emit("error", result.error);
        return;
    }
    const { code: value, caret: position } = result;
    if (input.value !== value) {
        input.value = value;
        input.setSelectionRange(position, position);
    }
    // Starting a composition cancels an outstanding lookup, even if the final code stays the same.
    if (code.value !== value || fromComposition) {
        code.value = value;
        emit("edit");
    }
    syncSelection();
}

function onPaste(event: ClipboardEvent) {
    if (props.readonly) return;
    const result = parseLobbyCode(event.clipboardData?.getData("text") ?? "", window.location.origin);
    if ("error" in result) {
        emit("error", result.error);
        return;
    }
    composingText.value = undefined;
    code.value = result.code;
    if (field.value) {
        field.value.value = result.code;
        field.value.setSelectionRange(result.code.length, result.code.length);
    }
    emit("edit");
    syncSelection();
}
</script>

<style scoped>
.lobby-code {
    --cell-gap: clamp(0.3rem, 1.7vw, 0.7rem);
    --cell-width: calc((100cqw - var(--cell-gap) * 3) / 4);
    --code-font: 800 clamp(1.5rem, 7vw, 2.125rem) / 1 var(--gb-font-mono);
    position: relative;
    min-width: 0;
    container-type: inline-size;
}
.code-cells {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--cell-gap);
}
.code-cell {
    display: grid;
    place-items: center;
    min-height: var(--code-height, clamp(3.5rem, 9dvh, 5rem));
    border: 1px solid var(--gb-line);
    border-radius: clamp(0.75rem, 4cqw, 1rem);
    background: #020b14a8;
    color: var(--gb-text);
    font: var(--code-font);
    user-select: none;
}
.code-glyph,
.code-caret {
    grid-area: 1 / 1;
}
.code-caret {
    width: 2px;
    height: 0.95em;
    border-radius: 2px;
    background: currentColor;
    color: var(--gb-accent);
    opacity: 0;
}
.code-cell:not(.cell-current) .code-caret,
.lobby-code:not(:focus-within) .code-caret {
    width: 0.45em;
    height: 3px;
    color: var(--gb-muted);
    opacity: 0.45;
}
.code-character-leave-active {
    display: none;
}
.code-complete .code-cell {
    border-color: var(--gb-accent);
}
.lobby-code:not(.code-invalid, .code-pending):focus-within .cell-current,
.lobby-code:not(.code-invalid, .code-pending):focus-within .cell-selected {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
    box-shadow:
        0 0 0 1px var(--gb-accent),
        0 0 14px #bcfb643d;
}
.lobby-code:not(.code-invalid, .code-pending):focus-within .cell-selected {
    color: var(--gb-on-accent);
    background: var(--gb-accent);
}
.lobby-code:not(.code-pending):focus-within .cell-current .code-caret {
    opacity: 1;
}
.code-invalid .code-cell {
    border-color: var(--gb-danger);
    background: #38222a;
}
.code-invalid:focus-within :is(.cell-current, .cell-selected) {
    box-shadow: 0 0 0 2px var(--gb-danger);
}
.code-invalid .code-caret {
    color: var(--gb-danger);
}
.code-pending .code-cell {
    color: var(--gb-accent);
}
@media (prefers-reduced-motion: no-preference) {
    .code-cell {
        transition:
            background-color 160ms,
            border-color 160ms,
            box-shadow 160ms;
    }
    .code-invalid .code-cells {
        animation: code-rejected 240ms ease-out;
    }
    .code-character-enter-active {
        animation: code-letter-in 200ms cubic-bezier(0.18, 0.7, 0.32, 1) both;
    }
    .code-cell:has(.code-character-enter-active) {
        animation: code-cell-in 230ms ease-out;
    }
}
@keyframes code-rejected {
    25%,
    75% {
        transform: translateX(-3px);
    }
    50% {
        transform: translateX(3px);
    }
}
@keyframes code-letter-in {
    from {
        opacity: 0;
        transform: translateY(0.22em) scale(0.8);
    }
    65% {
        transform: translateY(-0.04em) scale(1.06);
    }
    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}
@keyframes code-cell-in {
    from {
        box-shadow: inset 0 0 16px #bcfb644d;
    }
}
.code-native {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: var(--gb-radius);
    outline: none;
    background: transparent;
    color: transparent;
    /* Chromium may paint an opaque IME highlight over transparent text. */
    opacity: 0;
    caret-color: transparent;
    padding: 0;
    padding-inline-start: calc((var(--cell-width) - 1ch) / 2);
    font: var(--code-font);
    letter-spacing: calc(var(--cell-width) + var(--cell-gap) - 1ch);
    -webkit-text-fill-color: transparent;
    forced-color-adjust: none;
}
.code-native:focus-visible {
    outline: none;
}
.code-native::selection {
    color: transparent;
    background: transparent;
}
@media (forced-colors: active) {
    .code-cell {
        color: CanvasText;
    }
    .lobby-code:not(.code-pending):focus-within .cell-current,
    .lobby-code:not(.code-pending):focus-within .cell-selected {
        border: 2px solid Highlight;
    }
}
</style>
