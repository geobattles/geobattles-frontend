import { getCountryViewport } from "~/utils/countryViewport";

export function useGuessMap(props: {
    mode: "closed" | "compact" | "expanded";
    fullscreen: boolean;

    playing: boolean;
    seconds: number;
    lives: number;
}) {
    const game = useGameMode();
    const google = useGoogleStore();
    const socket = useWebSocketStore();
    const request = useRequestState();
    const { lobbySettings } = useLobbyState();
    const { isGuessPending } = useBattleRoyaleState();
    const owner = useNuxtApp().$gameRuntime.battleRoyale;

    const mapReady = computed(() => google.isMapInitialized && google.mapStatus === "ready");
    const mapVisible = computed(() => props.playing && props.mode !== "closed");
    // Opening the visibility-hidden panel does not necessarily trigger ResizeObserver.
    watch(
        mapVisible,
        (visible) => {
            if (visible) google.refreshMapLayout();
        },
        { flush: "post" }
    );
    const connected = computed(() => socket.isConnected && socket.isOnline);
    const hasDraft = computed(() => !!owner.draftMarker.value);
    const attempts = computed(() => lobbySettings.value?.conf.numAttempt ?? props.lives);

    const error = computed(() => (props.playing && request.requestError?.command === "submit_location" ? request.requestError.message : ""));
    const submitDisabled = computed(() => !props.playing || !mapReady.value || !props.seconds || !connected.value || game.modeLogic.isSubmitDisabled || isGuessPending.value);
    const hint = computed(() => {
        if (!connected.value) return "Waiting for connection";
        if (!props.lives) return "No guesses left";
        if (!mapReady.value || owner.isRestoring.value) return "Preparing the map…";
        if (!props.seconds) return "Round ending";
        if (isGuessPending.value) return "Waiting for confirmation";
        return hasDraft.value ? "Pin selected" : props.fullscreen ? "Tap map to place pin" : "Choose a spot on the map";
    });
    const zoom = (direction: number) => {
        if (mapReady.value) google.setMapZoom((google.getMap.getZoom() ?? 2) + direction);
    };
    const resetMap = () => {
        if (mapReady.value && !owner.isRestoring.value) google.resetGameplayViewport(getCountryViewport(lobbySettings.value?.conf.ccList));
    };

    return {
        mapVisible,
        mapReady,
        isRestoring: owner.isRestoring,
        zoom,
        resetMap,
        hasDraft,
        attempts,
        error,
        submitDisabled,
        isGuessPending,
        hint,
        submit: () => game.submitGuess(),
    };
}
