<template>
    <div class="folio" :class="{ 'folio-reverse': reverse }">
        <nav class="folio-index" aria-label="Settings sections">
            <button
                v-for="section in sections"
                :key="section.id"
                type="button"
                class="index-entry"
                :data-entry="section.id"
                :aria-label="section.label"
                :aria-describedby="`${uid}-hint-${section.id}`"
                :aria-current="current === section.id ? 'page' : undefined"
                :aria-controls="`${uid}-${section.id}`"
                @click="open(section.id)"
            >
                <span class="index-mark" aria-hidden="true"><UiIcon :name="section.icon" /></span>
                <span class="index-copy"
                    ><strong v-if="section.id === 'scoring'">Scoring<span class="index-extra"> &amp; powerups</span></strong
                    ><strong v-else>{{ section.label }}</strong
                    ><small :id="`${uid}-hint-${section.id}`">{{ section.summary }}</small></span
                >
            </button>
        </nav>
        <div class="folio-page">
            <div class="folio-heading">
                <h3 ref="heading" tabindex="-1">{{ activeSection.id === "map" ? "Map Selection" : activeSection.label }}</h3>
            </div>
            <section
                v-for="section in sections"
                :id="`${uid}-${section.id}`"
                :key="section.id"
                v-show="current === section.id"
                class="folio-leaf"
                data-viewport-scroll
                :inert="current !== section.id"
                :aria-label="section.label"
                :data-section="section.id"
            >
                <slot v-if="visited.has(section.id)" :name="section.id" />
            </section>
        </div>
    </div>
</template>
<script setup lang="ts">
export type SettingsChapter = "lobby" | "rounds" | "map" | "scoring";
export interface SettingsSection {
    id: SettingsChapter;
    label: string;
    summary: string;
    icon: string;
}

const props = defineProps<{ sections: SettingsSection[] }>();
const uid = useId();
const heading = ref<HTMLElement | null>(null);
const current = ref<SettingsChapter>("lobby");
// Keep required native fields (including the bounded round/guess steppers) in
// the form from the start. The atlas and score preview can wait until first
// use. Hidden chapters stay inert.
const visited = reactive(new Set<SettingsChapter>(["lobby", "rounds"]));
const activeSection = computed(() => props.sections[position(current.value)]!);
const reverse = ref(false);
function position(id: SettingsChapter) {
    return props.sections.findIndex((section) => section.id === id);
}
async function open(id: SettingsChapter) {
    reverse.value = position(id) < position(current.value);
    visited.add(id);
    current.value = id;
    await nextTick();
    heading.value?.focus({ preventScroll: true });
}
defineExpose({ open, current });
</script>
<style scoped>
.folio {
    display: grid;
    flex: 1 1 auto;
    grid-template-columns: minmax(10.75rem, 30%) minmax(0, 1fr);
    width: 100%;
    /* The dialog sets auto when the folio fills a fixed height. */
    height: var(--folio-height, min(36rem, calc(100dvh - 8rem)));
    min-height: 0;
    overflow: hidden;
    border-top: 1px solid var(--gb-menu-border);
}
.folio-index,
.folio-leaf {
    min-width: 0;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--gb-line) transparent;
}
.folio-index {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem;
    border-right: 1px solid var(--gb-menu-border);
    background:
        linear-gradient(to bottom, var(--gb-surface) 38%, var(--gb-menu-panel) 65%, #06162466),
        url("/images/orbit-night.webp") 60% bottom / auto 60% no-repeat var(--gb-bg);
}
.index-entry {
    position: relative;
    width: 100%;
    min-height: 44px;
    padding: 0.8rem 1rem 0.8rem 0.52rem;
    display: grid;
    grid-template-columns: 1.65rem minmax(0, 1fr);
    align-items: center;
    text-align: start;
    gap: 0.48rem;
    background: transparent;
    color: var(--gb-text);
    border: 1px solid transparent;
    border-radius: 0.74rem;
    transition:
        background-color 140ms ease,
        border-color 140ms ease;
}
.index-entry:hover {
    background: var(--gb-raised);
}
.index-entry[aria-current] {
    border-color: var(--settings-highlight);
    background: var(--gb-raised);
    color: var(--gb-accent);
}
.index-entry:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: -2px;
}
.index-mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.65rem;
    height: 1.65rem;
    color: var(--gb-muted);
}
[aria-current] > .index-mark {
    color: inherit;
}
.index-mark .ui-icon {
    width: 1.1rem;
    height: 1.1rem;
}
.index-copy {
    min-width: 0;
    display: grid;
    gap: 0.25rem;
}
.index-copy strong {
    font-size: 0.92rem;
    line-height: 1.2;
    font-weight: 760;
}
.index-copy small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--gb-muted);
    font-size: 0.78rem;
    line-height: 1.25;
}
.folio-page {
    display: flex;
    min-width: 0;
    min-height: 0;
    flex-direction: column;
    background: var(--gb-surface);
}
.folio-heading {
    display: flex;
    align-items: center;
    flex: none;
    min-height: 3.25rem;
    margin: 0 0.95rem;
    border-bottom: 1px solid var(--gb-menu-border);
}
.folio-heading h3 {
    font: 800 1.08rem / 1.15 var(--gb-font-display);
    letter-spacing: -0.03em;
    text-transform: lowercase;
}
.folio-heading h3::first-letter {
    text-transform: uppercase;
}
.folio-heading h3:focus {
    outline: none;
}
.folio-heading h3:focus-visible {
    text-decoration: underline;
    text-decoration-color: var(--gb-accent);
    text-underline-offset: 4px;
}
.folio-leaf {
    padding: 0.55rem 1.05rem 0.8rem;
    flex: 1;
}
.folio-leaf[data-section="map"] {
    container-type: size;
}
.folio-leaf:has(.has-country-picker) {
    overflow: hidden;
}
@media (prefers-reduced-motion: no-preference) {
    .folio-leaf {
        --folio-shift: 12px;
        animation: turn-page 180ms cubic-bezier(0.2, 0.76, 0.2, 1) both;
    }
    .folio-reverse .folio-leaf {
        --folio-shift: -12px;
    }
    @keyframes turn-page {
        from {
            opacity: 0.24;
            transform: translateX(var(--folio-shift));
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }
}
/* Phones: the visible controls name the open section. Keep the heading as its focus target. */
@media screen(settings-column), screen(phone-landscape) {
    .folio-heading {
        position: absolute;
        width: 1px;
        height: 1px;
        min-height: 0;
        margin: 0;
        overflow: hidden;
        clip-path: inset(50%);
    }
    .folio-page {
        flex: 1;
    }
    .folio-leaf {
        padding: 0.5rem 0.625rem;
    }
}
/* Narrow screens: the sections are tabs that share the top bar with the close button. */
@media screen(settings-column) {
    .folio {
        display: flex;
        flex-direction: column;
        border: 0;
    }
    .folio-index {
        position: absolute;
        inset: 0 0 auto;
        display: grid;
        height: var(--settings-bar);
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.125rem;
        padding: 0.25rem 3.25rem 0.25rem 0.5rem;
        border: 0;
        border-bottom: 1px solid var(--gb-menu-border);
        background: var(--gb-menu-panel);
    }
    .index-entry {
        display: flex;
        justify-content: center;
        padding: 0.2rem;
        border-radius: 0.65rem;
    }
    .index-copy strong {
        font-size: clamp(0.8125rem, 3.6vw, 0.9375rem);
    }
    .index-mark,
    .index-copy small,
    .index-extra {
        display: none;
    }
}
/* Short landscape: the index is the middle of the settings dialog's rail. */
@media screen(phone-landscape) and (min-width: 560px) {
    .folio {
        display: flex;
        border: 0;
    }
    .folio-index {
        position: absolute;
        inset: var(--settings-rail-head) auto var(--settings-rail-foot) 0;
        width: var(--settings-rail);
        gap: 0.125rem;
        padding: 0.125rem 0.375rem;
        background: var(--gb-menu-panel);
    }
    .index-entry {
        flex: 1 0 44px;
        max-height: 3.5rem;
        grid-template-columns: 1.4rem minmax(0, 1fr);
        padding: 0.2rem 0.45rem;
        gap: 0.45rem;
        border-radius: 0.68rem;
    }
    .index-mark {
        width: 1.4rem;
        height: 1.4rem;
    }
    .index-copy {
        gap: 0.08rem;
    }
    .index-copy strong {
        font-size: 0.8125rem;
    }
    .index-copy small {
        font-size: 0.69rem;
    }
    .folio-leaf:not([data-section="map"]) {
        container: chapter / inline-size;
    }
}
@media screen(phone-landscape) and (min-width: 560px) and (max-width: 799px), screen(phone-landscape) and (min-width: 560px) and (max-height: 360px) {
    .index-copy small,
    .index-extra {
        display: none;
    }
}
@media screen(phone-landscape) and (min-width: 560px) and (max-height: 308px) {
    .folio-index {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-content: start;
    }
    .index-entry {
        display: flex;
        justify-content: center;
    }
    .index-mark {
        display: none;
    }
}
[data-edit-layout] .folio {
    display: flex;
    flex-direction: column;
    border: 0;
}
[data-edit-layout] .folio-index,
[data-edit-layout] .folio-heading {
    display: none;
}
[data-edit-layout] .folio-page {
    flex: 1 1 0;
}
[data-edit-layout] .folio-leaf {
    padding: 0.3rem 0.6rem;
}
</style>
