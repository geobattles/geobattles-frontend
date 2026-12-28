import { rankRoundResults } from "~/utils/resultUtils";

export type ResultsView = "final" | "round";
export type MatchResults = ReturnType<typeof useMatchResults>;

// Everything the finish screen shows about the completed match: the ceremony, the
// final ranking with its closing tally, and the last round on its own.
export function useMatchResults() {
    const game = useGameMode();
    const player = usePlayerInfo();
    const { lobbySettings, finalResultsReady } = useLobbyState();
    const { getPlayerNameFromID } = usePlayerLookup();
    const { ceremony, champion, rankings, dismiss } = useWinnerCeremony(
        () => lobbySettings.value,
        () => game.modeLogic.currentState,
        () => finalResultsReady.value,
        getPlayerNameFromID
    );
    const finished = computed(() => game.modeLogic.currentState === "FINISHED" && lobbySettings.value?.phase === "FINISHED");

    // Older servers omit the match ID, so count the finished screens instead.
    const finishedVisit = ref(0);
    watch(finished, (active) => {
        if (active) finishedVisit.value++;
    });
    const matchKey = computed(() => {
        const snapshot = lobbySettings.value;
        return snapshot ? JSON.stringify([snapshot.ID, snapshot.gameId ?? finishedVisit.value]) : "";
    });

    const round = computed(() => lobbySettings.value?.currentRound ?? 0);
    const lastRound = computed(() => lobbySettings.value?.endResults[round.value] ?? {});
    const lastRoundRanks = computed(() => rankRoundResults(lastRound.value));
    const hasLastRound = computed(() => lastRoundRanks.value.length > 0);
    const chosenView = ref<ResultsView>("final");
    const view = computed<ResultsView>({
        get: () => (hasLastRound.value ? chosenView.value : "final"),
        set: (next) => (chosenView.value = next),
    });
    watch(matchKey, () => (chosenView.value = "final"));
    const ownResult = computed(() => (view.value === "round" ? lastRoundRanks.value : rankings.value).find(({ id }) => id === player.value.ID));

    const tally = useScoreAnimation();
    const standings = useStandingsMotion(
        () => rankings.value,
        () => lastRound.value,
        () => tally.progress.value,
        () => round.value <= 1
    );
    watch(
        ceremony,
        (next, previous) => {
            // Prime the previous standings beneath the celebration. Going backwards
            // on dismissal makes the players swap places twice.
            if (next) tally.prime();
            else if (previous && finished.value) tally.start(100);
            else tally.finish();
        },
        { immediate: true }
    );

    return reactive({
        finished,
        ready: finalResultsReady,
        matchKey,
        endedEarly: computed(() => !!lobbySettings.value?.endedEarly),
        ceremony,
        dismissCeremony: dismiss,
        champion,
        rankings,
        standings,
        round,
        rounds: computed(() => lobbySettings.value?.endResults ?? {}),
        lastRound,
        lastRoundRanks,
        hasLastRound,
        view,
        ownResult,
    });
}
