import type { LiveGuessFeedback } from "~/utils/resultUtils";
export function useLiveScoreFeedback() {
    const game = useGameMode();

    const player = usePlayerInfo();
    const lobby = useLobbyStore();

    const { getPlayerNameFromID } = usePlayerLookup();
    const effects = reactive(new Map<string, LiveGuessFeedback>());
    const moves = reactive(new Map<string, number>());
    const moveTimers = new Map<string, ReturnType<typeof setTimeout>>();
    function shift(id: string, delta: number) {
        moves.set(id, delta);
        clearTimeout(moveTimers.get(id));
        moveTimers.set(
            id,
            setTimeout(() => {
                moves.delete(id);
                moveTimers.delete(id);
            }, 1500)
        );
    }
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const announcement = ref("");

    const ui = useUIManagerStore();
    const socket = useWebSocketStore();
    const clearFeedback = () => {
        timers.forEach(clearTimeout);
        timers.clear();
        moveTimers.forEach(clearTimeout);
        moveTimers.clear();
        moves.clear();
        effects.clear();
        announcement.value = "";
    };
    const onGuess = (event: CustomEvent<LiveGuessFeedback>) => {
        if (game.modeLogic.currentState !== "PLAYING") return;
        const cue = event.detail;
        if (cue.kind === "lead") {
            for (const [id, earlier] of effects) {
                if (earlier.kind === "lead") effects.set(id, { ...earlier, kind: "guess" });
            }
        }
        if (cue.passed) shift(cue.playerId, cue.passed);
        for (const id of cue.displaced) shift(id, -1);
        effects.set(cue.playerId, cue);
        clearTimeout(timers.get(cue.playerId));
        const summary = cue.kind === "lead" ? " and took the lead" : cue.kind === "climb" ? ` and moved up ${cue.passed} ${cue.passed === 1 ? "place" : "places"}` : "";
        announcement.value =
            cue.playerId === player.value.ID
                ? ""
                : `${getPlayerNameFromID(cue.playerId)} placed guess ${cue.attempt}${summary}${cue.displaced.includes(player.value.ID ?? "") ? " and overtook you" : ""}.`;
        timers.set(
            cue.playerId,
            setTimeout(
                () => {
                    effects.delete(cue.playerId);
                    timers.delete(cue.playerId);
                },
                cue.kind === "lead" ? 2200 : 1600
            )
        );
    };
    watch([() => lobby.lobbySettings?.ID, () => game.modeLogic.currentRound, () => game.modeLogic.currentState, () => socket.isConnected], clearFeedback, { flush: "sync" });
    onMounted(() => ui.on("liveGuess", onGuess));
    onBeforeUnmount(() => {
        ui.off("liveGuess", onGuess);
        clearFeedback();
    });

    return { effects, moves, announcement };
}
