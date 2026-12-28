// Readiness and starting, shared by the waiting room and the rematch panel.
export function useReadyCheck(options: { replay: () => boolean; cueActive: () => boolean }) {
    const lobby = useLobbyStore();
    const socket = useWebSocketStore();
    const actions = useLobbySocketActions();
    const player = usePlayerInfo();
    const request = useRequestState();
    const { $feedback } = useNuxtApp();
    const online = computed(() => socket.isConnected && socket.isOnline);
    const memberCount = computed(() => Object.values(lobby.lobbySettings?.playerList ?? {}).filter((member) => member.connected || member.ready).length);
    const me = computed(() => (player.value.ID ? lobby.lobbySettings?.playerList[player.value.ID] : undefined));
    const canReady = computed(() => online.value && !!me.value?.connected && !lobby.modifySettingsModal && ["WAITING", "FINISHED"].includes(lobby.lobbySettings?.phase ?? ""));
    const showCue = computed(() => options.cueActive() && !lobby.isPlayerReady && canReady.value && !request.isReadyPending && !request.isStartPending);
    const showStart = computed(() => lobby.isPlayerAdmin() && (lobby.allPlayersReady || request.isStartPending));
    const blockedReason = computed(() => {
        if (!online.value) return "Reconnect before starting.";
        if (!lobby.allPlayersReady) return "Waiting for every explorer to mark ready.";
        if (lobby.modifySettingsModal) return "Finish reviewing the settings first.";
        return actions.startUnavailableReason;
    });
    const startFeedback = () => {
        if (actions.startUnavailableReason && blockedReason.value === actions.startUnavailableReason) return "Maps is not configured in this build.";
        return blockedReason.value || "Everyone is ready.";
    };
    const feedback = computed(() => {
        const replay = options.replay();
        if (request.isReadyPending) return "Updating readiness…";
        if (request.isStartPending) return replay ? "Finding your next location…" : "Finding a location…";
        if (!online.value) return replay ? "Reconnecting…" : "";
        if (!replay) {
            if (showStart.value) return startFeedback();
            if (!lobby.isPlayerReady) return "";
            return lobby.allPlayersReady ? "Waiting for the host to start." : "Waiting for the other players.";
        }
        if (!lobby.isPlayerReady) return me.value?.rematchSeat ? "Your rematch seat is open." : "";
        if (!lobby.allPlayersReady) return "Waiting for players.";
        return lobby.isPlayerAdmin() ? startFeedback() : "Waiting for the host.";
    });
    watch(
        () => me.value?.ready,
        (ready, previous) => {
            if (ready && previous === false && canReady.value) $feedback.play("ready");
        }
    );
    const toggleReady = () => {
        if (canReady.value && !request.isReadyPending && !request.isStartPending) lobby.setReady(!lobby.isPlayerReady);
    };
    const start = () => {
        if (!blockedReason.value && !request.isStartPending && !request.isReadyPending) actions.start();
    };
    return { memberCount, canReady, showCue, showStart, blockedReason, feedback, toggleReady, start };
}
