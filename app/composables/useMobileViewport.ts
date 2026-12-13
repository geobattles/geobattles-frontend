type Orientation = "portrait" | "landscape";
type DisplayMode = "browser" | "standalone" | "fullscreen" | "minimal-ui" | "window-controls-overlay";

interface ViewportRect {
    left: number;
    top: number;
    width: number;
    height: number;
}

interface ViewportMeasurements {
    layoutWidth: number;
    layoutHeight: number;
    visual: ViewportRect;
    usable: ViewportRect;
    scale: number;
    orientation: Orientation;
    displayMode: DisplayMode;
    elementFullscreen: boolean;
    mobile: boolean;
    coarsePointer: boolean;
    restHeight: number | undefined;
    keyboard: ViewportRect | undefined;
}

const textInputTypes = new Set(["text", "search", "email", "password", "tel", "url", "number"]);

function activeEditable() {
    const field = document.activeElement;
    if (!(field instanceof HTMLElement) || field.inputMode === "none" || field.matches(":disabled")) return null;
    if (field instanceof HTMLInputElement) return !field.readOnly && textInputTypes.has(field.type) ? field : null;
    if (field instanceof HTMLTextAreaElement) return field.readOnly ? null : field;
    return field.isContentEditable ? field : null;
}

function keyboardAdjustedRect(visual: ViewportRect, keyboard?: ViewportRect): ViewportRect {
    if (!keyboard) return visual;
    // A floating or split keyboard does not define a new rectangular viewport.
    const bottom = visual.top + visual.height;
    const docked =
        keyboard.left <= visual.left + 2 &&
        keyboard.left + keyboard.width >= visual.left + visual.width - 2 &&
        keyboard.top > visual.top &&
        keyboard.top < bottom &&
        keyboard.top + keyboard.height >= bottom - 2;
    return docked ? { ...visual, height: keyboard.top - visual.top } : visual;
}

function viewportState() {
    const measurements = shallowRef<ViewportMeasurements>();
    const editable = shallowRef<HTMLElement | null>(null);
    return { measurements, editable };
}

const key: InjectionKey<ReturnType<typeof viewportState>> = Symbol("mobile viewport");

export function provideMobileViewport() {
    const state = viewportState();
    provide(key, state);
    let stop: (() => void) | undefined;

    onMounted(() => {
        const viewport = window.visualViewport;
        const coarsePointer = window.matchMedia("(pointer: coarse)");
        const narrow = window.matchMedia("(max-width: 760px)");
        const landscape = window.matchMedia("(orientation: landscape)");
        const screenOrientation = window.screen.orientation;
        const navigation = navigator as Navigator & {
            standalone?: boolean;
            virtualKeyboard?: EventTarget & { boundingRect?: DOMRectReadOnly };
        };
        const keyboardApi = navigation.virtualKeyboard;
        const android = /Android/i.test(navigation.userAgent);
        const modeQueries = (["fullscreen", "window-controls-overlay", "standalone", "minimal-ui"] as const).map(
            (mode) => [mode, window.matchMedia(`(display-mode: ${mode})`)] as const
        );

        const rest = new Map<Orientation, { width: number; height: number; mode: DisplayMode }>();
        let frame = 0;
        let settle = 0;
        let angle = screenOrientation?.angle;
        let lastEdit = -Infinity;
        const updateShell = (height?: number, top?: number, bottom?: number) => {
            const style = document.documentElement.style;
            const setLength = (name: string, value?: number) => {
                const next = value === undefined ? "" : `${value}px`;
                if (style.getPropertyValue(name) !== next) style.setProperty(name, next);
            };
            setLength("--gb-measured-height", height);
            setLength("--gb-screen-top", top);
            setLength("--gb-screen-bottom", bottom);
        };

        const measure = () => {
            frame = 0;
            const layoutWidth = window.innerWidth;
            const layoutHeight = window.innerHeight;
            const scale = viewport?.scale || 1;
            const visual =
                viewport && viewport.width > 0 && viewport.height > 0
                    ? { left: viewport.offsetLeft, top: viewport.offsetTop, width: viewport.width, height: viewport.height }
                    : { left: 0, top: 0, width: layoutWidth, height: layoutHeight };
            const bounds = keyboardApi?.boundingRect;
            const keyboard = bounds && bounds.width > 0 && bounds.height > 0 ? { left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height } : undefined;
            const usable = keyboardAdjustedRect(visual, keyboard);
            const elementFullscreen = Boolean(document.fullscreenElement);
            const displayMode = elementFullscreen ? "fullscreen" : (modeQueries.find(([, query]) => query.matches)?.[0] ?? (navigation.standalone ? "standalone" : "browser"));
            const appWindow = displayMode === "standalone" || displayMode === "fullscreen";
            const editable = activeEditable();
            const now = performance.now();
            if (editable) lastEdit = now;
            const rotated = angle !== screenOrientation?.angle;
            angle = screenOrientation?.angle;
            const previous = state.measurements.value;
            const sameWidth = previous && Math.abs(layoutWidth - previous.layoutWidth) <= 2 && previous.displayMode === displayMode;
            // Resizing both viewports can change the CSS orientation while typing.
            // Retain the previous orientation as the keyboard retracts after blur.
            const orientation =
                coarsePointer.matches && !rotated && sameWidth && now - lastEdit < 350 && layoutHeight < (previous.restHeight ?? previous.layoutHeight) - 48
                    ? previous.orientation
                    : landscape.matches
                      ? "landscape"
                      : "portrait";
            const baseline = rest.get(orientation);
            const unoccluded = !editable && !keyboard && Math.abs(scale - 1) <= 0.02;
            const canMeasureRest = unoccluded && (appWindow || Math.abs(layoutHeight - visual.height) <= 2);
            if (!baseline && canMeasureRest && now - lastEdit >= 350) rest.set(orientation, { width: layoutWidth, height: visual.height, mode: displayMode });
            const resting = rest.get(orientation);
            const restHeight = resting && Math.abs(layoutWidth - resting.width) <= 2 && resting.mode === displayMode ? resting.height : undefined;
            state.measurements.value = {
                layoutWidth,
                layoutHeight,
                scale,
                visual,
                usable,
                orientation,
                displayMode,
                elementFullscreen,
                mobile: narrow.matches || coarsePointer.matches,
                coarsePointer: coarsePointer.matches,
                restHeight,
                keyboard,
            };
            state.editable.value = editable;

            // Installed shells may differ from CSS's dynamic viewport. Freeze the
            // shell while editing or zooming; forms already fit the usable rect.
            const sinceEdit = now - lastEdit;
            const settled = unoccluded && sinceEdit >= 350;
            // Some installed Android windows extend beneath both system bars
            // while reporting zero safe insets. Avoid extra guards in split screen.
            if (!previous || settled || previous.displayMode !== displayMode) {
                const edgeToEdge = layoutHeight >= window.screen.height - 2;
                document.documentElement.toggleAttribute("data-android-app", android && displayMode === "standalone" && edgeToEdge);
            }
            if (!appWindow || !sameWidth) updateShell();
            if (appWindow && settled) {
                const top = Math.max(0, visual.top);
                const height = Math.floor(Math.min(visual.height, layoutHeight - top));
                if (height > 0) updateShell(height, top, layoutHeight - top - height);
            }

            window.clearTimeout(settle);
            if (unoccluded && sinceEdit < 350) {
                settle = window.setTimeout(schedule, 350 - sinceEdit);
            } else if (canMeasureRest && restHeight !== visual.height) {
                // Settle the unoccluded baseline separately for each orientation.
                settle = window.setTimeout(() => {
                    rest.set(orientation, { width: layoutWidth, height: visual.height, mode: displayMode });
                    schedule();
                }, 350);
            }
        };
        const schedule = () => {
            if (!frame) frame = window.requestAnimationFrame(measure);
        };
        const subscriptions: [EventTarget | null | undefined, string][] = [
            [viewport, "resize"],
            [viewport, "scroll"],
            [window, "resize"],
            [window, "pageshow"],
            [document, "focusin"],
            [document, "focusout"],
            [document, "fullscreenchange"],
            [document, "visibilitychange"],
            [coarsePointer, "change"],
            [narrow, "change"],
            [landscape, "change"],
            [screenOrientation, "change"],
            [keyboardApi, "geometrychange"],
            ...modeQueries.map(([, query]): [EventTarget, string] => [query, "change"]),
        ];
        for (const [source, event] of subscriptions) source?.addEventListener(event, schedule);
        measure();
        stop = () => {
            for (const [source, event] of subscriptions) source?.removeEventListener(event, schedule);
            window.cancelAnimationFrame(frame);
            window.clearTimeout(settle);
            updateShell();
            document.documentElement.removeAttribute("data-android-app");
        };
    });
    onBeforeUnmount(() => stop?.());
    return computed(() => state.measurements.value);
}

export function useMobileViewport() {
    const state = inject(key);
    if (!state) throw new Error("Mobile viewport provider is missing.");
    const measurements = computed(() => state.measurements.value);
    const editable = computed(() => state.editable.value);
    const zoomed = computed(() => Math.abs((measurements.value?.scale ?? 1) - 1) > 0.02);
    const heightReduction = computed(() => {
        const view = measurements.value;
        if (!view || zoomed.value) return 0;
        const installed = view.displayMode === "standalone" || view.displayMode === "fullscreen";
        const baseline = installed ? (view.restHeight ?? view.layoutHeight) : Math.max(view.layoutHeight, view.restHeight ?? 0);
        return Math.max(0, baseline - view.usable.height);
    });
    return { measurements, editable, zoomed, heightReduction };
}

// Apply these values to a surface that needs to fit inside the visible rectangle.
// Let the browser pan freely during zoom.
export function useViewportFit(enabled: () => boolean = () => true) {
    const { measurements, zoomed, editable, heightReduction } = useMobileViewport();
    return computed(() => {
        const view = measurements.value;
        if (!enabled() || !view || zoomed.value) return undefined;
        const top = Math.max(0, view.usable.top);
        const bottom = Math.max(0, view.layoutHeight - top - view.usable.height);
        if (top + bottom <= 2) return undefined;
        return {
            "--visible-top": `${top}px`,
            "--visible-bottom": `${bottom}px`,
            "--visible-height": `${view.usable.height}px`,
            // A docked keyboard already separates this surface from the gesture bar.
            "--gb-safe-bottom": editable.value && heightReduction.value >= 64 ? "0px" : undefined,
        };
    });
}
