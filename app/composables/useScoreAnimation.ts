import { previousStandings, type RankedResult } from "~/utils/resultUtils";
import type { Results } from "~/types/appTypes";

// One timeline per score surface, never one timer per player.
export function useScoreAnimation() {
    const progress = ref(1);
    let frame: number | undefined;
    let motion: MediaQueryList | undefined;
    function finish() {
        if (frame !== undefined) cancelAnimationFrame(frame);
        if (import.meta.client) document.removeEventListener("visibilitychange", finish);
        motion?.removeEventListener("change", finish);
        frame = undefined;
        progress.value = 1;
    }
    function prime() {
        finish();
        progress.value = 0;
    }
    function start(delay = 0, duration = 850) {
        finish();
        motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        if (motion.matches || document.hidden) return;
        progress.value = 0;
        const begins = performance.now() + delay;
        const advance = (time: number) => {
            const amount = Math.max(0, (time - begins) / duration);
            if (amount >= 1) return finish();
            progress.value = 1 - (1 - amount) ** 3;
            frame = requestAnimationFrame(advance);
        };
        document.addEventListener("visibilitychange", finish);
        motion.addEventListener("change", finish);
        frame = requestAnimationFrame(advance);
    }
    onBeforeUnmount(finish);
    return { progress, start, finish, prime };
}

export type AnimatedStanding = RankedResult & { movement?: number; current?: () => number };

export function useStandingsMotion(overall: () => RankedResult[], round: () => Results, fraction: () => number, firstRound: () => boolean) {
    const previous = computed(() => previousStandings(overall(), round()));
    const before = computed(() => new Map(previous.value.map((row) => [row.id, row])));
    const after = computed(() => new Map(overall().map((row) => [row.id, row])));
    const reordered = computed(() => fraction() >= 0.5);
    const order = computed(() => {
        if (reordered.value) return overall();
        if (!firstRound()) return previous.value;
        // Don't give away the winner before the first pin drops.
        return [...previous.value].sort((a, b) => a.id.localeCompare(b.id)).map((row) => ({ ...row, rank: 0 }));
    });
    return computed<AnimatedStanding[]>(() =>
        order.value.map(({ id, rank }) => {
            const from = before.value.get(id);
            const to = after.value.get(id)!;
            const current = () => to.score - Math.round((to.score - (from?.score ?? 0)) * (1 - fraction()));
            return { id, rank, score: to.score, current, movement: !firstRound() && from ? from.rank - rank : 0 };
        })
    );
}
