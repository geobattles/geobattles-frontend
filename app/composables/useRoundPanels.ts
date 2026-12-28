import type { LiveGuessFeedback } from "~/utils/resultUtils";
export function useRoundPanels({
    compactViewport,
    tightLayout,
    playing,
    roundKey,
    lives,
}: {
    compactViewport: Readonly<Ref<boolean>>;
    tightLayout: Readonly<Ref<boolean>>;
    playing: Readonly<Ref<boolean>>;
    roundKey: Readonly<Ref<string>>;
    lives: Readonly<Ref<number>>;
}) {
    const { roundDeadline } = useLobbyState();
    const scoreboard = useTemplateRef<{ focusToggle: () => void }>("scoreboard");
    const game = useGameMode();
    const ui = useUIManagerStore();

    const player = usePlayerInfo();

    const guessMap = useTemplateRef<{
        surface: HTMLElement | null;
        scoresHost: HTMLElement | null;
        timerHost: HTMLElement | null;
        focusLauncher: () => void;
        focusClose: () => void;
    }>("guessMap");
    const menu = useTemplateRef<{ focusScores: () => void; menuOpen: boolean; closeMenu: (restoreFocus?: boolean) => void }>("menu");

    const mapPreference = ref<"closed" | "compact" | "expanded" | null>(null);
    const mapMode = computed(() => {
        const preference = mapPreference.value ?? (compactViewport.value ? "closed" : "compact");
        return compactViewport.value && preference !== "closed" ? "expanded" : preference;
    });
    const mapModal = computed(() => playing.value && compactViewport.value && mapMode.value === "expanded");

    const desktopScoresOpen = ref(true);
    const mobileExpanded = ref(false);
    const scoresTucked = computed(() => tightLayout.value && !mobileExpanded.value);
    const scoreboardVisible = computed(() => (compactViewport.value ? !scoresTucked.value : desktopScoresOpen.value));

    const isScoreboardPeek = computed(() => compactViewport.value && !mobileExpanded.value);
    const scoresExpanded = ref(false);

    const closeScores = () => {
        desktopScoresOpen.value = false;
        void nextTick(() => menu.value?.focusScores());
    };
    const collapseExpandedScores = () => {
        mobileExpanded.value = false;

        scoreboard.value?.focusToggle();
    };
    const toggleScores = () => {
        if (!compactViewport.value) {
            if (desktopScoresOpen.value) closeScores();
            else desktopScoresOpen.value = true;
            return;
        }
        menu.value?.closeMenu();
        mobileExpanded.value = !mobileExpanded.value;
    };

    const openMap = async () => {
        menu.value?.closeMenu();
        mapPreference.value = compactViewport.value ? "expanded" : "compact";
        await nextTick();
        if (playing.value && mapMode.value !== "closed" && !mapModal.value) guessMap.value?.focusClose();
    };
    const closeMap = async () => {
        mapPreference.value = "closed";
        await nextTick();
        if (playing.value && mapMode.value === "closed" && !document.querySelector("dialog[open]")) guessMap.value?.focusLauncher();
    };
    const toggleMapSize = () => {
        mapPreference.value = mapMode.value === "expanded" ? "compact" : "expanded";
    };

    watch(mapModal, (modal, _previous, onCleanup) => {
        if (!modal) return;
        const frame = requestAnimationFrame(() => guessMap.value?.focusClose());
        onCleanup(() => cancelAnimationFrame(frame));
    });

    const onOverlayKeydown = (event: KeyboardEvent) => {
        if (event.defaultPrevented || !playing.value || document.querySelector("dialog[open]")) return;
        if (event.key === "Escape") {
            const inMap = !!guessMap.value?.surface?.contains(document.activeElement);
            if (menu.value?.menuOpen) menu.value.closeMenu(true);
            else if (compactViewport.value && mobileExpanded.value) collapseExpandedScores();
            else if (mapModal.value || (inMap && mapMode.value !== "closed")) void closeMap();
            else if (!compactViewport.value && scoreboardVisible.value) closeScores();
            else return;
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (!mapModal.value || event.key !== "Tab") return;
        const panel = guessMap.value?.surface;
        if (!panel) return;
        const controls = Array.from(panel.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, summary, [tabindex]")).filter(
            (element) =>
                element.tabIndex >= 0 &&
                !element.matches(':disabled, [aria-disabled="true"]') &&
                element.getClientRects().length &&
                getComputedStyle(element).visibility === "visible" &&
                !element.closest("[inert]")
        );
        const first = controls[0];
        const last = controls.at(-1);
        if (first && last && (!panel.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last))) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
        }
    };

    const onGuess = (event: CustomEvent<LiveGuessFeedback>) => {
        if (!playing.value || event.detail.playerId !== player.value.ID) return;
        if (mapModal.value && lives.value > 0 && (roundDeadline.value ?? 0) - Date.now() > 15_000) void closeMap();
    };
    const resetRoundPanels = () => {
        menu.value?.closeMenu();
        mapPreference.value = null;
        desktopScoresOpen.value = true;
        mobileExpanded.value = false;
        scoresExpanded.value = false;
    };
    watch(roundKey, resetRoundPanels);
    watch(
        () => game.modeLogic.currentState,
        (phase) => {
            if (phase !== "PLAYING" && phase !== "STARTING") resetRoundPanels();
        }
    );

    onMounted(() => {
        document.addEventListener("keydown", onOverlayKeydown, true);
        ui.on("liveGuess", onGuess);
    });
    onBeforeUnmount(() => {
        document.removeEventListener("keydown", onOverlayKeydown, true);
        ui.off("liveGuess", onGuess);
    });

    return {
        guessMap,
        mapMode,
        mapModal,
        openMap,
        closeMap,
        toggleMapSize,
        scoreboardVisible,
        scoresTucked,
        isScoreboardPeek,
        scoresExpanded,
        toggleScores,
        closeScores,
        collapseExpandedScores,
    };
}
