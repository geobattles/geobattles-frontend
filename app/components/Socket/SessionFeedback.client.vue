<template>
    <p class="sr-only" role="alert">{{ hasIssue && !dismissed ? `${issueTitle}. ${issueMessage}` : "" }}</p>
    <!-- One prompt for every way into a lobby. It covers the entry scene, which stays mounted beneath. -->
    <SocketSessionHandoff
        v-if="handoff && !retained"
        ref="handoffScreen"
        layout="screen"
        :kind="handoff"
        :busy="busy"
        :offline="!socket.isOnline"
        :carries-match="isGameplayPhase"
        @confirm="takeOverFromPrompt()"
        @leave="emit('leaveLobby')"
    />
    <Transition name="horizon" @before-leave="revealLobby" @after-leave="emit('entryHidden')">
        <CinematicTransition
            v-if="cinematicDuration !== undefined && !retained"
            :key="String(route.query.reconnect ?? '')"
            :duration="cinematicDuration"
            :confirmed="entryConfirmed"
            :title="plainIssue ? issueTitle : 'Entering your lobby'"
            :subtitle="plainIssue ? issueMessage : cinematicStatus"
            :failed="plainIssue"
            @arrived="emit('arrived')"
        >
            <template #cancel
                ><button ref="cinematicCancel" class="btn btn-secondary" type="button" @click="emit('leaveLobby')">
                    {{ plainIssue ? cancelLabel || "Cancel" : "Cancel" }}
                </button></template
            >
            <template v-if="plainIssue" #default>
                <button class="scenic-button scenic-button-primary" type="button" :disabled="busy || !socket.isOnline" :aria-busy="busy" @click="recover()">
                    {{ recoveryAction }}
                </button>
            </template>
        </CinematicTransition>
    </Transition>
    <SocketConnectionPanel v-if="cinematicDuration === undefined && !retained && !hasIssue" tone="joining" :title="entryTitle" :description="entryMessage" :code="lobbyCode">
        <button ref="cancelJoin" class="btn btn-secondary" type="button" @click="emit('leaveLobby')">Cancel</button>
    </SocketConnectionPanel>
    <SocketConnectionPanel v-else-if="cinematicDuration === undefined && plainIssue" tone="lost" :title="issueTitle" :description="issueMessage" :code="lobbyCode">
        <button class="btn" type="button" :disabled="busy || !socket.isOnline" :aria-busy="busy" @click="recover()">
            {{ recoveryAction }}
        </button>
        <button ref="failureHome" class="btn btn-secondary" type="button" @click="emit('leaveLobby')">Home</button>
    </SocketConnectionPanel>
    <template v-else-if="retained">
        <Teleport :to="bannerTarget || 'body'" :disabled="!bannerTarget">
            <SocketConnectionBanner :status="lobby.modifySettingsModal ? null : notice" :round-running="!!roundRunning" :class="{ 'game-connection-banner': gameplay }" />
            <button v-if="hasIssue && dismissed" ref="failurePill" type="button" class="connection-failure-pill btn btn-secondary" @click="dismissed = false">
                <UiIcon name="wifi" />{{ issueTitle }}
            </button>
        </Teleport>
        <UiDialog
            v-if="hasIssue"
            class="connection-failure"
            :open="!dismissed && !auth.isLoginDialog"
            :title="issueTitle"
            @update:open="dismissed = !$event"
            @close="focusFailurePill"
        >
            <SocketSessionHandoff
                v-if="handoff"
                ref="handoffDialog"
                layout="dialog"
                :kind="handoff"
                :busy="busy"
                :offline="!socket.isOnline"
                :carries-match="isGameplayPhase"
                @confirm="takeOverFromPrompt()"
                @leave="emit('leaveLobby')"
            />
            <SocketConnectionPanel v-else embedded tone="lost" :title="issueTitle" :description="issueMessage" :code="lobbyCode">
                <button class="btn" type="button" :disabled="busy || !socket.isOnline" :aria-busy="busy" @click="recover()">
                    {{ recoveryAction }}
                </button>
                <button class="btn btn-secondary" type="button" @click="emit('leaveLobby')">Home</button>
            </SocketConnectionPanel>
        </UiDialog>
    </template>
</template>

<script setup lang="ts">
import CinematicTransition from "~/components/Transitions/CinematicTransition.vue";
import type { SessionHandoffKind } from "~/utils/sessionHandoff";

const props = defineProps<{
    retained: boolean;
    gameplay?: boolean;
    roundRunning?: boolean;
    bannerTarget?: HTMLElement | null;
    cinematicDuration?: number;
    entryConfirmed?: boolean;
    cancelLabel?: string;
}>();
const emit = defineEmits<{ leaveLobby: []; focusLobby: []; arrived: []; entryHidden: [] }>();
const socket = useWebSocketStore();
const auth = useAuthStore();
const notice = useConnectionNotice();
const router = useRouter();
const route = useRoute();
const recovery = useLobbyRecovery();
const lobby = useLobbyStore();
const toast = useToast();
const { captureNavigation } = useNuxtApp().$gameRuntime;
const cancelJoin = ref<HTMLButtonElement | null>(null);
const cinematicCancel = ref<HTMLButtonElement | null>(null);
const handoffScreen = ref<{ focusPrimary: () => void } | null>(null);
const handoffDialog = ref<{ focusPrimary: () => void } | null>(null);
const failureHome = ref<HTMLButtonElement | null>(null);
const failurePill = ref<HTMLButtonElement | null>(null);
const busy = ref(false);
const dismissed = ref(false);
const lobbyCode = computed(() => routeLobbyId(route));
const failure = computed(() => (socket.connectionState === "disconnected" ? socket.connectionError : null));
const isConflict = computed(() => !!socket.conflict);
const isDisplaced = computed(() => failure.value?.code === "SESSION_REPLACED");
const handoff = computed<SessionHandoffKind | null>(() => (isConflict.value ? "elsewhere" : isDisplaced.value ? "moved" : null));
const hasIssue = computed(() => isConflict.value || !!failure.value);
const inlineIssue = computed(() => !props.retained && hasIssue.value);
const plainIssue = computed(() => inlineIssue.value && !handoff.value);
const isGameplayPhase = computed(() => !!props.gameplay || (!!lobby.lobbySettings?.phase && lobby.lobbySettings.phase !== "WAITING"));
const needsSignIn = computed(() => failure.value?.code === "AUTHENTICATION_REQUIRED");
const failureTitles: Record<string, string> = {
    LOBBY_FULL: "Lobby is full",
    SPECTATORS_FULL: "Spectator area is full",
    GAME_IN_PROGRESS: "Match in progress",
    ALREADY_CONNECTED: "Player already connected",
    AUTHENTICATION_REQUIRED: "Sign in to return",
    IDENTITY_CHANGED: "Player changed",
};
const issueTitle = computed(() => (handoff.value ? sessionHandoffCopy(handoff.value).title : (failureTitles[failure.value?.code ?? ""] ?? "Connection lost")));
const issueMessage = computed(() => (handoff.value ? sessionHandoffCopy(handoff.value).line : failure.value?.message || "We couldn’t reach the lobby."));
const recoveryAction = computed(() => (needsSignIn.value ? "Sign in" : "Try again"));
const entryTitle = computed(() => (!socket.isOnline ? "Waiting for internet…" : props.gameplay || route.query.resume === "1" ? "Returning to lobby…" : "Joining lobby…"));
const entryMessage = computed(() => {
    if (!socket.isOnline) return "We’ll try again when your connection returns.";
    if (socket.isConnected) return props.gameplay ? "Opening the game…" : "Opening the lobby…";
    return "Waiting for the game server to confirm your place.";
});
const cinematicStatus = computed(() => {
    if (!socket.isOnline) return "Waiting for internet. We’ll reconnect when you’re back online.";
    if (socket.connectionState === "reconnecting") return "Reconnecting to the lobby…";
    if (props.entryConfirmed) return "Lobby confirmed. Opening the room…";
    return "Connecting to the game server…";
});
const revealLobby = (element: Element) => {
    if (element.contains(document.activeElement)) {
        if (props.retained) emit("focusLobby");
        else void nextTick(() => cinematicCancel.value?.focus({ preventScroll: true }));
    }
    element.setAttribute("inert", "");
};
watch([failure, isConflict], () => (dismissed.value = false));
watch(inlineIssue, async (shown) => {
    if (!shown) return;
    const focusHome = !!cancelJoin.value && document.activeElement === cancelJoin.value;
    await nextTick();
    if (!inlineIssue.value) return;
    if (handoff.value) {
        if (socket.isOnline) handoffScreen.value?.focusPrimary();
    } else if (focusHome) failureHome.value?.focus({ preventScroll: true });
});
const focusFailurePill = async () => {
    await nextTick();
    if (dismissed.value && hasIssue.value && !lobby.modifySettingsModal) failurePill.value?.focus({ preventScroll: true });
};

const takeOver = async () => {
    const id = lobbyCode.value;
    if (!id || busy.value || !socket.isOnline) return;
    busy.value = true;
    const ownsFeedback = captureNavigation();
    try {
        await recovery.takeOver(id);
    } catch {
        if (ownsFeedback() && !socket.connectionError && !socket.conflict) {
            toast.add({ severity: "error", summary: "Couldn’t reconnect", detail: "Please try again." });
        }
    } finally {
        busy.value = false;
    }
};
const recover = async (afterSignIn = false, takeover = false) => {
    const id = lobbyCode.value;
    if (!id || busy.value || !socket.isOnline) return;
    if (needsSignIn.value && !afterSignIn) {
        auth.openLoginDialog();
        return;
    }
    busy.value = true;
    let ownsFeedback = captureNavigation();
    try {
        // Deliberate same-lobby navigation requests a fresh attempt; the
        // committed route remains the sole owner of admission.
        if (takeover) recovery.armTakeOver(id);
        if (await router.replace({ path: route.path, query: { ...route.query, reconnect: String(Date.now()) } })) {
            if (takeover) recovery.clearTakeOver();
            return;
        }
        ownsFeedback = captureNavigation();
        await recovery.restore(id);
    } catch {
        if (takeover) recovery.clearTakeOver();
        if (ownsFeedback() && !socket.connectionError && !socket.conflict) {
            toast.add({ severity: "error", summary: "Couldn’t reconnect", detail: "Please try again." });
        }
    } finally {
        busy.value = false;
    }
};
const takeOverFromPrompt = () => {
    if (isConflict.value) void takeOver();
    else void recover(false, true);
};
watch(
    () => auth.isLoginDialog,
    (open, wasOpen) => {
        if (!open && wasOpen && needsSignIn.value && auth.isAuthenticated) void recover(true);
    }
);
</script>

<style scoped>
.game-connection-banner {
    position: fixed;
    z-index: 46;
    inset-inline: max(12px, var(--gb-safe-left)) max(12px, var(--gb-safe-right));
    bottom: calc(82px + var(--gb-safe-bottom));
    width: min(360px, calc(100% - max(12px, var(--gb-safe-left)) - max(12px, var(--gb-safe-right))));
    margin-inline: auto;
    pointer-events: none;
}
/* Keep the restored announcement for assistive tech, but give map recovery
   priority when its controls are in the same part of the gameplay surface. */
:global(.game-page:has(.maps-recovery) .game-connection-banner:has([data-tone="sage"])) {
    clip-path: inset(50%);
}
.connection-failure {
    width: min(400px, calc(100% - 1rem));
}
.connection-failure-pill {
    position: fixed;
    z-index: 49;
    top: calc(6rem + var(--gb-safe-top));
    left: max(0.5rem, var(--gb-safe-left));
    color: var(--gb-coral);
    min-height: 44px;
}
:global(.game-page .connection-failure-pill) {
    top: auto;
    left: 50%;
    bottom: calc(82px + var(--gb-safe-bottom));
    transform: translateX(-50%);
}
@media (max-height: 440px) and (orientation: landscape) {
    .game-connection-banner,
    :global(.game-page .connection-failure-pill) {
        bottom: calc(74px + var(--gb-safe-bottom));
    }
}
</style>
