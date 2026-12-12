<script setup lang="ts">
import { createLobbyService } from "~/services/lobbyService";

const auth = useAuthStore();
const player = usePlayerInfo();
const returnHint = useLobbyReturnState();
const app = useNuxtApp();
const lobbyService = createLobbyService(useRuntimeConfig().public.BACKEND_HOST);
const savedLobby = computed(() => (returnHint.value?.playerId === player.value.ID ? returnHint.value : null));
const verifiedLobby = shallowRef<typeof savedLobby.value>(null);
const returnCode = computed(() => (verifiedLobby.value === savedLobby.value ? verifiedLobby.value?.id : undefined));
let stopReturnCheck: (() => void) | undefined;
const interactive = ref(false);
onMounted(() => {
    interactive.value = true;
    stopReturnCheck = watch(
        [savedLobby, () => auth.isAuthenticated],
        ([hint, authenticated], _, cleanup) => {
            verifiedLobby.value = null;
            if (!hint || !authenticated) return;

            let request: AbortController | undefined;
            const check = async () => {
                if (document.hidden || request) return;
                const controller = new AbortController();
                request = controller;
                const timeout = window.setTimeout(() => controller.abort(), 5000);
                try {
                    const token = await auth.getValidAccessToken();
                    if (!token || controller.signal.aborted || savedLobby.value !== hint) return;
                    const status = await lobbyService.admission(hint.id, token, controller.signal);
                    if (controller.signal.aborted || savedLobby.value !== hint) return;
                    if (status.retained === true) verifiedLobby.value = hint;
                    else {
                        verifiedLobby.value = null;
                        if (["OK", "LOBBY_NOT_FOUND", "REJOIN_EXPIRED", "GAME_IN_PROGRESS", "LOBBY_FULL", "SPECTATORS_FULL"].includes(status.code))
                            app.$gameRuntime.forgetReturnHint(hint);
                    }
                } catch {
                    // An unavailable server cannot confirm that the lobby closed.
                } finally {
                    window.clearTimeout(timeout);
                    request = undefined;
                }
            };
            const refresh = () => void check();
            const timer = window.setInterval(refresh, 15_000);
            document.addEventListener("visibilitychange", refresh);
            window.addEventListener("online", refresh);
            refresh();
            cleanup(() => {
                request?.abort();
                window.clearInterval(timer);
                document.removeEventListener("visibilitychange", refresh);
                window.removeEventListener("online", refresh);
            });
        },
        { immediate: true }
    );
});
onBeforeUnmount(() => stopReturnCheck?.());
const { create, creating, awaitingAuth } = useLobbyCreation();
const route = useRoute();
const showJourneyPreview = computed(() => import.meta.dev && route.query.lobbyJourney === "1");
const launchBusy = computed(() => creating.value || awaitingAuth.value);
const launch = useTemplateRef("launch");

useHead({ title: "GeoBattles" });
</script>

<template>
    <div class="landing">
        <TransitionsCinematicTransition v-if="showJourneyPreview" title="Entering your lobby" subtitle="Lobby confirmed. Opening the room…" confirmed preview>
            <template #cancel><NuxtLink class="btn btn-secondary" to="/" replace>Close preview</NuxtLink></template>
        </TransitionsCinematicTransition>
        <Header home :install-blocked="launchBusy">
            <NuxtLink class="journal" to="/journal" aria-label="Journal"><UiIcon name="journal" /><span>Journal</span></NuxtLink>
            <HomeHowToPlay />
        </Header>
        <main id="main-content" class="welcome" aria-labelledby="welcome-title">
            <HomeFirstGuess :dock="launch" />
            <div ref="launch" class="launch">
                <div class="actions">
                    <NuxtLink
                        v-if="returnCode"
                        class="action primary return-lobby"
                        :aria-label="`Return to lobby · ${returnCode}`"
                        :to="{ path: '/lobby/' + returnCode, query: { resume: '1' } }"
                    >
                        <UiIcon name="arrow" />Return to lobby <span class="return-code">{{ returnCode }}</span>
                    </NuxtLink>
                    <NuxtLink class="action browse" :class="{ primary: !returnCode }" to="/lobby/list"> <UiIcon name="users" />Browse lobbies </NuxtLink>
                    <button class="action" type="button" :disabled="!interactive || creating" :aria-busy="creating" @click="create">
                        <span v-if="creating" class="spinner" aria-hidden="true" />
                        <UiIcon v-else name="plus" />{{ creating ? "Creating lobby…" : "Create lobby" }}
                    </button>
                    <NuxtLink class="action" to="/lobby/join"><UiIcon name="ticket" />Enter code</NuxtLink>
                </div>
                <p v-if="!auth.isAuthenticated" class="player-note">
                    No account needed<span class="guide-shortcut"> · <NuxtLink to="/about">How to play</NuxtLink></span>
                </p>
                <p v-else class="player-note">
                    Playing as <NuxtLink to="/profile">{{ player.displayName }}</NuxtLink>
                </p>
            </div>
        </main>
    </div>
</template>

<style scoped>
.landing {
    --home-gutter: 5vw;
    --home-top: clamp(0.75rem, 4.2vh, 3rem);
    --home-left: max(var(--home-gutter), var(--gb-safe-left));
    --home-right: max(var(--home-gutter), var(--gb-safe-right));
    --home-bottom: max(5.3vh, var(--gb-safe-bottom));
    position: relative;
    isolation: isolate;
    min-height: max(20rem, var(--gb-viewport-height));
    display: flex;
    flex-direction: column;
    background: #010610;
}
.journal {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    margin-inline: 0.75vw auto;
    gap: 0.55em;
    text-decoration: none;
    color: #e5eef9;
    font-size: clamp(0.875rem, 1.08vw, 1.125rem);
    font-weight: 750;
}
.journal:hover,
.player-note a:hover {
    color: var(--gb-accent);
}
.welcome {
    display: grid;
    flex: 1;
    place-items: end center;
    padding: 0 var(--home-right) var(--home-bottom) var(--home-left);
    text-align: center;
}
.launch {
    position: relative;
    max-width: 100%;
    min-width: 0;
    pointer-events: none;
}
.actions {
    display: flex;
    gap: 0.25rem;
    padding: 9px;
    background: var(--gb-menu-panel);
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    box-shadow: 0 16px 50px #0108176b;
    pointer-events: auto;
}
.action {
    min-height: clamp(3.5rem, 4.17vw, 4.75rem);
    padding: 0.6em clamp(1rem, 1.81vw, 2.25rem);
    border-radius: 999px;
    background: transparent;
    border: 1px solid transparent;
    color: inherit;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.65em;
    font-size: clamp(0.9375rem, 1.22vw, 1.375rem);
    font-weight: 790;
    line-height: 1.2;
    letter-spacing: -0.024em;
    text-decoration: none;
    transition:
        background-color 160ms ease,
        box-shadow 160ms ease,
        transform 140ms ease;
}
.action .ui-icon {
    width: 1.25em;
    height: 1.25em;
}
.primary {
    padding-inline: clamp(1.25rem, 2.36vw, 3rem);
    font-size: clamp(1.0625rem, 1.26vw, 1.4rem);
    border-color: var(--gb-scenic-action-border);
    background: var(--gb-scenic-action-fill);
    color: var(--gb-scenic-action-ink);
    box-shadow: var(--gb-scenic-action-shadow);
    font-weight: 860;
}
.primary:hover {
    box-shadow: var(--gb-scenic-action-hover-shadow);
}
.action:not(.primary, :disabled):hover {
    background: var(--gb-raised);
}
.action:disabled {
    cursor: wait;
}
.return-code {
    padding: 0.22em 0.45em;
    border-radius: 0.5em;
    background: #092c1b19;
    font: 800 0.85em/1.15 var(--gb-font-mono);
    letter-spacing: 0.06em;
}
.player-note {
    margin: 1.125rem auto 0;
    font-size: clamp(0.875rem, 0.98vw, 1.125rem);
    font-weight: 620;
    color: #c6d6e5;
    text-shadow: 0 1px 5px #010610;
    overflow-wrap: anywhere;
}
.player-note a {
    pointer-events: auto;
    text-underline-offset: 0.2em;
}
.guide-shortcut {
    display: none;
}
@media (max-width: 940px), (max-width: 1100px) and (max-height: 540px) and (orientation: landscape) {
    .guide-shortcut {
        display: inline;
    }
    .player-note a {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        margin-block: calc((1lh - 44px) / 2);
        color: var(--gb-text);
        font-weight: 720;
        text-decoration: underline;
        text-decoration-color: var(--gb-line);
    }
}
@media (max-width: 980px) and (min-height: 701px) {
    .actions:has(.return-lobby) {
        display: grid;
        border-radius: 2rem;
        grid-template-columns: repeat(3, 1fr);
    }
    .return-lobby {
        grid-column: 1/-1;
    }
}
@media (max-width: 740px) {
    .landing {
        --home-top: min(2.15vh, 1.5rem);
    }
    .player-note {
        font-size: 0.75rem;
        margin-top: 1rem;
    }
}
@media (max-width: 700px) and (orientation: portrait) {
    .landing {
        --home-bottom: max(4vh, calc(var(--gb-safe-bottom) + 1rem));
        min-height: max(33rem, var(--gb-viewport-height));
    }
    .launch {
        width: min(100%, 28rem);
    }
    .launch .actions {
        display: grid;
        grid-template-columns: 1.1fr 1fr;
        border-radius: 1.8rem;
    }
    .action {
        padding-inline: 0.2em;
        font-size: clamp(0.8125rem, 3.6vw, 1rem);
        min-height: 47px;
        gap: 0.5em;
    }
    .primary,
    .browse {
        grid-column: 1/-1;
    }
    .primary {
        font-size: 1rem;
        min-height: 52px;
    }
    .player-note {
        max-width: calc(100% - 4.25rem);
        font-size: clamp(0.75rem, 3.08vw, 0.8125rem);
    }
}
@media (max-width: 370px) {
    .action:not(.primary) .ui-icon {
        display: none;
    }
}
@media (orientation: landscape) and (max-height: 560px), (max-width: 740px) and (orientation: landscape) {
    .landing {
        --home-top: 0.35rem;
        --home-gutter: 3vw;
        --home-bottom: calc(0.875rem + var(--gb-safe-bottom));
    }
    .player-note {
        margin-top: 0.875rem;
        font-size: 0.75rem;
    }
    .launch .actions {
        display: flex;
        padding: 0.3125rem;
        gap: 0.2rem;
    }
    .action {
        font-size: clamp(0.8125rem, 1.9vw, 0.9375rem);
        min-height: 44px;
        padding: 0.45em 0.85em;
        gap: 0.4em;
    }
}
@media (orientation: landscape) and (max-height: 700px) and (max-width: 980px) {
    .actions:has(.return-lobby) .action {
        padding-inline: 0.45em;
        font-size: clamp(0.75rem, 1.7vw, 0.9375rem);
    }
    .actions:has(.return-lobby) .ui-icon {
        display: none;
    }
}
@media (orientation: landscape) and (max-width: 600px) {
    .action {
        padding-inline: 0.6em;
    }
    .action:not(.primary) .ui-icon {
        display: none;
    }
    .actions:has(.return-lobby) {
        max-width: calc(100vw - 7rem);
    }
    .actions:has(.return-lobby) .action {
        min-width: 0;
        padding-inline: 0.26em;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .action:not(:disabled):hover {
        transform: translateY(-2px);
    }
    .action:not(:disabled):active {
        transform: scale(0.975);
    }
    .launch {
        animation: atlas-arrive 380ms 110ms ease-out backwards;
    }
}
</style>
