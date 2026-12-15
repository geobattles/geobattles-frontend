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
        [0, 126, 0.225, 0.185, 57],
        [0.145, 105, 0.21, 0.135, 49],
        [0, 420, 0.065, 0.035, 230],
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
    climb: [
        [0, 587, 0.17, 0.1],
        [0.08, 740, 0.2, 0.1],
        [0.16, 880, 0.33, 0.09],
    ],
    launch: [
        [0, 110, 0.48, 0.12, 440],
        [0.065, 294, 0.6, 0.07, 587],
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
        [0.78, 196, 0.68, 0.105],
        [1.04, 988, 0.42, 0.065],
        [1.18, 880, 0.42, 0.07],
        [1.32, 220, 0.49, 0.108],
        [1.32, 1109, 0.46, 0.075],
        [1.6, 147, 1.05, 0.125],
        [1.6, 587, 0.9, 0.085],
        [1.61, 740, 0.93, 0.068],
        [1.63, 1175, 1.04, 0.075],
    ],
} satisfies Record<string, Note[]>;
export type GameCue = keyof typeof cues;
const pulses: Partial<Record<GameCue, number | number[]>> = {
    climb: [10, 36, 13],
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

// Filter a short stereo loop to give the atmosphere width on headphones.
// The same buffer is reused across both flights and subsequent rounds.
function makeWind(context: AudioContext) {
    const buffer = context.createBuffer(2, context.sampleRate, context.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const samples = buffer.getChannelData(channel);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() - 0.5;
    }
    return buffer;
}

type FlightDirection = "dive" | "rise";
function flightVoices(context: AudioContext, output: GainNode, wind: AudioBuffer, direction: FlightDirection, duration: number) {
    const dive = direction === "dive";
    const now = context.currentTime;
    const end = now + duration;
    const swell = (peak: number, at: number) => {
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(0, now);
        envelope.gain.linearRampToValueAtTime(peak, now + duration * at);
        envelope.gain.linearRampToValueAtTime(0, end);
        envelope.connect(output);
        return envelope;
    };

    // The brightest rush of air coincides with the light trails near the street.
    const air = context.createBufferSource();
    air.buffer = wind;
    air.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.7;
    const crossing = dive ? 0.82 : 0.21;
    filter.frequency.setValueAtTime(dive ? 140 : 540, now);
    filter.frequency.exponentialRampToValueAtTime(2150, now + duration * crossing);
    filter.frequency.exponentialRampToValueAtTime(dive ? 460 : 125, end);
    air.connect(filter).connect(swell(0.52, crossing));

    // Open fifths in the countdown's key. On ascent the suspended E resolves to F♯.
    const chord = [73.42, 146.83, 220, 329.63].map((frequency, index) => {
        const tone = context.createOscillator();
        tone.type = index < 2 ? "triangle" : "sine";
        tone.frequency.setValueAtTime(frequency, now);
        if (!dive && index === 3) {
            tone.frequency.setValueAtTime(frequency, now + duration * 0.38);
            tone.frequency.exponentialRampToValueAtTime(370, now + duration * 0.55);
        }
        tone.connect(swell(0.085 / (index + 1), dive ? 0.64 : 0.55));
        return tone;
    });

    // Short, pitched landing or launch. The upper harmonics carry on phone speakers.
    const impact = context.createOscillator();
    impact.type = "triangle";
    const hit = dive ? end - Math.min(0.48, duration * 0.15) : now;
    const decay = Math.min(end, hit + 0.58);
    impact.frequency.setValueAtTime(147, hit);
    impact.frequency.exponentialRampToValueAtTime(55, Math.min(decay, hit + 0.13));
    const bass = context.createGain();
    bass.gain.value = 0;
    bass.gain.setValueAtTime(0, hit);
    bass.gain.linearRampToValueAtTime(0.18, hit + 0.018);
    bass.gain.exponentialRampToValueAtTime(0.0001, decay);
    impact.connect(bass).connect(output);
    return { air, voices: [air, ...chord, impact], end };
}

export function createGameFeedback() {
    const preferences = reactive({ sound: true, volume: 55, timer: true, haptics: true });
    const supported = reactive({ audio: false, haptics: false });
    const dialog = ref(false);
    let context: AudioContext | undefined;
    let master: GainNode | undefined;
    let activated = false;
    let disposed = false;
    let stopPreferences: (() => void) | undefined;
    let stopFlight: (() => void) | undefined;
    let wind: AudioBuffer | undefined;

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
        if (!level) stopFlight?.();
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
    // Quiet D major add9 arpeggios. The room owns the loop, the device owns its volume.
    function lobbyMusic() {
        const notes = [147, 220, 370, 554, 123.47, 185, 294, 440, 98, 147, 247, 370, 110, 165, 277, 494];
        let step = 0;
        const voices = new Set<OscillatorNode>();
        const beat = () => {
            if (!context || !master || disposed || document.hidden || context.state !== "running" || !preferences.sound || !preferences.volume) return;
            const voice = context.createOscillator();
            const gain = context.createGain();
            const now = context.currentTime;
            const accent = step % 4 === 0;
            voice.frequency.value = notes[step]!;
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(accent ? 0.063 : 0.037, now + 0.095);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
            voice.connect(gain).connect(master);
            voices.add(voice);
            voice.onended = () => voices.delete(voice);
            voice.start();
            voice.stop(now + 2.65);
            step = (step + 1) % notes.length;
        };
        beat();
        const timer = setInterval(beat, 550);
        return () => {
            clearInterval(timer);
            for (const voice of voices) voice.stop();
        };
    }
    function flight(direction: FlightDirection, durationMs: number): () => void {
        stopFlight?.();
        const silent = () => {};
        if (!activated || disposed || document.hidden || !Number.isFinite(durationMs) || durationMs < 250) return silent;
        if (!context || !master || !preferences.sound || !preferences.volume || context.state !== "running") return silent;
        const audio = context;
        try {
            wind ??= makeWind(audio);
            const mix = audio.createGain();
            const duration = durationMs / 1000;
            const { air, voices, end } = flightVoices(audio, mix, wind, direction, duration);
            for (const voice of voices) {
                voice.start();
                voice.stop(end);
            }
            mix.connect(master);
            const cancel = () => {
                if (stopFlight !== cancel) return;
                stopFlight = undefined;
                const now = audio.currentTime;
                mix.gain.setTargetAtTime(0, now, 0.005);
                for (const voice of voices) voice.stop(Math.min(end, now + 0.03));
            };
            air.onended = () => {
                mix.disconnect();
                if (stopFlight === cancel) stopFlight = undefined;
            };
            stopFlight = cancel;
            return cancel;
        } catch {
            return silent;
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
        stopFlight?.();
        wind = undefined;
        stopPreferences?.();
        for (const event of gestureEvents) window.removeEventListener(event, unlock, true);
        document.removeEventListener("visibilitychange", setLevel);
        if (context) void context.close().catch(() => {});
    }
    return { preferences, supported, dialog, play, lobbyMusic, flight, unlock, mount, dispose };
}
