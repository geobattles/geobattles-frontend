<template>
    <main id="main-content" class="auth-page scenic-page" :style="viewportStyle">
        <div class="auth-stage">
            <NuxtLink to="/" class="auth-logo" aria-label="GeoBattles home"><UiWordmark /></NuxtLink>
            <section class="auth-surface auth-card" aria-labelledby="auth-page-title" data-viewport-scroll>
                <header class="auth-card-header" data-viewport-sticky>
                    <NuxtLink to="/" class="auth-back" aria-label="Back to homepage"><UiIcon name="arrow" /></NuxtLink>
                    <h1 id="auth-page-title">{{ title }}</h1>
                </header>
                <AuthExperience v-model:mode="mode" @submitting="rememberNavigation" @authenticated="finish" />
            </section>
        </div>
    </main>
</template>

<script setup lang="ts">
import type { AuthMode } from "~/composables/useAuthForm";

const mode = ref<AuthMode>("register");
const viewportStyle = useViewportFit();
const titles = { login: "Sign in", guest: "Play as guest", register: "Create account" };
const title = computed(() => titles[mode.value]);
const router = useRouter();
const app = useNuxtApp();
let isNavigationCurrent: (() => boolean) | undefined;

function rememberNavigation() {
    isNavigationCurrent = app.$gameRuntime.captureNavigation();
}

function finish() {
    if (isNavigationCurrent?.()) void router.push("/");
}

useHead({ title });
</script>

<style scoped>
.auth-page {
    position: relative;
    height: var(--gb-viewport-height);
    overflow: hidden;
}
.auth-stage {
    position: absolute;
    z-index: 1;
    inset-inline: 0;
    top: max(0px, var(--visible-top, 0px) - var(--gb-screen-top, 0px));
    display: grid;
    justify-items: start;
    grid-template-rows: auto minmax(0, 1fr);
    gap: clamp(1rem, 3vh, 2rem);
    align-items: center;
    height: var(--visible-height, var(--gb-viewport-height));
    padding: max(1.5rem, var(--gb-safe-top)) max(1rem, var(--gb-safe-right)) max(2rem, var(--gb-safe-bottom)) max(5vw, var(--gb-safe-left));
}
.auth-logo {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-size: clamp(1.4rem, 2.25vw, 2.625rem);
    text-decoration: none;
}
.auth-card {
    width: min(100%, 31rem);
    max-height: 100%;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.5rem;
    background: var(--gb-menu-panel);
    box-shadow: 0 24px 80px #0108119c;
    backdrop-filter: blur(12px);
}
.auth-card-header {
    position: sticky;
    z-index: 1;
    top: 0;
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 0.65rem var(--auth-pad) 0;
    background: var(--gb-surface);
}
.auth-card-header h1 {
    margin: 0;
    font: var(--auth-heading);
    letter-spacing: -0.045em;
}
.auth-back {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 1px solid var(--gb-menu-border);
    background: transparent;
    color: var(--gb-muted);
}
.auth-back:hover {
    background: var(--gb-raised);
    color: var(--gb-text);
}
.auth-back .ui-icon {
    rotate: 180deg;
}
.auth-card .auth-experience {
    padding: var(--auth-pad);
}
.auth-card:has([data-auth-compact]) .auth-card-header {
    padding-block: 0;
}
.auth-card:has([data-auth-compact]) .auth-back:focus-visible {
    outline-offset: -3px;
}
.auth-card:has([data-auth-short]) .auth-card-header {
    display: none;
}
.auth-page:has([data-auth-compact]) .auth-stage {
    grid-template-rows: minmax(0, 1fr);
    padding-block: 0.5rem;
}
.auth-page:has([data-auth-compact]) .auth-logo {
    display: none;
}
.auth-page:has([data-auth-strip]) .auth-stage {
    padding-block: 0;
}
.auth-page .auth-card:has([data-auth-strip]) {
    width: min(100%, 54rem);
    border-radius: 1rem;
    scroll-padding-block: 0;
}
.auth-card:has([data-auth-strip]) .auth-experience {
    padding: 5px 8px;
}
:global(.app-root:has(.auth-page) > .build-notice) {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}
@media (max-width: 760px) {
    .auth-stage {
        justify-items: center;
        padding-inline: max(0.65rem, var(--gb-safe-left)) max(0.65rem, var(--gb-safe-right));
    }
    .auth-logo {
        justify-self: start;
        padding-inline: 0.6rem;
    }
}
@media (max-height: 675px) {
    .auth-stage {
        grid-template-rows: minmax(0, 1fr);
        padding-block: max(0.5rem, var(--gb-safe-top)) max(0.5rem, var(--gb-safe-bottom));
    }
    .auth-logo {
        display: none;
    }
}
@media (orientation: landscape) and (max-height: 500px) and (min-width: 560px) {
    .auth-stage {
        justify-items: center;
        padding-inline: max(0.75rem, var(--gb-safe-left)) max(0.75rem, var(--gb-safe-right));
    }
    .auth-card {
        width: min(100%, 40rem);
    }
    .auth-card-header {
        padding-block: 0.25rem;
    }
}
</style>
