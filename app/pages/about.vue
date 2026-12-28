<script setup lang="ts">
useHead({ title: "How to play" });

// Pin tips are positioned relative to the East Asia crop of the local Natural Earth map.
const pins = [
    { label: "A", correct: false, left: "25%", top: "44%", clue: "Mainland, west of the Yellow Sea", feedback: "A is in China. Try farther east." },
    { label: "B", correct: true, left: "68%", top: "44%", clue: "Island east of the Korean Peninsula", feedback: "You found Japan! B is on the island of Honshu." },
    { label: "C", correct: false, left: "43%", top: "87.2%", clue: "Island south of Taiwan", feedback: "C is in the Philippines. Try farther north." },
] as const;
const selected = shallowRef<(typeof pins)[number]>();
const { $feedback } = useNuxtApp();
function choosePin(pin: (typeof pins)[number]) {
    selected.value = pin;
    $feedback.play(pin.correct ? "reveal" : "pin");
}
</script>

<template>
    <div class="scenic-page guide">
        <Header navigation />
        <main id="main-content" class="page-shell guide-page">
            <header class="guide-title">
                <h1 class="menu-title">How to play</h1>
                <p class="about-lead">Everyone sees the same street. Who can pin it closest?</p>
            </header>
            <ol class="route-book" aria-label="Match guide" role="list">
                <li class="stop">
                    <span class="guide-icon"><UiIcon name="users" /></span>
                    <div>
                        <h2>Join a lobby</h2>
                        <p>Browse, enter a code or host a lobby. In the lobby, select <strong>Ready up</strong>.</p>
                    </div>
                </li>
                <li class="stop">
                    <span class="guide-icon"><UiIcon name="compass" /></span>
                    <div>
                        <h2>Place your pin</h2>
                        <p>Read the signs. Tap the map and confirm before time runs out.</p>
                    </div>
                </li>
                <li class="stop">
                    <span class="guide-icon"><UiIcon name="trophy" /></span>
                    <div>
                        <h2>Compare guesses</h2>
                        <p>Closer pins score more points. Pick a powerup when offered.</p>
                    </div>
                </li>
            </ol>
            <section class="practice" aria-labelledby="practice-title">
                <h2 id="practice-title">Which pin is in Japan?</h2>
                <div class="practice-map">
                    <svg viewBox="770 100 200 125" aria-hidden="true">
                        <image href="/globe/natural-earth-land.svg" width="1024" height="512" />
                    </svg>
                    <button
                        v-for="pin in pins"
                        :key="pin.label"
                        class="practice-pin"
                        type="button"
                        :aria-label="'Pin ' + pin.label + ', ' + pin.clue"
                        :aria-pressed="selected === pin"
                        :class="{ correct: selected === pin && pin.correct }"
                        :style="{ left: pin.left, top: pin.top }"
                        @click="choosePin(pin)"
                    >
                        {{ pin.label }}
                    </button>
                </div>
                <p class="feedback" role="status">
                    <UiIcon :name="!selected ? 'pin' : selected.correct ? 'check' : 'compass'" />
                    {{ selected?.feedback ?? "Choose a pin to practice." }}
                </p>
            </section>
            <div class="guide-actions">
                <NuxtLink class="scenic-button scenic-button-primary" to="/lobby/list"><UiIcon name="users" />Browse lobbies</NuxtLink>
                <NuxtLink class="scenic-button" to="/lobby/join"><UiIcon name="ticket" />Enter code</NuxtLink>
            </div>
            <div class="guide-footer">
                <details class="guide-diagnostics">
                    <summary class="diagnostics-summary"><UiIcon name="settings" />Game diagnostics <UiIcon name="chevron-up" class="chevron" /></summary>
                    <DiagnosticsGameDiagnostics />
                </details>
                <div class="guide-meta">
                    <Version />
                    <a href="https://github.com/geobattles" target="_blank" rel="noopener noreferrer" class="source-link">View the source <UiIcon name="external" /></a>
                </div>
            </div>
        </main>
    </div>
</template>

<style scoped>
.guide::before {
    opacity: 0.55;
}
.guide-page {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.84fr);
    gap: clamp(1.5rem, 3vw, 2.5rem) clamp(2.5rem, 7vw, 7rem);
    align-items: start;
}
.guide-title,
.guide-footer {
    grid-column: 1 / -1;
}
.about-lead {
    max-inline-size: 32rem;
    margin-block-start: 1rem;
    font-size: clamp(1rem, 1.5vw, 1.17rem);
    font-weight: 550;
    text-shadow: 0 1px 5px var(--gb-bg);
    text-wrap: pretty;
}
.route-book {
    --stop-gap: clamp(1.25rem, 2vw, 1.8rem);
    display: grid;
    gap: var(--stop-gap);
    padding: 0;
    margin: 0;
    list-style: none;
}
.stop {
    --icon-size: 44px;
    position: relative;
    display: flex;
    gap: 1rem;
    text-shadow: 0 1px 5px var(--gb-bg);
}
.stop:not(:last-child)::before {
    content: "";
    position: absolute;
    inset: var(--icon-size) auto calc(-1 * var(--stop-gap)) calc(var(--icon-size) / 2 - 1px);
    border-inline-start: 2px dotted var(--gb-line);
}
.guide-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--icon-size);
    height: var(--icon-size);
    border-radius: 50%;
    border: 1px solid var(--gb-line);
    background-color: var(--gb-surface);
    color: var(--gb-accent);
    font-size: 1.2rem;
}
.stop h2,
.practice h2 {
    font-size: clamp(1.125rem, 2vw, 1.35rem);
}
.stop p {
    margin-top: 0.35rem;
    color: var(--gb-muted);
    font-size: 0.95rem;
    font-weight: 500;
    line-height: 1.55;
    text-wrap: pretty;
}
.practice {
    grid-area: 2 / 2 / 4;
    align-self: center;
    width: min(100%, 28rem);
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.5rem;
    background: var(--gb-menu-panel);
    box-shadow: 0 12px 32px #0004;
}
.practice h2,
.feedback {
    padding: 1rem 1.2rem;
}
.practice-map {
    position: relative;
    background: var(--gb-bg);
}
.practice-map svg {
    display: block;
    width: 100%;
    opacity: 0.85;
    filter: hue-rotate(25deg);
}
.practice-pin {
    position: absolute;
    translate: -50% -100%;
    isolation: isolate;
    width: 44px;
    height: 44px;
    padding: 0 0 6px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    font-weight: 900;
    color: var(--gb-bg);
    transform-origin: bottom;
}
.practice-pin::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 1px 4px 7px;
    background: var(--gb-text);
    border: 2px solid var(--gb-bg);
    border-radius: 50% 50% 2px 50%;
    rotate: 45deg;
    box-shadow: 3px 3px 5px #0004;
}
.practice-pin:hover::before,
.practice-pin:focus-visible::before {
    background: var(--gb-accent);
}
.practice-pin[aria-pressed="true"]::before {
    background: var(--gb-coral);
}
.practice-pin.correct::before {
    background: var(--gb-accent);
    box-shadow: 0 0 1.2rem #a7fa5293;
}
.feedback,
.diagnostics-summary,
.source-link {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 44px;
    font-size: 0.875rem;
    font-weight: 650;
}
.feedback .ui-icon {
    color: var(--gb-accent);
}
.feedback {
    min-height: calc(2lh + 2rem);
}
.guide-actions,
.guide-meta {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    flex-wrap: wrap;
}
.guide-actions .scenic-button {
    min-height: 52px;
}
.guide-footer {
    border-top: 1px solid var(--gb-line);
    padding-top: 0.5rem;
    color: var(--gb-muted);
}
.guide-diagnostics[open] {
    padding: 0 1rem 1rem;
    margin-block-end: 0.75rem;
    border-radius: var(--gb-radius);
    background: var(--gb-surface);
    color: var(--gb-text);
}
.diagnostics-summary {
    width: fit-content;
    cursor: pointer;
}
.diagnostics-summary::-webkit-details-marker {
    display: none;
}
.chevron {
    rotate: 180deg;
}
.guide-diagnostics[open] .chevron {
    rotate: 0deg;
}
.guide-meta {
    justify-content: space-between;
}
.source-link {
    text-decoration: none;
}
.diagnostics-summary:hover,
.source-link:hover {
    color: var(--gb-accent);
}
@media (max-width: 800px) and (orientation: portrait), (max-width: 559px) {
    .guide-page {
        grid-template-columns: minmax(0, 1fr);
        max-width: 36rem;
    }
    .practice {
        grid-area: auto;
        width: 100%;
    }
}
@media (max-width: 900px), (orientation: landscape) and (max-height: 540px) {
    .guide::before {
        opacity: 0.32;
    }
    .guide-page {
        padding-block-start: 0.5rem;
        gap: 1rem;
    }
    .about-lead {
        margin-block-start: 0.45rem;
        font-size: 0.875rem;
    }
    .route-book {
        --stop-gap: 0.8rem;
    }
    .stop {
        --icon-size: 34px;
        gap: 0.65rem;
    }
    .guide-icon {
        font-size: 1rem;
    }
    .stop h2,
    .practice h2 {
        font-size: 0.975rem;
    }
    .stop p {
        margin-top: 0.15rem;
        line-height: 1.4;
        font-size: 0.84375rem;
    }
    .practice h2,
    .feedback {
        padding: 0.6rem 0.9rem;
    }
    .feedback,
    .diagnostics-summary,
    .source-link {
        font-size: 0.8125rem;
    }
    .feedback {
        min-height: 3.25rem;
        line-height: 1.25;
    }
    .guide-actions {
        display: grid;
        grid-template-columns: 1.2fr 1fr;
        gap: 0.5rem;
    }
    .guide-actions .scenic-button {
        min-height: 46px;
        font-size: 0.84375rem;
        padding-inline: 0.4em;
        gap: 0.4em;
    }
}
@media (max-width: 559px) and (max-height: 760px) {
    .guide-page {
        gap: 0.75rem;
    }
    .route-book {
        --stop-gap: 0.55rem;
    }
    .about-lead {
        display: none;
    }
    .practice {
        width: min(100%, 46dvh);
        justify-self: center;
    }
}
/* Upright phones: steps, practice and both actions share one screen. The practice map takes what is left. */
@media (max-width: 559px) and (orientation: portrait) {
    .guide-page {
        gap: 0.5rem;
        padding-block: 0.25rem max(0.5rem, var(--gb-safe-bottom));
    }
    .route-book {
        --stop-gap: 0.45rem;
    }
    .practice {
        width: clamp(13rem, (100dvh - 500px) * 1.55, 100%);
        justify-self: center;
        border-radius: 1rem;
    }
    .practice h2,
    .feedback {
        padding: 0.4rem 0.7rem;
    }
    .feedback {
        min-height: 2.75rem;
    }
    .guide-footer {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: start;
        column-gap: 0.75rem;
        padding-top: 0;
    }
    .guide-diagnostics[open] {
        grid-column: 1 / -1;
    }
    .guide-meta {
        display: contents;
    }
    .source-link {
        grid-row: 1;
        grid-column: 2;
    }
    .guide-diagnostics[open] ~ .guide-meta .source-link {
        grid-row: auto;
    }
    .guide-meta :deep(.version-info) {
        grid-column: 1 / -1;
    }
}
@media (min-width: 560px) and (orientation: landscape) and (max-height: 540px) {
    .guide-page {
        grid-template-columns: minmax(0, 1fr) minmax(0, 0.88fr);
        gap: 0.625rem 1rem;
    }
    .route-book {
        grid-area: 2 / 1 / 4;
        --stop-gap: 0.6rem;
    }
    .practice {
        grid-area: 1 / 2 / 3;
        width: min(100%, 70dvh);
        justify-self: center;
    }
    .guide-actions {
        grid-column: 2;
    }
    .about-lead {
        display: none;
    }
    .guide-actions .ui-icon {
        display: none;
    }
    .guide-title {
        grid-column: 1;
    }
    .guide-footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        column-gap: 1rem;
        padding-top: 0;
    }
    .guide-diagnostics[open] {
        flex-basis: 100%;
    }
    .guide-meta {
        flex: 1;
        flex-wrap: nowrap;
    }
}
@media (orientation: landscape) and (max-height: 350px) {
    .guide-page {
        padding-block-start: 0;
        gap: 0.375rem 0.75rem;
    }
    .practice {
        width: min(100%, 64dvh);
    }
    .practice h2,
    .feedback {
        padding: 0.4rem 0.6rem;
    }
    .feedback {
        min-height: 2.75rem;
    }
    .guide-actions .scenic-button {
        font-size: 0.75rem;
        padding-inline: 0.25em;
        min-height: 44px;
    }
    .stop p {
        font-size: 0.8125rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .chevron {
        transition: rotate 180ms ease;
    }
    .practice-pin {
        transition: scale 150ms ease-out;
    }
    .practice-pin:is(:hover, :focus-visible) {
        scale: 1.08;
    }
    .practice-pin[aria-pressed="true"] {
        animation: miss 350ms ease-out;
    }
    .practice-pin.correct {
        animation: land 400ms ease-out;
    }
    @keyframes miss {
        20%,
        60% {
            rotate: 10deg;
        }
        40%,
        80% {
            rotate: -10deg;
        }
    }
    @keyframes land {
        45% {
            transform: translateY(-12px);
        }
        75% {
            transform: translateY(0) scaleY(0.88);
        }
    }
}
</style>
