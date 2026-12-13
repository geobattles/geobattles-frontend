<template>
    <div class="scenic-page error-screen">
        <header class="error-header page-shell">
            <button type="button" class="brand" aria-label="GeoBattles home" @click="goHome"><UiWordmark /></button>
        </header>
        <main class="error-main page-shell" aria-labelledby="error-title">
            <div class="error-hero">
                <svg class="error-route" viewBox="0 0 400 164" fill="none" aria-hidden="true" focusable="false">
                    <g class="error-contours">
                        <path
                            d="M0 41c89 4 108-35 173-24 70 12 55 36 116 30s76-18 111-14M0 57c91 2 112-35 174-24 71 13 61 37 116 33 49-4 76-15 110-14M0 74c90 0 118-37 174-24 74 18 64 41 117 36 49-4 74-14 109-13"
                        />
                        <path d="M0 140c89-6 124-40 176-27 70 17 59 38 118 34 47-3 72-15 106-16M0 154c92-9 123-36 176-24 61 14 65 37 118 33 46-4 80-11 106-14" />
                        <circle cx="317" cy="83" r="55" />
                    </g>
                    <path class="error-trail" d="M41 113c62 15 82-48 145-32 39 10 50 35 78 19" />
                    <circle class="error-origin" cx="41" cy="113" r="5" />
                    <circle class="error-waypoint" cx="317" cy="83" r="41" />
                    <path class="error-question" d="M305 70a12 12 0 1 1 19 10c-5 4-7 6-7 11m0 10v1" />
                </svg>
                <div class="error-copy">
                    <p class="error-code"><span class="sr-only">Error </span>{{ code }}</p>
                    <h1 v-if="missing" id="error-title" class="menu-title">Page not found</h1>
                    <h1 v-else id="error-title" class="menu-title">Couldn’t open this page</h1>
                    <p class="error-description">
                        {{ missing ? "This page may have moved or the link may be incorrect." : "An error interrupted this page. You can continue from Home." }}
                    </p>
                    <button type="button" class="scenic-button scenic-button-primary" @click="goHome"><UiIcon name="home" />Back to Home</button>
                </div>
            </div>
        </main>
    </div>
</template>

<script setup lang="ts">
import type { NuxtError } from "#app";

const props = defineProps<{ error: NuxtError }>();
const code = computed(() => props.error.statusCode || 500);
const missing = computed(() => code.value === 404);
const goHome = () => clearError({ redirect: "/" });
useHead({
    title: () => (missing.value ? "Page not found · GeoBattles" : "Page unavailable · GeoBattles"),
    htmlAttrs: { lang: "en", class: "first-guess" },
    meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=contain" },
        { name: "theme-color", content: "#030b15" },
    ],
});
</script>

<style scoped>
.error-screen {
    display: flex;
    flex-direction: column;
}
.error-screen::before {
    opacity: 0.68;
}
.error-header,
.error-main {
    width: 100%;
}
.brand {
    min-height: 44px;
    background: transparent;
    border: 0;
    font-size: clamp(1.3rem, 2.25vw, 1.875rem);
    padding: 0;
}
.error-main {
    flex: 1;
    display: grid;
    align-items: center;
    padding-bottom: max(8vh, var(--gb-safe-bottom));
}
.error-hero {
    display: grid;
    gap: 1rem;
    width: min(100%, 37rem);
}
.error-route {
    width: min(90%, 23rem);
    height: auto;
}
.error-contours {
    stroke: #c6d6e54d;
    stroke-width: 0.8;
}
.error-trail {
    stroke: var(--gb-accent);
    stroke-width: 2.8;
    stroke-linecap: round;
    stroke-dasharray: 5 7;
}
.error-origin {
    fill: var(--gb-accent);
}
.error-waypoint {
    stroke: var(--gb-accent);
    stroke-width: 1.5;
    fill: var(--gb-raised);
    filter: drop-shadow(0 0 0.65rem #bcfb6438);
}
.error-question {
    stroke: var(--gb-accent);
    stroke-width: 4;
    stroke-linecap: round;
}
.error-copy {
    display: grid;
    justify-items: start;
    gap: 1rem;
}
.error-code {
    color: var(--gb-accent);
    font-size: 1.5rem;
    font-weight: 850;
    font-variant-numeric: tabular-nums;
}
.error-description {
    max-width: 29rem;
    font-weight: 550;
    text-shadow: 0 1px 5px var(--gb-bg);
}
.error-copy button {
    margin-top: 0.5rem;
}
@media (prefers-reduced-motion: no-preference) {
    .error-trail {
        animation: trace 900ms ease-out;
    }
    @keyframes trace {
        from {
            stroke-dashoffset: 60;
            opacity: 0;
        }
    }
}
@media (max-height: 540px) {
    .error-route {
        display: none;
    }
    .error-main {
        padding-top: 0;
    }
    .menu-title {
        font-size: 2.75rem;
    }
}
</style>
