export type EffectsMode = "auto" | "full" | "reduced";
export type InterfaceMode = "auto" | "comfortable" | "compact";
type DisplayPreferences = { effects: EffectsMode; interface: InterfaceMode };

const storageKey = "geobattles:display";
const choices = { effects: ["auto", "full", "reduced"], interface: ["auto", "comfortable", "compact"] } as const;

// Presentation preferences for this device. They never affect scoring, clocks or
// what the server sends. The system reduced-motion setting always wins.
export function createDisplay() {
    const preferences = reactive<DisplayPreferences>({ effects: "auto", interface: "auto" });
    const systemReduced = shallowRef(false);
    const modestDevice = shallowRef(false);
    const reduced = computed(() => systemReduced.value || preferences.effects === "reduced" || (preferences.effects === "auto" && modestDevice.value));
    const listeners = new Set<() => void>();
    let motion: MediaQueryList | undefined;
    let stop: (() => void) | undefined;

    const syncMotion = () => (systemReduced.value = motion?.matches ?? false);
    const read = () => {
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
            if (choices.effects.includes(saved?.effects)) preferences.effects = saved.effects;
            if (choices.interface.includes(saved?.interface)) preferences.interface = saved.interface;
        } catch {
            /* Private browsing can disable storage. */
        }
    };
    const save = () => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(preferences));
        } catch {
            /* Session-only settings. */
        }
    };
    const paint = () => {
        const root = document.documentElement;
        root.toggleAttribute("data-reduced-effects", reduced.value);
        root.dataset.interface = preferences.interface;
    };
    // Same shape as the matchMedia("(prefers-reduced-motion: reduce)") object it
    // replaces, so motion owners keep one matches/change contract.
    const motionQuery = {
        get matches() {
            return reduced.value;
        },
        addEventListener: (_type: "change", listener: () => void) => void listeners.add(listener),
        removeEventListener: (_type: "change", listener: () => void) => void listeners.delete(listener),
    };
    function mount() {
        motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        syncMotion();
        const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
        // Browsers that hide memory can also round the core count for privacy, so
        // there a low count only counts on a touch device.
        const fewCores = (navigator.hardwareConcurrency || 8) <= 2 && (device.deviceMemory !== undefined || window.matchMedia("(pointer: coarse)").matches);
        modestDevice.value = (device.deviceMemory ?? 8) <= 2 || fewCores || device.connection?.saveData === true;
        read();
        paint();
        motion.addEventListener("change", syncMotion);
        const stopSave = watch(preferences, save);
        const stopPaint = watch([reduced, () => preferences.interface], paint, { flush: "sync" });
        const stopNotify = watch(reduced, () => [...listeners].forEach((listener) => listener()), { flush: "sync" });
        stop = () => [stopSave, stopPaint, stopNotify].forEach((end) => end());
    }
    function dispose() {
        stop?.();
        motion?.removeEventListener("change", syncMotion);
        listeners.clear();
    }
    return { preferences, reduced, systemReduced: readonly(systemReduced), modestDevice: readonly(modestDevice), motionQuery, mount, dispose };
}
export type MotionQuery = ReturnType<typeof createDisplay>["motionQuery"];
