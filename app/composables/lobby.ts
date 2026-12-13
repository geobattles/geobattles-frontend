import type { LobbyInfo } from "~/types/appTypes";
import { createLobbyService } from "~/services/lobbyService";

/**
 * LobbyStore manages all lobby-related state and operations including:
 * - Lobby creation, joining, and leaving
 * - Lobby settings management
 * - Player tracking within lobbies
 * - Managing the online lobbies list
 */
export const useLobbyStore = () => {
    const { lobbySettings, lobbyList, modifySettingsModal, rejoinTimer, finalResultsReady, finalResultsPlayerId, revealedAnswers } = useLobbyState();
    const app = useNuxtApp();
    const recovery = useLobbyRecovery();
    const playerInfo = usePlayerInfo();
    const selectedMode = useSelectedGameMode();
    const { rememberPlayers } = usePlayerLookup();
    const auth = useAuthStore();
    const { getValidAccessToken } = auth;
    const lobbyService = createLobbyService(useRuntimeConfig().public.BACKEND_HOST);

    // ================== Lobby creation and joining ==================
    /**
     * Create a new lobby on the server, connect to it via WebSocket and redirect to the lobby page
     */
    const createLobby = async (): Promise<void> => {
        const identity = playerInfo.value.ID;
        const intent = app.$gameRuntime.beginLobbyIntent();
        const isNavigationCurrent = app.$gameRuntime.captureNavigation();
        const lobbyPostParams = {
            name: `${playerInfo.value.displayName}'s Lobby`,
            roundTime: 100,
        };

        const canContinue = () => intent.isCurrent() && isNavigationCurrent() && identity === playerInfo.value.ID;
        const accessToken = await getValidAccessToken();
        if (!canContinue()) throw new Error("Lobby creation was cancelled.");
        if (!accessToken) throw new Error("User not authenticated");
        // A sign-in in another tab can replace the cookie without updating this player.
        if (!identity || parseJwt(accessToken)?.sub !== identity) throw new Error("Your account changed. Reload before creating a lobby.");

        const lobbyId = await lobbyService.createLobby(accessToken, lobbyPostParams);
        if (!canContinue()) throw new Error("Lobby creation was cancelled.");
        await recovery.join(lobbyId, intent);
    };

    /**
     * Join an existing lobby by ID, connect via WebSocket and navigate to the lobby page
     */
    const joinLobby = async (lobbyId: string) => {
        try {
            await recovery.join(lobbyId);
        } catch (error) {
            throw new Error(error instanceof Error ? `Failed to join lobby: ${error.message}` : "This lobby is currently not joinable.");
        }
    };

    /**
     * Leave the current lobby, disconnect WebSocket, reset state, and clean up game data
     */
    const leaveLobby = () => {
        try {
            app.$gameRuntime.leave(true);
        } catch (error) {
            throw new Error("Could not leave lobby.");
        }
    };

    // ================== Lobby list management ==================
    /**
     * Fetch the current list of available lobbies from the server
     */
    const fetchLobbyList = async (signal?: AbortSignal) => {
        const identity = playerInfo.value.ID;
        const token = auth.isAuthenticated ? await getValidAccessToken() : null;
        if (signal?.aborted || identity !== playerInfo.value.ID) return;
        const rows = await lobbyService.directory(token, signal);
        if (!signal?.aborted && identity === playerInfo.value.ID) lobbyList.value = rows;
    };

    /**
     * Check if the current player is the lobby admin
     */
    const isPlayerAdmin = () => {
        if (!lobbySettings.value) return false;
        return lobbySettings.value.admin === playerInfo.value.ID;
    };

    const replacePlayers = (players: LobbyInfo["playerList"]) => {
        const snapshot = lobbySettings.value;
        if (!snapshot) return;
        // Keep names and colors for players who left before the recap.
        rememberPlayers(snapshot.ID, snapshot.playerList);
        snapshot.playerList = players;
        rememberPlayers(snapshot.ID, players);
    };

    // The editor owns its draft. Keep a single authoritative snapshot, including
    // the server's empty list for World, regardless of catalog loading order.
    const applyLobbySnapshot = (snapshot: LobbyInfo) => {
        const mode = getGameModeFromSettings(snapshot.conf.mode);
        rememberPlayers(snapshot.ID, snapshot.playerList);
        const previous = lobbySettings.value;
        if (previous?.ID !== snapshot.ID || previous.phase !== snapshot.phase || snapshot.admin !== playerInfo.value.ID) {
            modifySettingsModal.value = false;
        }
        lobbySettings.value = structuredClone(snapshot);
        selectedMode.value = mode;
    };

    // Export the store's public API
    return reactive({
        // State
        lobbySettings,
        lobbyList,
        modifySettingsModal,
        rejoinTimer,
        gameId: computed(() => lobbySettings.value?.gameId ?? null),
        completedGame: computed(() =>
            finalResultsReady.value && finalResultsPlayerId.value === playerInfo.value.ID && lobbySettings.value?.phase === "FINISHED" ? lobbySettings.value : null
        ),
        revealedAnswers,
        isPlayerReady: computed(() => !!playerInfo.value.ID && lobbySettings.value?.playerList[playerInfo.value.ID]?.ready === true),
        readyPlayerCount: computed(() => Object.values(lobbySettings.value?.playerList ?? {}).filter((member) => member.ready === true).length),
        allPlayersReady: computed(() => {
            const connected = Object.values(lobbySettings.value?.playerList ?? {}).filter((member) => member.connected);
            return connected.length > 0 && connected.every((member) => member.ready === true);
        }),

        // Methods
        createLobby,
        joinLobby,
        leaveLobby,
        applyLobbySnapshot,
        replacePlayers,
        fetchLobbyList,
        isPlayerAdmin,
        setReady: (ready: boolean) => app.$gameRuntime.socketActions.setReady(ready),
    });
};
