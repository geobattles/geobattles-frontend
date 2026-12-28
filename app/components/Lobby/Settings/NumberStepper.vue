<template>
    <div class="number-setting" :class="{ 'is-stacked': stacked }" data-viewport-field>
        <div class="number-heading">
            <label :for="inputId">{{ label }}</label>
            <span class="number-bounds" :id="`${inputId}-bounds`" :role="invalid ? 'alert' : undefined">{{ invalid ? "Whole number " : "" }}{{ min }}–{{ max }}</span>
        </div>
        <div class="number-stepper">
            <button type="button" :aria-label="`Decrease ${label.toLowerCase()}`" :disabled="model <= min" @click="step(-1)"><span aria-hidden="true">−</span></button>
            <input
                :id="inputId"
                ref="input"
                v-model.number="inputValue"
                class="input number-input"
                type="number"
                :min="min"
                :max="max"
                step="1"
                required
                inputmode="numeric"
                enterkeyhint="done"
                :aria-invalid="invalid || undefined"
                :aria-describedby="`${inputId}-bounds`"
            />
            <button type="button" :aria-label="`Increase ${label.toLowerCase()}`" :disabled="model >= max" @click="step(1)"><span aria-hidden="true">+</span></button>
        </div>
    </div>
</template>
<script setup lang="ts">
const props = defineProps<{
    inputId: string;
    label: string;
    min: number;
    max: number;
    /** Put the label above the buttons where the section has two narrow columns. */
    stacked?: boolean;
}>();
const model = defineModel<number>({ required: true });
// Vue emits an empty string while a number field is cleared. Keep it
// visibly blank and invalid without passing a string to numeric parents.
const inputValue = computed<number | "">({
    get: () => (Number.isNaN(model.value) ? "" : model.value),
    set: (value) => (model.value = value === "" ? Number.NaN : value),
});
const invalid = computed(() => !Number.isInteger(model.value) || model.value < props.min || model.value > props.max);
const input = ref<HTMLInputElement | null>(null);
function step(direction: number) {
    const field = input.value;
    if (!field || field.matches(":disabled")) return;
    if (direction > 0) field.stepUp();
    else field.stepDown();
    if (Number.isFinite(field.valueAsNumber)) model.value = field.valueAsNumber;
}
</script>

<style scoped>
.number-setting {
    min-width: 0;
    display: flex;
    flex-flow: row wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem 0.65rem;
    padding: var(--setting-padding) 0;
}
.number-heading {
    display: flex;
    align-items: center;
    flex: 1 1 7rem;
    flex-wrap: wrap;
    gap: 0.22rem 0.45rem;
}
.number-heading label {
    color: var(--gb-text);
    font-size: var(--setting-number-label, var(--setting-label));
    font-weight: 740;
}
.number-bounds {
    padding: 0.06rem 0.4rem;
    border-radius: 999px;
    background: var(--gb-raised);
    color: var(--gb-accent);
    font-size: 0.72rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}
.number-bounds[role="alert"] {
    padding-inline: 0;
    background: transparent;
    color: var(--gb-danger);
}
.number-stepper {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr) 44px;
    align-items: center;
    width: 9.25rem;
    max-width: 100%;
    padding: 0.14rem;
    border: 1px solid var(--gb-line);
    border-radius: 999px;
    background: var(--gb-bg);
    color: var(--gb-text);
}
.number-stepper button {
    min-height: 44px;
    border: 0;
    border-radius: 50%;
    background: var(--gb-raised);
    color: var(--gb-accent);
    font-size: 1rem;
    font-weight: 800;
    line-height: 1;
}
.number-stepper button:enabled:hover {
    background: var(--gb-line);
    color: var(--gb-text);
}
.number-stepper button:disabled {
    opacity: 0.35;
}
.number-stepper > input.number-input {
    min-width: 0;
    min-height: 44px;
    padding: 0.1rem 0.15rem;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    text-align: center;
    font-size: 1rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    appearance: textfield;
}
.number-input::-webkit-inner-spin-button,
.number-input::-webkit-outer-spin-button {
    margin: 0;
    -webkit-appearance: none;
}
.number-stepper :focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: 2px;
}
@container chapter (max-width: 639px) {
    .is-stacked {
        flex-flow: column;
        align-items: stretch;
    }
    .is-stacked .number-heading {
        flex: none;
    }
    .is-stacked .number-stepper {
        width: 100%;
    }
}
</style>
