import type { Results } from "~/types/appTypes";
import type { PowerupEffect } from "~/types/powerups";
import { formatGuessDistance, hasGuess, rankRoundResults, revealOrder, type StandingsView } from "~/utils/resultUtils";
import type { AnimatedStanding } from "~/composables/useScoreAnimation";
import { roundPowerupEffects, roundScoreModifiers } from "~/utils/roundPowerups";

export type RoundStandingsProps = {
    overall: AnimatedStanding[];
    round: Results;
    guesses: Results;
    compact: boolean;
    roundOnly?: boolean;
    highlight?: string | null;
    revealed?: ReadonlySet<string> | null;
};
export function useRoundStandings(props: RoundStandingsProps, view: Ref<StandingsView>) {
    const { lobbySettings } = useLobbyState();
    const { getPlayerNameFromID } = usePlayerLookup();
    const roundRanks = computed<AnimatedStanding[]>(() => rankRoundResults(props.round));
    const nearest = computed(() => revealOrder(props.guesses).at(-1)?.[1].distance);
    const effectsByPlayer = computed(() => {
        const snapshot = lobbySettings.value;
        const byPlayer = new Map<string, PowerupEffect[]>();
        for (const effect of roundPowerupEffects(snapshot, snapshot?.currentRound ?? 0, "APPLIED")) {
            for (const id of effect.target ? [effect.source, effect.target] : [effect.source]) {
                const existing = byPlayer.get(id);
                if (existing) existing.push(effect);
                else byPlayer.set(id, [effect]);
            }
        }
        return byPlayer;
    });
    const rows = computed(() =>
        (view.value === "overall" ? props.overall : roundRanks.value).map((row) => {
            const snapshot = lobbySettings.value;
            const member = snapshot?.playerList[row.id];
            const result = props.round[row.id];
            const best = props.guesses[row.id];
            const guess = best && hasGuess(best) ? best : result;
            const pending = !!(best && hasGuess(best) && props.revealed && !props.revealed.has(row.id));
            const perfect = best?.baseScr === 5000;
            return {
                ...row,
                pending,
                perfect,
                closest: !pending && nearest.value !== undefined && best?.distance === nearest.value && hasGuess(best),
                badge: perfect ? "Perfect pin" : "Closest pin",
                result,
                modifiers: view.value === "round" && result ? roundScoreModifiers(row.id, result, effectsByPlayer.value.get(row.id)) : undefined,
                name: getPlayerNameFromID(row.id),
                presence: !member ? (snapshot ? "Left lobby" : undefined) : member.connected ? undefined : member.away ? "Away" : "Offline",
                distance: guess && hasGuess(guess) ? formatGuessDistance(guess) : result ? "No guess" : "—",
            };
        })
    );
    return rows;
}
export type StandingRow = ReturnType<typeof useRoundStandings>["value"][number];
