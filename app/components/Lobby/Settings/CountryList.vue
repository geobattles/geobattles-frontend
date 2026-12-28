<template>
    <div ref="list" class="country-list" :role="single ? 'radiogroup' : 'group'" :aria-label="single ? 'Country search results' : 'Custom country search results'">
        <label v-for="country in countries" :key="country.code" class="country-choice" :class="{ 'is-selected': isSelected(country.code) }">
            <input
                :type="single ? 'radio' : 'checkbox'"
                :name="name"
                :value="country.code"
                :checked="isSelected(country.code)"
                @change="emit('choose', country.code)"
                @keydown.enter.prevent="single && emit('choose', country.code)"
            />
            <span v-if="country.flag" class="country-flag" :style="country.flag" aria-hidden="true" />
            <span v-else class="country-flag flag-fallback" aria-hidden="true"><UiIcon name="globe" /></span>
            <span class="country-name">{{ country.name }}</span>
            <span class="country-code">{{ country.code }}</span>
            <span class="choice-mark" aria-hidden="true"><UiIcon v-if="isSelected(country.code)" name="check" /></span>
        </label>
        <div v-if="!countries.length" class="empty-results"><slot name="empty" /></div>
    </div>
</template>

<script setup lang="ts">
import type { CountryRow } from "~/composables/useCountrySearch";

defineProps<{ countries: CountryRow[]; name: string; single: boolean; isSelected: (code: string) => boolean }>();
const emit = defineEmits<{ choose: [code: string] }>();
const list = useTemplateRef("list");

defineExpose({
    /** Focuses the row at an index, the one before it, or the empty state's button. */
    focusRow(index: number) {
        const inputs = list.value?.querySelectorAll<HTMLInputElement>("input");
        (inputs?.[index] ?? inputs?.[index - 1] ?? list.value?.querySelector("button"))?.focus();
    },
    scrollToTop() {
        if (list.value) list.value.scrollTop = 0;
    },
    revealSelected() {
        const row = list.value?.querySelector("label.is-selected");
        if (!list.value || !row) return;
        const bounds = list.value.getBoundingClientRect();
        const choice = row.getBoundingClientRect();
        if (choice.top < bounds.top) list.value.scrollTop -= bounds.top - choice.top;
        else if (choice.bottom > bounds.bottom) list.value.scrollTop += choice.bottom - bounds.bottom;
    },
});
</script>

<style scoped>
.country-list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    flex: 1 1 0;
    gap: 0.22rem;
    min-height: 0;
    min-width: 0;
    padding: 0.26rem;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-gutter: stable;
    scrollbar-color: var(--gb-line) transparent;
    container: country-results / inline-size;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.78rem;
    background: var(--gb-bg);
    color: var(--gb-muted);
}
.country-choice {
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.42rem;
    min-height: 44px;
    padding: 0.2rem 0.46rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.54rem;
    background: var(--gb-surface);
    color: var(--gb-text);
    cursor: pointer;
    line-height: 1.15;
}
.country-choice:hover {
    background: var(--gb-raised);
}
.country-choice.is-selected {
    border-color: var(--settings-highlight);
    background: var(--gb-raised);
    color: var(--gb-accent);
}
.country-choice:has(input:focus-visible) {
    outline: 2px solid #d6ff99;
    outline-offset: -2px;
}
.country-choice input {
    position: absolute;
    inset-inline-end: 0.45rem;
    top: 50%;
    margin: 0;
    transform: translateY(-50%);
    opacity: 0;
}
.country-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.76rem;
    font-weight: 680;
}
.country-code {
    padding: 0.1rem 0.28rem;
    border-radius: 999px;
    background: var(--gb-bg);
    color: var(--gb-muted);
    font: 600 0.62rem/1.1 var(--gb-font-mono);
}
.choice-mark {
    display: grid;
    place-items: center;
    width: 17px;
    height: 17px;
    border: 1px solid #9cc8ba9c;
    border-radius: 5px;
    pointer-events: none;
}
.country-choice:has(input[type="radio"]) .choice-mark {
    border-radius: 50%;
}
.is-selected .choice-mark {
    border-color: #c5f295;
    background: #c5f295;
    color: #103724;
}
.choice-mark .ui-icon {
    width: 0.78rem;
    height: 0.78rem;
    animation: check-in 150ms ease-out;
}
@keyframes check-in {
    from {
        opacity: 0.25;
        transform: scale(0.7);
    }
}
.country-flag {
    display: grid;
    width: 32px;
    height: 24px;
    margin: -3.75px -5px;
    border-radius: 4px;
    transform: scale(0.6875);
    transform-origin: center;
    background-image: url("/images/flags32.webp");
    box-shadow:
        0 1px 3px #0006,
        inset 0 0 0 1px #fff2;
}
.flag-fallback {
    place-items: center;
    background: #204e41;
    color: #b5decd;
}
.flag-fallback .ui-icon {
    width: 1rem;
}
.empty-results {
    align-content: center;
    padding: 0.5rem;
    text-align: center;
    font-size: 0.76rem;
}
@container country-results (max-width: 235px) {
    .country-choice {
        grid-template-columns: auto minmax(0, 1fr) auto;
        gap: 0.36rem;
    }
    .country-code {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        overflow: hidden;
        clip-path: inset(50%);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .country-choice {
        transition:
            background-color 140ms,
            border-color 140ms,
            color 140ms;
    }
}
/* Phones: rows share one height, and a long name takes a second line inside it. */
@media screen(settings-column), screen(phone-landscape) {
    .country-list {
        gap: 2px;
        padding: 2px;
    }
    .country-choice {
        height: 2.75rem;
    }
    .country-name {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        font-size: 0.8125rem;
    }
}
@media screen(phone-landscape) {
    .country-list {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .empty-results {
        grid-column: 1 / -1;
    }
    .country-choice {
        gap: 0.25rem;
        padding: 0.15rem 0.3rem;
    }
    .country-code {
        font-size: 0.6875rem;
    }
    @container country-results (max-width: 480px) {
        .country-code {
            position: absolute;
            width: 1px;
            height: 1px;
            padding: 0;
            overflow: hidden;
            clip-path: inset(50%);
        }
    }
}
</style>
