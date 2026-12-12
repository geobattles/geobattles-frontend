<template>
    <div class="scenic-page">
        <Header navigation />
        <main id="main-content" class="page-shell journal-main" :class="{ 'is-empty': !matches.length }">
            <header class="journal-heading">
                <h1 class="menu-title">Expedition journal</h1>
                <NuxtLink v-if="matches.length" to="/" class="scenic-button"><UiIcon name="home" />Back to home</NuxtLink>
            </header>
            <p v-if="storageMessage" class="storage-warning" role="status">{{ storageMessage }}</p>
            <p v-if="clearNote" class="clear-note" role="status">{{ clearNote }}</p>
            <section v-if="!matches.length" class="journal-empty" aria-labelledby="empty-title">
                <svg class="route-preview" viewBox="455 40 548 160" fill="none" aria-hidden="true">
                    <image href="/globe/natural-earth-land.svg" width="1024" height="512" opacity=".65" />
                    <path class="route-arc" d="M553 125Q716 8 906 155" stroke="white" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="4 8" />
                    <circle cx="553" cy="125" r="8" fill="var(--gb-coral)" stroke="var(--gb-bg)" stroke-width="3" />
                    <ellipse cx="906" cy="155" rx="18" ry="7" stroke="white" stroke-width="2" />
                    <g class="route-pin" stroke="var(--gb-bg)" stroke-width="3">
                        <path d="M906 155 Q887 134 887 122a19 19 0 0 1 38 0Q925 134 906 155Z" fill="var(--gb-accent)" />
                        <circle cx="906" cy="122" r="5" fill="var(--gb-bg)" />
                    </g>
                </svg>
                <div class="empty-copy">
                    <h2 id="empty-title">No matches saved yet</h2>
                    <p>Finish a Battle Royale match to review your guesses and track your personal bests.</p>
                    <NuxtLink to="/lobby/list" class="scenic-button scenic-button-primary"><UiIcon name="users" />Browse lobbies</NuxtLink>
                </div>
            </section>
            <section class="storage-notice" aria-label="Journal storage and privacy">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="13" rx="2" stroke="currentColor" stroke-width="1.5" />
                    <path d="M8 21h8m-4-4v4" stroke="currentColor" stroke-width="1.5" />
                </svg>
                <details>
                    <summary>Device storage <UiIcon name="chevron-up" /></summary>
                    <p>
                        This browser stores up to {{ matchLimit }} matches (2 MiB) per player. Anyone using it may be able to read your journal. It never syncs to your account.
                        {{ player.guest ? "A new guest starts a separate journal." : "" }}
                    </p>
                </details>
                <button v-if="identityId && (matches.length || storageStatus === 'invalid')" type="button" class="clear-button" @click="openClear">Clear journal</button>
            </section>
            <template v-if="matches.length">
                <section class="personal-bests" aria-labelledby="personal-bests-title">
                    <div class="bests-label">
                        <h2 id="personal-bests-title"><UiIcon name="trophy" />Personal bests</h2>
                        <p>Within your saved matches</p>
                    </div>
                    <button v-if="personalBests.highestScore" type="button" @click="chooseMatch(personalBests.highestScore.gameId)">
                        <span>Best match score</span><strong>{{ journalNumber(personalBests.highestScore.score) }} <small>pts</small></strong
                        ><span>Open match <span aria-hidden="true">↗</span></span>
                    </button>
                    <button v-if="personalBests.closestGuess" type="button" @click="chooseMatch(personalBests.closestGuess.gameId, personalBests.closestGuess.round)">
                        <span>Closest guess</span><strong>{{ journalDistance(personalBests.closestGuess.distanceMeters) }}</strong
                        ><span>Round {{ personalBests.closestGuess.round }} <span aria-hidden="true">↗</span></span>
                    </button>
                    <div v-else class="best-no-guess"><span>Closest guess</span><strong>Not yet</strong><span>No submitted guesses saved</span></div>
                    <button v-if="personalBests.highestRound" type="button" @click="chooseMatch(personalBests.highestRound.gameId, personalBests.highestRound.round)">
                        <span>Best round score</span><strong>{{ journalNumber(personalBests.highestRound.score) }} <small>pts</small></strong
                        ><span>Round {{ personalBests.highestRound.round }} <span aria-hidden="true">↗</span></span>
                    </button>
                </section>
                <div class="journal-workspace">
                    <aside class="match-sidebar" aria-labelledby="matches-title">
                        <div class="list-heading">
                            <h2 id="matches-title">Saved matches</h2>
                            <span>{{ matches.length }} / {{ matchLimit }}</span>
                        </div>
                        <MatchList :matches="matches" :selected-id="selectedMatch?.gameId ?? null" @select="chooseMatch($event)" />
                        <p class="retention-note">Only your latest {{ matchLimit }} matches are kept.</p>
                    </aside>
                    <MatchDebrief
                        v-if="selectedMatch"
                        :key="`${identityId}:${selectedMatch.gameId}`"
                        :match="selectedMatch"
                        :initial-round="initialRound"
                        :navigation-revision="navigationRevision"
                    />
                </div>
            </template>
        </main>
        <UiDialog
            class="clear-dialog"
            :open="clearTarget !== null"
            title="Clear this journal?"
            description="This permanently removes this identity's saved matches and personal bests from this browser. Other identities are not affected. It cannot be undone."
            @update:open="clearTarget = null"
        >
            <form class="dialog-actions" @submit.prevent="confirmClear">
                <button type="button" class="scenic-button" autofocus @click="clearTarget = null">Keep my journal</button>
                <button type="submit" class="scenic-button scenic-button-danger">Clear local journal</button>
            </form>
        </UiDialog>
    </div>
</template>

<script setup lang="ts">
import { useMatchJournal } from "~/composables/matchJournal";
import MatchList from "~/components/journal/MatchList.vue";
import MatchDebrief from "~/components/journal/MatchDebrief.vue";
import { journalDistance, journalNumber } from "~/components/journal/format";

useHead({
    title: "Expedition Journal",
    meta: [{ name: "description", content: "Review your completed GeoBattles expeditions, guesses and personal bests. Saved only on this device." }],
});
const player = usePlayerInfo();
const { matches, identityId, storageStatus, storageMessage, personalBests, matchLimit, load, clear } = useMatchJournal();
const selectedId = ref<string | null>(null);
const initialRound = ref(1);
const navigationRevision = ref(0);
const chooseMatch = async (gameId: string, round = 1) => {
    selectedId.value = gameId;
    initialRound.value = round;
    navigationRevision.value++;
    // On phones the report sits below both the shortcuts and match list.
    if (window.matchMedia("(max-width: 800px)").matches) {
        await nextTick();
        const report = document.getElementById("match-debrief");
        report?.focus({ preventScroll: true });
        report?.scrollIntoView({ block: "start" });
    }
};
const selectedMatch = computed(() => matches.value.find((match) => match.gameId === selectedId.value) ?? matches.value[0] ?? null);
const clearTarget = ref<string | null>(null);
const clearNote = ref<string | null>(null);
const mounted = ref(false);
const openClear = () => {
    clearTarget.value = identityId.value;
};
const confirmClear = () => {
    if (identityId.value && clearTarget.value === identityId.value) {
        clearNote.value = clear()
            ? "This identity's local journal has been cleared."
            : "This session's journal was cleared, but browser storage is blocked. Previously saved device data could not be confirmed removed; use your browser's site-data controls if needed.";
        selectedId.value = null;
    }
    clearTarget.value = null;
};
const storageChanged = (event: StorageEvent) => {
    if (event.key === null || event.key === `geobattles:journal:v1:${encodeURIComponent(identityId.value ?? "")}`) load();
};
watch(
    identityId,
    () => {
        selectedId.value = null;
        clearNote.value = null;
        clearTarget.value = null;
        if (mounted.value) load();
    },
    { flush: "sync" }
);
onMounted(() => {
    mounted.value = true;
    load();
    window.addEventListener("storage", storageChanged);
});
onBeforeUnmount(() => {
    mounted.value = false;
    window.removeEventListener("storage", storageChanged);
});
</script>

<style scoped>
.journal-main {
    --journal-panel: var(--gb-menu-panel);
    --journal-line: var(--gb-menu-border);
    --journal-radius: 1.5rem;
}
.journal-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
    margin-block-end: clamp(1rem, 3vw, 2rem);
}
.is-empty {
    padding-block-start: clamp(1.5rem, 7vh, 5rem);
}
.is-empty > :is(.storage-notice, .storage-warning, .clear-note),
.journal-empty {
    max-width: 33rem;
}
.journal-empty {
    overflow: hidden;
    border-radius: var(--journal-radius) var(--journal-radius) 0 0;
    border: 1px solid var(--journal-line);
    background: var(--journal-panel);
}
.route-preview {
    display: block;
    width: 100%;
    background: var(--gb-bg);
}
.route-preview image {
    filter: hue-rotate(25deg);
}
.empty-copy {
    padding: clamp(1.2rem, 3vw, 2rem);
}
.empty-copy h2 {
    font-size: clamp(1.25rem, 3vw, 1.65rem);
}
.empty-copy p {
    color: var(--gb-muted);
    line-height: 1.55;
    margin-block: 0.6rem 1.4rem;
}
.empty-copy .scenic-button {
    min-height: 52px;
    padding-inline: 1.5rem;
    font-size: 1rem;
}
.storage-notice {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.7rem;
    border: 1px solid var(--journal-line);
    border-radius: var(--gb-radius);
    background: var(--journal-panel);
    padding: 0.25rem 1rem;
    color: var(--gb-muted);
    font-size: 0.83rem;
}
.is-empty .storage-notice {
    border-top: 0;
    border-radius: 0 0 var(--journal-radius) var(--journal-radius);
    padding-inline: clamp(1.2rem, 3vw, 2rem);
}
.storage-notice > svg {
    width: 1.25rem;
    height: 1.25rem;
    margin-top: calc(22px - 0.625rem);
}
.storage-notice details {
    flex: 1 1 12rem;
}
.storage-notice summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    gap: 0.5rem;
    padding-block: 0.4rem;
    font-weight: 600;
    list-style: none;
    cursor: pointer;
}
.storage-notice summary::-webkit-details-marker {
    display: none;
}
.storage-notice summary:hover {
    color: var(--gb-text);
}
.storage-notice details:not([open]) .ui-icon {
    rotate: 180deg;
}
.storage-notice p {
    line-height: 1.6;
    max-width: 47rem;
    padding-block-end: 0.75rem;
}
.clear-button {
    align-self: flex-start;
    margin-left: auto;
    border: 0;
    background: transparent;
    color: var(--gb-coral);
    font-weight: 600;
    min-height: 44px;
}
.clear-button:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
}
.storage-warning,
.clear-note {
    padding: 1rem;
    border-radius: var(--gb-radius);
    background: var(--gb-surface);
    color: var(--gb-coral);
    font-size: 0.875rem;
    line-height: 1.6;
    margin-bottom: 1rem;
}
.clear-note {
    color: var(--gb-accent);
}
.personal-bests {
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) repeat(3, minmax(0, 1fr));
    align-items: center;
    margin-block: 1rem;
    border: 1px solid var(--journal-line);
    border-radius: var(--journal-radius);
    background: var(--journal-panel);
}
.bests-label,
.personal-bests button,
.best-no-guess {
    padding: 1rem;
}
.bests-label h2 {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    font-size: 1.1rem;
}
.bests-label .ui-icon {
    color: var(--gb-gold);
}
.bests-label p {
    color: var(--gb-muted);
    font-size: 0.8rem;
    margin-top: 0.25rem;
}
.personal-bests button,
.best-no-guess {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    align-self: stretch;
    text-align: left;
    border: 0;
    border-inline-start: 1px solid var(--journal-line);
    background: transparent;
    color: var(--gb-muted);
    font-size: 0.8rem;
    overflow-wrap: anywhere;
}
.personal-bests button:hover {
    background: var(--gb-raised);
}
.personal-bests button span:last-child {
    color: var(--gb-accent);
    font-weight: 600;
}
.personal-bests strong {
    color: var(--gb-text);
    font-size: clamp(1.125rem, 2.5vw, 1.8rem);
    font-weight: 800;
    letter-spacing: -0.035em;
    font-variant-numeric: tabular-nums;
}
.personal-bests strong small {
    font-size: 0.75rem;
    color: var(--gb-muted);
    letter-spacing: 0;
}
.journal-workspace {
    display: grid;
    grid-template-columns: minmax(250px, 290px) minmax(0, 1fr);
    gap: 1rem;
    align-items: start;
}
.match-sidebar {
    min-width: 0;
    padding: 1rem;
    border: 1px solid var(--journal-line);
    border-radius: var(--journal-radius);
    background: var(--journal-panel);
}
.list-heading {
    display: flex;
    gap: 0.75rem;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
}
.list-heading h2 {
    font-size: 1rem;
}
.list-heading span,
.retention-note {
    font-size: 0.78rem;
    color: var(--gb-muted);
}
.retention-note {
    margin-top: 0.75rem;
}
.clear-dialog[open] {
    width: min(30rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
}
.dialog-actions {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 0.7rem;
}
@media (min-width: 801px) {
    .match-sidebar {
        position: sticky;
        top: 1rem;
        max-height: calc(100dvh - 2rem);
        overflow-y: auto;
    }
}
@media (max-width: 800px) {
    .journal-main {
        --journal-radius: 1.125rem;
    }
    .storage-notice {
        gap: 0 0.375rem;
        padding: 0.125rem 0.75rem;
        font-size: 0.8125rem;
    }
    .storage-notice details {
        flex-basis: 9rem;
    }
    .personal-bests {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        margin-block: 0.75rem;
    }
    .bests-label {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.125rem 0.75rem;
        padding: 0.625rem 0.875rem;
    }
    .bests-label h2 {
        font-size: 1rem;
    }
    .bests-label p {
        margin: 0;
        font-size: 0.75rem;
    }
    .personal-bests button,
    .best-no-guess {
        padding: 0.75rem;
        border-top: 1px solid var(--journal-line);
    }
    .journal-workspace {
        grid-template-columns: minmax(0, 1fr);
        gap: 0.75rem;
    }
    .match-sidebar {
        padding: 0.75rem;
    }
    .list-heading {
        margin-bottom: 0.25rem;
    }
    .retention-note {
        margin-top: 0.25rem;
    }
}
@media (max-width: 560px), (max-height: 540px) and (orientation: landscape) {
    .journal-main {
        padding-block-start: clamp(0.5rem, 2dvh, 1rem);
    }
    .journal-heading {
        margin-bottom: 0.75rem;
    }
    .journal-heading .scenic-button {
        display: none;
    }
    .empty-copy {
        padding: 1rem;
    }
    .empty-copy h2 {
        font-size: 1.125rem;
    }
    .empty-copy p {
        font-size: 0.875rem;
        margin-block: 0.375rem 1rem;
    }
    .empty-copy .scenic-button {
        width: 100%;
        font-size: 0.9375rem;
        min-height: 48px;
    }
    .is-empty .storage-notice {
        padding-inline: 1rem;
    }
}
@media (max-width: 560px) {
    .journal-main:not(.is-empty) .clear-button:not(:hover, :focus-visible) {
        color: var(--gb-muted);
        text-decoration: underline;
        text-underline-offset: 4px;
    }
    .personal-bests {
        grid-template-columns: minmax(0, 1fr);
    }
    .personal-bests button,
    .best-no-guess {
        display: grid;
        grid-template-columns: 1fr 1fr;
        align-items: center;
        border-inline-start: 0;
        gap: 0.2rem;
        padding: 0.5rem 0.875rem;
    }
    .personal-bests strong {
        grid-column: 2;
        grid-row: 1 / 3;
        text-align: right;
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .journal-empty {
        display: grid;
        grid-template-columns: 30% 1fr;
    }
    .route-preview {
        height: 100%;
    }
    .empty-copy {
        padding: 0.75rem;
    }
    .empty-copy p {
        margin-block: 0.25rem 0.5rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .route-arc {
        animation: trace-route 700ms ease-out both;
    }
    .route-pin {
        animation: drop-pin 300ms 540ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
    }
    .storage-notice .ui-icon {
        transition: rotate 180ms ease-out;
    }
    .personal-bests button {
        transition: background-color 140ms ease-out;
    }
}
@keyframes trace-route {
    from {
        clip-path: inset(0 100% 0 0);
    }
    to {
        clip-path: inset(0);
    }
}
@keyframes drop-pin {
    from {
        transform: translateY(-30px);
        opacity: 0;
    }
}
</style>
