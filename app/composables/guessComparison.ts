import { hasGuess } from "~/utils/resultUtils";

/** Best guesses for one finalized round. Empty until the server reveals its answer. */
export function useGuessComparison(round: () => number) {
    const { lobbySettings, revealedAnswers } = useLobbyState();
    const player = usePlayerInfo();
    const answer = computed(() => revealedAnswers.value[round()]);
    const results = computed(() => (answer.value ? (lobbySettings.value?.endResults[round()] ?? {}) : {}));
    const canCompare = computed(() => !!results.value[player.value.ID ?? ""] && Object.keys(results.value).length > 1 && Object.values(results.value).some(hasGuess));
    return { answer, results, canCompare };
}
