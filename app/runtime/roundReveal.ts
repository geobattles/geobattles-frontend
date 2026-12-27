import type { GameCue } from "./gameFeedback";
import type { MotionQuery } from "./display";
import { ASCENT_MS } from "./orbit/flightCamera";

const DROP_MS = 240;
const TRACE_MS = 460;
const TALLY_MS = 880;

type Mark = { id: string; perfect: boolean; closest: boolean; distance: string };
type Draw = (index: number, progress: number) => void;

// One cancellable clock drives the real map and the score table. No network
// handler, next-round action or powerup waits for this presentation.
export function createRoundReveal() {
    // Built once inside the game runtime plugin, where the app context is active.
    const motion: MotionQuery = useNuxtApp().$display.motionQuery;
    const active = shallowRef(false);
    const ascent = shallowRef<number | null>(null);
    const featured = shallowRef<Mark | null>(null);
    const focusId = computed(() => featured.value?.id ?? null);
    const revealed = shallowRef<ReadonlySet<string> | null>(null);
    const tally = shallowRef(1);
    let frame: number | undefined;
    let draw: Draw | undefined;
    let marks: Mark[] = [];
    let started = 0;
    let spacing = 0;

    function clear() {
        if (frame !== undefined) cancelAnimationFrame(frame);
        document.removeEventListener("visibilitychange", skip);
        motion.removeEventListener("change", skip);
        frame = draw = undefined;
        active.value = false;
        ascent.value = null;
        featured.value = null;
        revealed.value = null;
        tally.value = 1;
        marks = [];
    }
    function skip() {
        if (!active.value) return;
        try {
            marks.forEach((_, index) => draw?.(index, 1));
        } finally {
            clear();
        }
    }
    function paint(elapsed: number) {
        if (!draw) return;
        for (let i = 0; i < marks.length; i++) {
            const age = elapsed - DROP_MS - i * spacing;
            if (age < 0) break;
            draw(i, Math.min(1, age / TRACE_MS));
        }
    }
    function connect(renderer: Draw, failed: () => void) {
        if (!active.value) return false;
        // Most frames run after the async SDK render has resolved. A failed
        // layer must never leave the score table frozen on a partial result.
        draw = (index, fraction) => {
            try {
                renderer(index, fraction);
            } catch {
                draw = undefined;
                failed();
            }
        };
        paint(performance.now() - started);
        return true;
    }
    function start(guesses: Mark[], play: (cue: GameCue) => void, fly = false) {
        clear();
        if (document.hidden || (!guesses.length && !fly)) return;
        const closest = guesses.at(-1);
        const chord = closest?.perfect ? "perfect" : "reveal";
        if (motion.matches) {
            play(chord);
            return;
        }
        marks = guesses;
        spacing = Math.min(375, 1150 / Math.max(1, marks.length - 1));
        const countAt = DROP_MS + (marks.length - 1) * spacing + TRACE_MS - 65;
        active.value = true;
        revealed.value = new Set();
        tally.value = 0;
        const now = performance.now();
        ascent.value = fly ? now : null;
        started = now + (fly ? ASCENT_MS : 0);
        document.addEventListener("visibilitychange", skip);
        motion.addEventListener("change", skip);
        if (!fly) play("sweep");
        let landed = false;
        let lastPing = -Infinity;
        const advance = (now: number) => {
            const elapsed = now - started;
            if (elapsed < 0) {
                frame = requestAnimationFrame(advance);
                return;
            }
            if (ascent.value !== null) {
                ascent.value = null;
                if (!marks.length) return clear();
                play("sweep");
            }
            const index = Math.min(marks.length - 1, Math.floor((elapsed - DROP_MS) / spacing));
            const mark = marks[index];
            if (mark && mark.id !== focusId.value) {
                featured.value = mark;
                revealed.value = new Set(marks.slice(0, index + 1).map(({ id }) => id));
                if (elapsed < countAt && elapsed - lastPing > 125) {
                    lastPing = elapsed;
                    play("mark");
                }
            }
            paint(elapsed);
            if (elapsed >= countAt && !landed) {
                landed = true;
                play(chord);
            }
            const progress = Math.min(1, Math.max(0, (elapsed - countAt) / TALLY_MS));
            tally.value = 1 - (1 - progress) ** 3;
            if (progress === 1) clear();
            else frame = requestAnimationFrame(advance);
        };
        frame = requestAnimationFrame(advance);
    }
    return { active, ascent, focusId, featured, revealed, tally, start, connect, clear, skip };
}
