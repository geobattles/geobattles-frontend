<script setup lang="ts">
import { reactions, type Reaction } from "~/types/reactions";
const lobby = useLobbyStore();
const socket = useWebSocketStore();
const { $gameRuntime, $feedback } = useNuxtApp();
const available = computed(() => socket.isConnected && lobby.lobbySettings?.phase === "WAITING");
const playing = computed(() => available.value && lobby.lobbySettings?.music === true);
const switching = ref(false);
let musicTimer: ReturnType<typeof setTimeout> | undefined;
function toggleMusic() {
    if (!available.value || switching.value || !$gameRuntime.socketActions.setMusic(!playing.value)) return;
    switching.value = true;
    musicTimer = setTimeout(() => (switching.value = false), 600);
}
const open = ref(false);
const cooling = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
function send(key: Reaction) {
    if (!available.value || cooling.value || !$gameRuntime.socketActions.react(key)) return;
    open.value = false;
    cooling.value = true;
    timer = setTimeout(() => (cooling.value = false), 1600);
}
onMounted(() => {
    watch(
        playing,
        (active, _, cleanup) => {
            if (active) cleanup($feedback.lobbyMusic());
        },
        { immediate: true }
    );
});
watch(available, (enabled) => {
    if (!enabled) open.value = false;
});
onBeforeUnmount(() => {
    clearTimeout(timer);
    clearTimeout(musicTimer);
});
</script>
<template>
    <div class="social">
        <button
            v-if="lobby.isPlayerAdmin()"
            type="button"
            class="social-tool"
            title="Lobby music"
            aria-label="Lobby music"
            :aria-pressed="playing"
            :disabled="!available || switching"
            @click="toggleMusic"
        >
            <UiIcon name="music" />
        </button>
        <button
            v-else-if="playing"
            class="social-tool"
            type="button"
            title="Sound and display"
            aria-label="Lobby music on. Sound and display"
            @click="$feedback.dialog.value = true"
        >
            <UiIcon name="music" />
        </button>
        <button class="social-tool" type="button" title="React" aria-label="Send a reaction" :disabled="!available" :aria-disabled="cooling" @click="!cooling && (open = true)">
            <UiIcon name="react" />
        </button>
        <UiDialog v-model:open="open" title="Send a reaction">
            <div class="reaction-grid">
                <button v-for="(emoji, key) in reactions" :key="key" type="button" :aria-label="key" @click="send(key)">{{ emoji }}</button>
            </div>
        </UiDialog>
    </div>
</template>
<style scoped>
.social {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 4px;
}
.social-tool,
.reaction-grid button {
    display: grid;
    place-items: center;
    background: var(--gb-raised);
    border: 1px solid var(--gb-line);
    border-radius: 50%;
    width: 44px;
    height: 44px;
    color: var(--gb-text);
}
.social-tool[aria-pressed="true"],
.social-tool:hover,
.reaction-grid button:hover {
    border-color: var(--gb-accent);
    color: var(--gb-accent);
}
.social-tool[aria-disabled="true"] {
    opacity: 0.55;
}
.reaction-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    justify-items: center;
    gap: 14px;
}
.reaction-grid button {
    width: clamp(48px, 16vw, 76px);
    height: auto;
    aspect-ratio: 1;
    font-size: 1.75rem;
}
</style>
