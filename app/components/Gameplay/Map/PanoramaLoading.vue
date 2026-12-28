<template>
    <div class="panorama-loading">
        <p class="sr-only" role="status">{{ announcement }}</p>
        <Transition name="street-veil">
            <div v-if="phase !== 'hidden'" class="street-veil" data-testid="panorama-loading" :data-phase="phase">
                <div class="veil-stage">
                    <div v-if="!quiet" ref="card" class="veil-card" tabindex="-1" :class="{ 'has-failure': failed }">
                        <span class="veil-mark" aria-hidden="true">
                            <svg v-if="!failed" viewBox="0 0 48 48" fill="none" focusable="false">
                                <circle cx="24" cy="24" r="21.5" stroke="currentColor" stroke-opacity=".22" stroke-width="2.5" />
                                <circle class="veil-sweep" cx="24" cy="24" r="21.5" pathLength="100" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
                            </svg>
                            <img src="/images/emerald-mark.svg" width="22" height="24" alt="" />
                        </span>
                        <!-- The status above speaks for this copy, once per stage. -->
                        <p class="veil-copy" aria-hidden="true">
                            <strong>{{ copy.title }}</strong>
                            <span v-if="copy.detail">{{ copy.detail }}</span>
                        </p>
                        <button v-if="canRetry || retrying" type="button" class="scenic-button veil-retry" :disabled="retrying" :aria-busy="retrying" @click="retry">
                            <UiIcon name="refresh" />{{ retrying ? "Retrying…" : "Retry street" }}
                        </button>
                    </div>
                </div>
            </div>
        </Transition>
    </div>
</template>

<script setup lang="ts">
// quiet: the map recovery panel already explains a failure the street shares.
const props = defineProps<{ active: boolean; round: string; quiet?: boolean }>();
const google = useGoogleStore();
const battle = useBattleRoyaleStore();
const socket = useWebSocketStore();
const owner = useNuxtApp().$gameRuntime.battleRoyale;
const card = useTemplateRef("card");

const SHOW_MS = 400;
const SLOW_MS = 4000;
const STALLED_MS = 9000;

const failed = computed(() => google.panoramaStatus === "error" || google.panoramaStatus === "blocked");
const pending = computed(() => google.panoramaStatus !== "ready" && !failed.value);
const waited = ref<"brief" | "loading" | "slow" | "stalled">("brief");
const settled = ref(false);
let retried = false;

// Loading usually starts behind the countdown, so the wait is measured from there.
// A reconnect inside the same round keeps its place instead of starting over.
watch(
    [pending, () => props.round],
    ([loading], _previous, onCleanup) => {
        waited.value = retried ? "loading" : "brief";
        retried = false;
        if (!loading) return;
        const timers = [
            setTimeout(() => (waited.value = "loading"), SHOW_MS),
            setTimeout(() => (waited.value = "slow"), SLOW_MS),
            setTimeout(() => (waited.value = "stalled"), STALLED_MS),
        ];
        onCleanup(() => timers.forEach(clearTimeout));
    },
    { immediate: true }
);
// A street that arrives just as play opens must not flash the placeholder.
watch(
    () => props.active,
    (active, _previous, onCleanup) => {
        settled.value = false;
        if (!active) return;
        const timer = setTimeout(() => (settled.value = true), SHOW_MS);
        onCleanup(() => clearTimeout(timer));
    },
    { immediate: true }
);
const phase = computed(() => {
    if (!props.active || google.panoramaStatus === "ready") return "hidden";
    if (failed.value) return "failed";
    return settled.value && waited.value !== "brief" ? waited.value : "hidden";
});

// Pins only land once the guess map has finished restoring its listeners.
const canGuess = computed(() => google.mapStatus === "ready" && !owner.isRestoring.value && socket.isConnected && socket.isOnline);
const cause = () => {
    if (!socket.isOnline) return "You’re offline, so the street can’t load yet.";
    if (!socket.isConnected) return "The connection dropped, so the street is delayed.";
    const { connection } = navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number } };
    const slow = /2g|3g/.test(connection?.effectiveType ?? "") || (connection?.downlink ?? Infinity) < 1;
    return slow || socket.isWeak ? "Your connection looks slow." : "The map service is slow to answer.";
};
const copy = computed(() => {
    const meanwhile = canGuess.value ? "You can guess from the map meanwhile." : "The round clock continues.";
    switch (phase.value) {
        case "slow":
            return { title: "Still loading the street.", detail: meanwhile };
        case "stalled":
            return { title: "Still loading the street.", detail: `${cause()} ${meanwhile}` };
        case "failed": {
            const title = google.panoramaStatus === "blocked" ? "Street View is unavailable." : "The street didn’t load.";
            const reason = socket.isOnline ? "" : "You’re offline. ";
            return { title, detail: reason + (canGuess.value ? "You can still guess from the map." : "The round clock continues.") };
        }
        default:
            return { title: "Loading the street", detail: "" };
    }
});
const announcement = ref("");
watch([phase, () => props.quiet], ([current, quiet]) => {
    if (quiet || !props.active) announcement.value = "";
    else if (current === "hidden") announcement.value = announcement.value ? "The street is ready." : "";
    else if (current !== "loading") announcement.value = `${copy.value.title} ${copy.value.detail}`;
});

const retrying = computed(() => owner.retryingMaps.value && !props.quiet);
// Mirrors the guards in retryMapRendering, which silently ignores any other call.
const canRetry = computed(
    () =>
        google.panoramaStatus === "error" &&
        google.mapStatus !== "blocked" &&
        !!owner.mapView.value &&
        owner.mapView.value.generation === owner.generation &&
        socket.isConnected &&
        socket.isOnline
);
const retry = () => {
    if (!canRetry.value || retrying.value) return;
    retried = true;
    // The button leaves with the failure; keep keyboard focus on the notice.
    card.value?.focus({ preventScroll: true });
    void battle.retryMapRendering();
};
</script>

<style scoped>
.panorama-loading {
    position: absolute;
    z-index: 3;
    inset: 0;
    pointer-events: none;
}
/* Google's logo and terms run along the bottom edge, so the veil ends above them. */
.street-veil {
    position: absolute;
    inset: 0 0 var(--street-attribution-space, calc(1.75rem + var(--gb-safe-bottom)));
    pointer-events: auto;
    background:
        radial-gradient(ellipse 85% 42% at 50% 104%, #2f6f8a52, transparent 72%),
        repeating-radial-gradient(ellipse 120% 64% at 50% 112%, transparent 0 3.4rem, #bddff51a 3.4rem calc(3.4rem + 1px)), linear-gradient(#061624, #0a2235 62%, #0d2c3f);
}
.veil-stage {
    position: absolute;
    inset: var(--hud-panel-top) var(--hud-right) var(--hud-bottom) var(--hud-left);
    display: grid;
    place-items: center;
}
.veil-card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.6rem 0.8rem;
    max-inline-size: min(21rem, 100%);
    padding: 0.75rem 1.1rem 0.75rem 0.75rem;
    border: 1px solid var(--hud-border);
    border-radius: 1.4rem;
    background: var(--gb-surface);
    box-shadow: var(--hud-shadow);
    color: var(--gb-text);
    font-size: 0.875rem;
    line-height: 1.35;
}
.veil-card:focus {
    outline: none;
}
.has-failure {
    border-color: #ff998980;
}
.veil-mark {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 3rem;
    block-size: 3rem;
    color: var(--gb-accent);
}
.veil-mark svg {
    position: absolute;
    inset: 0;
}
.veil-sweep {
    stroke-dasharray: 22 78;
    transform-origin: center;
}
.has-failure .veil-mark {
    border-radius: 50%;
    background: var(--gb-raised);
}
.veil-copy strong,
.veil-copy span {
    display: block;
}
.veil-copy strong {
    font-weight: 780;
}
.veil-copy span {
    margin-block-start: 0.12rem;
    color: var(--gb-muted);
    font-size: 0.8125rem;
    font-weight: 600;
}
.veil-retry {
    grid-column: 1 / -1;
}
/* Phones keep the leaderboard at the top and shared notices above the dock. */
.is-compact-game .veil-stage {
    inset-block: calc(var(--hud-panel-top) + min(12rem, 26dvh)) calc(var(--mobile-notice-bottom) + 2.5rem);
}
.is-landscape-game .veil-stage {
    inset-block: var(--hud-panel-top) var(--hud-dock-height);
    inset-inline-start: calc(var(--hud-left) + 14.75rem);
}
.is-tight-game .veil-stage {
    inset-block-start: var(--hud-panel-top);
    inset-inline-start: var(--hud-left);
}
@media (prefers-reduced-motion: no-preference) {
    .veil-sweep {
        animation: veil-sweep 2.4s linear infinite;
    }
    .street-veil-enter-active {
        transition: opacity 220ms ease-out;
    }
    .street-veil-leave-active {
        transition: opacity 260ms ease-in;
        pointer-events: none;
    }
    .street-veil-enter-from,
    .street-veil-leave-to {
        opacity: 0;
    }
}
@keyframes veil-sweep {
    to {
        transform: rotate(1turn);
    }
}
</style>
