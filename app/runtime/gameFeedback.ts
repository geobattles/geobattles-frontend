// All voices share a quiet master bus. Notes are [start, Hz, duration, level, end Hz].
// The same D-major motif grows from a pin drop to a complete expedition.
type Note = readonly [number, number, number, number, number?];
const cues = {
    pin: [
        [0, 980, 0.085, 0.12, 440],
        [0.025, 587, 0.18, 0.07],
    ],
    lock: [
        [0, 370, 0.11, 0.13],
        [0.055, 554, 0.21, 0.1],
    ],
    ready: [
        [0, 440, 0.15, 0.12],
        [0.075, 587, 0.28, 0.09],
    ],
    join: [
        [0, 587, 0.12, 0.075],
        [0.09, 740, 0.26, 0.08],
    ],
    start: [
        [0, 147, 0.36, 0.12, 294],
        [0.08, 440, 0.28, 0.12],
        [0.14, 587, 0.46, 0.09],
    ],
    countdown: [
        [0, 294, 0.16, 0.13],
        [0, 588, 0.08, 0.045],
    ],
    tick: [[0, 680, 0.055, 0.065, 540]],
    urgent: [
        [0, 880, 0.095, 0.115, 660],
        [0.11, 880, 0.055, 0.05],
    ],
    sweep: [
        [0, 98, 0.62, 0.15, 294],
        [0.09, 220, 0.5, 0.065, 440],
    ],
    mark: [
        [0, 587, 0.12, 0.09],
        [0.025, 880, 0.1, 0.045],
    ],
    reveal: [
        [0, 294, 0.38, 0.13],
        [0.07, 440, 0.32, 0.1],
        [0.14, 740, 0.5, 0.105],
    ],
    perfect: [
        [0, 440, 0.23, 0.13],
        [0.07, 587, 0.28, 0.11],
        [0.14, 740, 0.34, 0.1],
        [0.21, 1175, 0.65, 0.09],
    ],
    victory: [
        [0, 147, 1.2, 0.14],
        [0, 294, 0.46, 0.105],
        [0.12, 370, 0.36, 0.11],
        [0.24, 440, 0.35, 0.1],
        [0.38, 587, 0.81, 0.1],
        [0.52, 740, 0.84, 0.1],
        [0.68, 880, 1.05, 0.09],
        [0.71, 1175, 1.25, 0.055],
    ],
} satisfies Record<string, Note[]>;
export type GameCue = keyof typeof cues;
const pulses: Partial<Record<GameCue, number | number[]>> = {
    pin: 8,
    lock: 14,
    ready: 10,
    start: 19,
    urgent: 7,
    reveal: [10, 50, 16],
    perfect: [15, 48, 22],
    victory: [18, 60, 16, 60, 28],
};

const storageKey = "geobattles.feedback.v1";
export function createGameFeedback() {
    const preferences = reactive({ sound: true, volume: 55, timer: true, haptics: true });
    const supported = reactive({ audio: false, haptics: false });
    const dialog = ref(false);
    let context: AudioContext | undefined;
    let master: GainNode | undefined;
    let activated = false;
    let disposed = false;
    let stopPreferences: (() => void) | undefined;

    function readPreferences() {
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
            for (const key of ["sound", "timer", "haptics"] as const) {
                if (typeof saved?.[key] === "boolean") preferences[key] = saved[key];
            }
            if (Number.isFinite(saved?.volume)) preferences.volume = Math.round(Math.max(0, Math.min(100, saved.volume)));
        } catch {
            /* Private browsing can disable storage. */
        }
    }
    const setLevel = () => {
        if (!context || !master) return;
        const level = document.hidden || !preferences.sound ? 0 : (preferences.volume / 100) ** 1.5;
        master.gain.setTargetAtTime(level, context.currentTime, 0.008);
    };
    // Unlock only inside a gesture. A refused resume must never interrupt a game.
    function unlock() {
        activated = true;
        if (disposed || !supported.audio || !preferences.sound || document.hidden) return;
        try {
            if (!context) {
                context = new AudioContext();
                master = context.createGain();
                master.gain.value = 0;
                master.connect(context.destination);
                setLevel();
            }
            if (context.state !== "running") void context.resume().catch(() => {});
        } catch {
            supported.audio = false;
        }
    }

    function play(cue: GameCue) {
        if (!activated || disposed || document.hidden) return;
        if (!preferences.timer && (cue === "tick" || cue === "urgent")) return;
        const pulse = pulses[cue];
        if (pulse && preferences.haptics && supported.haptics) {
            try {
                navigator.vibrate(pulse);
            } catch {
                supported.haptics = false;
            }
        }
        if (!context || !master || !preferences.sound || !preferences.volume || context.state !== "running") return;
        try {
            const now = context.currentTime;
            for (const [delay, hz, duration, level, end] of cues[cue] as Note[]) {
                const voice = context.createOscillator();
                const envelope = context.createGain();
                const start = now + delay;
                voice.type = hz < 300 ? "triangle" : "sine";
                voice.frequency.setValueAtTime(hz, start);
                if (end) voice.frequency.exponentialRampToValueAtTime(end, start + duration);
                envelope.gain.setValueAtTime(0, start);
                envelope.gain.linearRampToValueAtTime(level, start + 0.006);
                envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
                voice.connect(envelope).connect(master);
                voice.start(start);
                voice.stop(start + duration + 0.01);
            }
        } catch {
            /* Device or context closed during playback. */
        }
    }
    const gestureEvents = ["pointerdown", "pointerup", "keydown", "click"] as const;
    function mount() {
        supported.audio = typeof AudioContext !== "undefined";
        supported.haptics = typeof navigator.vibrate === "function";
        preferences.haptics = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        readPreferences();
        stopPreferences = watch(
            preferences,
            () => {
                setLevel();
                try {
                    localStorage.setItem(storageKey, JSON.stringify(preferences));
                } catch {
                    /* Session-only settings. */
                }
            },
            { flush: "sync" }
        );
        for (const event of gestureEvents) window.addEventListener(event, unlock, true);
        document.addEventListener("visibilitychange", setLevel);
    }
    function dispose() {
        if (disposed) return;
        disposed = true;
        stopPreferences?.();
        for (const event of gestureEvents) window.removeEventListener(event, unlock, true);
        document.removeEventListener("visibilitychange", setLevel);
        if (context) void context.close().catch(() => {});
    }
    return { preferences, supported, dialog, play, unlock, mount, dispose };
}
