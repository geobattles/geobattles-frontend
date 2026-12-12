<template>
    <ol ref="list" class="match-list" aria-label="Completed matches">
        <li v-for="match in matches" :key="match.gameId">
            <button
                type="button"
                class="match-button"
                data-testid="journal-entry"
                :data-game-id="match.gameId"
                :class="{ 'is-selected': match.gameId === selectedId }"
                :aria-pressed="match.gameId === selectedId"
                aria-controls="match-debrief"
                @click="emit('select', match.gameId)"
            >
                <span class="match-date">
                    <time :datetime="new Date(match.completedAt).toISOString()">{{ journalDate(match.completedAt) }}</time>
                    <span>{{ journalTime(match.completedAt) }}</span>
                </span>
                <span class="match-score" data-testid="journal-match-score">{{ journalNumber(match.totalScore) }} <small>pts</small></span>
                <span class="match-meta">
                    <span>{{ match.rounds.length }} {{ match.rounds.length === 1 ? "round" : "rounds" }}</span>
                    <span>Place {{ match.rank }} / {{ match.participants }}</span>
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9 5 7 7-7 7" stroke="currentColor" stroke-width="1.5" /></svg>
                </span>
            </button>
        </li>
    </ol>
</template>

<script setup lang="ts">
import type { JournalMatch } from "~/types/journal";
import { journalDate, journalNumber, journalTime } from "./format";

const props = defineProps<{ matches: readonly JournalMatch[]; selectedId: string | null }>();
const emit = defineEmits<{ select: [gameId: string] }>();
const list = useTemplateRef("list");

// A personal-best shortcut can select a match outside the visible strip.
watch(
    () => props.selectedId,
    () => {
        const strip = list.value;
        if (!strip || strip.scrollWidth <= strip.clientWidth) return;
        strip.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
    { flush: "post" }
);
</script>

<style scoped>
.match-list {
    display: grid;
    gap: 0.25rem;
    list-style: none;
    margin: 0;
    padding: 0;
}
.match-button {
    width: 100%;
    border: 1px solid transparent;
    border-radius: var(--gb-radius);
    padding: 0.8rem;
    background: transparent;
    color: var(--gb-text);
    text-align: left;
}
.match-button:hover {
    background: var(--gb-raised);
}
.match-button.is-selected {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
    box-shadow: inset 3px 0 var(--gb-accent);
}
.match-button:focus-visible {
    outline: 2px solid var(--gb-accent);
    outline-offset: 1px;
}
.match-date,
.match-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.6rem;
    color: var(--gb-muted);
    font-size: 0.78rem;
}
.match-date time {
    color: var(--gb-text);
}
.match-score {
    display: block;
    font-size: 1.5rem;
    font-weight: 800;
    letter-spacing: -0.04em;
    overflow-wrap: anywhere;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
}
.match-score small {
    font-size: 0.75rem;
    color: var(--gb-muted);
    font-weight: 400;
    letter-spacing: 0.02em;
}
.match-meta {
    justify-content: flex-start;
}
.match-meta > span + span::before {
    content: "·";
    margin-right: 0.6rem;
}
.match-meta svg {
    margin-left: auto;
    width: 16px;
    height: 16px;
    color: var(--gb-accent);
}
@media (max-width: 800px) {
    .match-list {
        display: flex;
        overflow-x: auto;
        padding: 0.25rem;
        scroll-padding-inline: 0.25rem;
        scroll-snap-type: x proximity;
    }
    .match-list li {
        flex: 0 0 min(92%, 13rem);
        scroll-snap-align: start;
    }
    .match-button {
        padding: 0.625rem;
    }
    .match-score {
        font-size: 1.125rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .match-button {
        transition:
            background-color 150ms,
            border-color 150ms,
            box-shadow 150ms;
    }
    .match-meta svg {
        transition: transform 160ms ease-out;
    }
    .match-button:is(:hover, :focus-visible) .match-meta svg {
        transform: translateX(3px);
    }
}
</style>
