<script setup lang="ts">
useHead({ title: "How to play" });

// Pin tips are positioned relative to the East Asia crop of the local Natural Earth map.
const pins = [
    { label: "A", correct: false, left: "25%", top: "44%", clue: "Mainland, west of the Yellow Sea", feedback: "A is in China. Try farther east." },
    { label: "B", correct: true, left: "68%", top: "44%", clue: "Island east of the Korean Peninsula", feedback: "You found Japan! B is on the island of Honshu." },
    { label: "C", correct: false, left: "43%", top: "87.2%", clue: "Island south of Taiwan", feedback: "C is in the Philippines. Try farther north." },
] as const;
const selected = shallowRef<(typeof pins)[number]>();
</script>

<template>
    <div class="scenic-page guide">
        <Header navigation />
        <main id="main-content" class="page-shell guide-page">
            <header class="guide-title">
                <h1 class="menu-title">How to play</h1>
                <p class="about-lead">Everyone starts on the same street. Can you get closer to the real location than your rivals?</p>
            </header>
            <ol class="route-book" aria-label="Match guide" role="list">
                <li class="stop">
                    <span class="guide-icon"><UiIcon name="users" /></span>
                    <div>
                        <h2>Join a lobby</h2>
                        <p>Find an open lobby, enter a four-character code or create your own. The host can start once everyone is ready.</p>
                    </div>
                </li>
                <li class="stop">
                    <span class="guide-icon"><UiIcon name="compass" /></span>
                    <div>
                        <h2>Read the road</h2>
                        <p>Look at the writing on signs, the plants and which side traffic drives on. Open the map, drop your pin and submit before time runs out.</p>
                    </div>
                </li>
                <li class="stop">
                    <span class="guide-icon"><UiIcon name="trophy" /></span>
                    <div>
                        <h2>Compare guesses</h2>
                        <p>Closer pins earn more base points. Check everyone’s distance after each round and pick a powerup when one is available.</p>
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
                        @click="selected = pin"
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
                <NuxtLink class="scenic-button" to="/lobby/join"><UiIcon name="ticket" />Enter game code</NuxtLink>
            </div>
            <div class="guide-footer">
                <details class="guide-diagnostics">
                    <summary class="diagnostics-summary"><UiIcon name="settings" />Game diagnostics <UiIcon name="chevron-up" class="chevron" /></summary>
                    <GameDiagnostics />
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
    position: relative;
    display: flex;
    gap: 1rem;
    text-shadow: 0 1px 5px var(--gb-bg);
}
.stop:not(:last-child)::before {
    content: "";
    position: absolute;
    inset: 44px auto calc(-1 * var(--stop-gap)) 21px;
    border-inline-start: 2px dotted var(--gb-line);
}
.guide-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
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
@media (max-width: 800px) {
    .guide-page {
        grid-template-columns: minmax(0, 1fr);
        max-width: 36rem;
    }
    .practice {
        grid-area: auto;
        width: 100%;
    }
}
@media (max-width: 430px), (min-width: 801px) and (max-width: 900px) {
    .guide-actions .scenic-button {
        width: 100%;
    }
    .stop {
        gap: 0.75rem;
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
