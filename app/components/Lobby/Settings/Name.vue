<template>
    <label class="name-setting" for="lobby-name" data-viewport-field>
        <span id="lobby-name-label" class="name-label">Lobby name</span>
        <input
            id="lobby-name"
            v-model="model"
            type="text"
            required
            pattern=".*\S.*"
            maxlength="80"
            placeholder="Name your lobby"
            autocapitalize="sentences"
            enterkeyhint="done"
            aria-labelledby="lobby-name-label"
            :aria-invalid="invalid || undefined"
            :aria-describedby="invalid ? 'lobby-name-error' : undefined"
        />
        <span class="name-pencil" aria-hidden="true"><UiIcon name="pencil" /></span>
        <span v-if="invalid" id="lobby-name-error" class="field-error" role="alert">Enter a lobby name.</span>
    </label>
</template>
<script setup lang="ts">
const model = defineModel<string>({ required: true });
const invalid = computed(() => !model.value.trim());
</script>

<style scoped>
.name-setting {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 32px;
    align-items: center;
    gap: 0.05rem 0.5rem;
    min-height: var(--setting-height);
    padding: 0.42rem 0.65rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: var(--setting-radius);
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    cursor: text;
    transition: border-color 140ms ease;
}
.name-setting:focus-within {
    border-color: var(--gb-accent);
    box-shadow: 0 0 0 2px #bcfb6433;
}
.name-label {
    grid-column: 1;
    color: var(--gb-muted);
    font-size: 0.8rem;
    font-weight: 700;
}
.name-setting input {
    grid-column: 1;
    min-width: 0;
    width: 100%;
    min-height: 30px;
    padding: 0;
    background: transparent;
    border: 0;
    border-radius: 0;
    color: inherit;
    font-size: 1rem;
    font-weight: 760;
}
.name-setting input:focus-visible {
    outline: none;
}
.name-pencil {
    grid-column: 2;
    grid-row: 1 / 3;
    display: grid;
    width: 30px;
    height: 30px;
    place-items: center;
    border-radius: 50%;
    background: var(--gb-raised);
    color: var(--gb-accent);
}
.name-pencil .ui-icon {
    width: 0.88rem;
    height: 0.88rem;
}
.name-setting .field-error {
    grid-column: 1 / -1;
    font-size: 0.8rem;
}
/* Short landscape: the label, name and pencil share one line. */
@media screen(phone-landscape) and (min-width: 560px) {
    .name-setting {
        grid-template-columns: auto minmax(0, 1fr) 32px;
        column-gap: 0.65rem;
    }
    .name-setting input {
        grid-column: 2;
    }
    .name-pencil {
        grid-column: 3;
        grid-row: 1;
    }
}
</style>
