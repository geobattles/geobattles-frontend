<template>
    <div class="closure-scene">
        <header class="closure-header"><UiWordmark /></header>
        <main id="main-content" class="closure-content" :aria-labelledby="titleId">
            <div class="closure-hero">
                <SocketClosureRouteIllustration class="closure-illustration" />
                <div class="closure-copy">
                    <div class="closure-message">
                        <p class="closure-code"><UiIcon name="lock" /><span class="sr-only">Lobby code </span>{{ code }}</p>
                        <h1 :id="titleId" ref="title" tabindex="-1" :aria-describedby="descriptionId">Lobby closed</h1>
                        <p :id="descriptionId" class="closure-description">Start a new lobby or head back home.</p>
                    </div>
                    <div class="closure-actions">
                        <button class="closure-action closure-primary" type="button" :disabled="creating || !socket.isOnline" :aria-busy="creating" @click="create">
                            <UiIcon :name="creating ? 'clock' : 'plus'" />{{ creating ? "Creating lobby…" : "New lobby" }}
                        </button>
                        <NuxtLink to="/" replace class="closure-action closure-home"><UiIcon name="home" />Home</NuxtLink>
                    </div>
                </div>
            </div>
        </main>
        <AuthLogin />
    </div>
</template>

<script setup lang="ts">
defineProps<{ code: string }>();

const id = useId();
const titleId = id + "-title";
const descriptionId = id + "-description";
const title = ref<HTMLElement | null>(null);
const socket = useWebSocketStore();
const { create, creating } = useLobbyCreation();

useHead({ title: "Lobby Closed" });
onMounted(() => title.value?.focus({ preventScroll: true }));
</script>

<style scoped>
.closure-scene {
    --closure-duration: 1350ms;
    --closure-lime: var(--gb-accent);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    block-size: var(--gb-viewport-height);
    padding: max(0.6rem, var(--gb-safe-top)) max(1rem, var(--gb-safe-right)) max(0.6rem, var(--gb-safe-bottom)) max(1rem, var(--gb-safe-left));
    background:
        linear-gradient(180deg, #030b1538, #030b158c 40%, #030b15bd 70%, #030b15),
        url("/images/orbit-night.webp") 60% center / cover no-repeat var(--gb-bg);
    color: var(--gb-text);
}
.closure-header {
    padding: clamp(0.15rem, 2.8dvh, 1.8rem) max(0px, 5vw - 1rem);
    font-size: clamp(1.05rem, 2.1vw, 1.9rem);
}
.closure-content {
    min-block-size: 0;
    overflow: auto;
}
.closure-hero {
    display: grid;
    align-content: center;
    justify-items: center;
    min-block-size: 100%;
    padding: 0.75rem max(0.85rem, var(--gb-safe-right)) max(clamp(1.1rem, 5vh, 4.1rem), var(--gb-safe-bottom)) max(0.85rem, var(--gb-safe-left));
    text-align: center;
}
.closure-illustration {
    inline-size: min(100%, 41rem, 80dvh);
    margin-block-end: -0.2rem;
}
.closure-copy,
.closure-message {
    display: grid;
    justify-items: center;
    min-inline-size: 0;
}
.closure-message {
    gap: clamp(0.75rem, 1.9vh, 1.25rem);
}
.closure-code {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-block-size: 2rem;
    margin: 0;
    padding: 0.25rem 0.7rem;
    border: 1px solid #ff9582bc;
    border-radius: 999px;
    background: #4d251fee;
    color: #ffd0be;
    font: 800 0.95rem / 1 var(--gb-font-mono);
    letter-spacing: 0.12em;
    box-shadow:
        inset 0 0 0.8rem #fa835214,
        0 0 1.4rem #f8685547;
}
h1 {
    margin: 0;
    font: 840 clamp(2.35rem, 6.1vw, 4.65rem) / 1.03 var(--gb-font-display);
    letter-spacing: -0.055em;
    text-wrap: balance;
}

.closure-description {
    margin: 0;
    color: var(--gb-text);
    font-size: clamp(0.95rem, 2.3vw, 1.23rem);
    line-height: 1.45;
}
.closure-actions {
    display: grid;
    grid-template-columns: minmax(10rem, 1.25fr) minmax(8rem, 1fr);
    gap: clamp(0.55rem, 2.5vw, 1rem);
    inline-size: min(100%, 26rem);
    margin-block-start: clamp(1.3rem, 3.5vh, 2.1rem);
}
.closure-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    min-block-size: 48px;
    padding: 0.55rem 0.9rem;
    border: 1px solid transparent;
    border-radius: 999px;
    font: 800 1rem / 1.2 var(--gb-font-display);
    text-decoration: none;
    cursor: pointer;
}
.closure-primary {
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    box-shadow: var(--gb-scenic-action-shadow);
}
.closure-primary:enabled:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.closure-primary:disabled {
    opacity: 0.72;
    cursor: default;
}
.closure-home {
    border-color: var(--gb-line);
    background: var(--gb-menu-panel);
    color: var(--gb-text);
}
.closure-home:hover {
    background: var(--gb-raised);
    color: var(--gb-text);
}
.closure-action:focus-visible {
    outline: 2px solid var(--closure-lime);
    outline-offset: 4px;
}
.closure-action:active:not(:disabled) {
    transform: translateY(1px);
}

@media (max-width: 700px) and (orientation: portrait) {
    .closure-hero {
        padding-block-end: max(clamp(0.5rem, 5vh, 3rem), var(--gb-safe-bottom));
    }
    .closure-illustration {
        inline-size: min(100%, 29rem, 65dvh);
        margin-block-end: 0.35rem;
    }
    h1 {
        font-size: clamp(2rem, 10.3vw, 3.65rem);
    }
    .closure-actions {
        grid-template-columns: minmax(0, 1fr);
        inline-size: min(100%, 17.75rem);
    }
    .closure-copy {
        inline-size: 100%;
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .closure-hero {
        grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
        align-items: center;
        max-inline-size: 66rem;
        margin-inline: auto;
    }
    .closure-copy {
        inline-size: 100%;
    }
    .closure-message {
        gap: 0.65rem;
    }
    .closure-illustration {
        margin: 0;
    }
    h1 {
        font-size: clamp(1.85rem, 5.1vw, 3.2rem);
    }
    .closure-description {
        font-size: 0.95rem;
    }
    .closure-actions {
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
        margin-block-start: 1rem;
    }
    .closure-action {
        min-block-size: 44px;
        padding-inline: 0.3rem;
        font-size: clamp(0.78rem, 2vw, 0.9rem);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .closure-message {
        animation: closure-message var(--closure-duration) ease-out both;
    }
    .closure-actions {
        animation: closure-actions var(--closure-duration) ease-out both;
    }
    @keyframes closure-message {
        0%,
        32% {
            opacity: 0;
            transform: translateY(0.45rem);
        }
        92%,
        100% {
            opacity: 1;
            transform: translateY(0);
        }
    }
    @keyframes closure-actions {
        0%,
        32% {
            opacity: 0.87;
        }
        95%,
        100% {
            opacity: 1;
        }
    }
}
</style>
