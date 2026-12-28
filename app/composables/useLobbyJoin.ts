import { createLobbyService } from "~/services/lobbyService";
import { isLobbyCode, normalizeLobbyCode } from "~/utils/lobbyCode";

export type JoinMode = "code" | "open";
type JoinAction = { target: string; mode: JoinMode };
interface CodeField {
    blur: () => void;
    finishComposition: () => boolean;
}

// Every way into a lobby from the join page: a typed code, an invite link, a listed lobby
// or a new one. An action that needs an account waits here until the player has signed in.
export function useLobbyJoin(initialMode: JoinMode, { input, focusCode }: { input: () => CodeField | null | undefined; focusCode: () => void }) {
    const route = useRoute();
    const app = useNuxtApp();
    const auth = useAuthStore();
    const lobby = useLobbyStore();
    const lobbyService = createLobbyService(useRuntimeConfig().public.BACKEND_HOST);
    const routeName = route.name;
    const mode = ref<JoinMode>(initialMode);

    function readInvite() {
        const raw = route.query.id;
        if (initialMode !== "code" || raw === undefined) return { code: "", error: "" };
        const code = typeof raw === "string" ? normalizeLobbyCode(raw.trim()) : "";
        return isLobbyCode(code) ? { code, error: "" } : { code: "", error: "This invite doesn’t contain a valid game code." };
    }

    const invite = readInvite();
    const code = ref(invite.code);
    const inputError = ref(invite.error);
    const joinError = ref("");
    const directoryError = ref("");
    const codeError = computed(() => inputError.value || joinError.value);
    const working = shallowRef<JoinAction>();
    const pending = shallowRef<JoinAction>();
    const codeCheck = shallowRef<{ target: string; controller: AbortController; provisional: boolean }>();
    const preview = shallowRef<{ target: string; found: boolean }>();
    const busy = computed(() => !!working.value || !!codeCheck.value);
    const codeStatus = computed(() => (codeCheck.value ? "checking" : working.value ? "joining" : preview.value?.found ? "found" : undefined));
    let previewTimer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    let joinedCode: string | undefined;

    function setMode(next: JoinMode) {
        if (busy.value) return;
        if (next !== mode.value) cancelCodeCheck();
        mode.value = next;
    }

    // Some keyboards keep the last letter in composition indefinitely. Validate
    // the visible code, but only enter a lobby after the IME or the player commits.
    function previewCode(target: string) {
        if (working.value || pending.value) return;
        if (target && (codeCheck.value?.target === target || preview.value?.target === target)) return;
        cancelCodeCheck();
        inputError.value = "";
        joinError.value = "";
        if (target) previewTimer = setTimeout(() => void checkAndJoinCode(target, true), 250);
    }

    function handleCodeEdit() {
        if (working.value || pending.value) return;
        if (codeCheck.value?.target === code.value) {
            codeCheck.value.provisional = false;
            return;
        }
        const result = preview.value;
        cancelCodeCheck();
        inputError.value = "";
        joinError.value = "";
        if (result?.target === code.value) {
            resolveCode(code.value, result.found);
            return;
        }
        submitCode();
    }

    function handleCodeError(message: string) {
        cancelCodeCheck();
        inputError.value = message;
        joinError.value = "";
    }

    function submitCode() {
        if (!busy.value && !inputError.value && isLobbyCode(code.value)) void checkAndJoinCode(code.value);
    }

    function submit() {
        if (joinError.value) preview.value = undefined;
        if (input()?.finishComposition()) return;
        if (!pending.value && code.value !== joinedCode) submitCode();
    }

    function cancelCodeCheck() {
        clearTimeout(previewTimer);
        preview.value = undefined;
        codeCheck.value?.controller.abort();
        codeCheck.value = undefined;
    }

    async function checkAndJoinCode(target: string, provisional = false) {
        if (!active || busy.value || mode.value !== "code" || pending.value) return;
        joinError.value = "";
        const isNavigationCurrent = app.$gameRuntime.captureNavigation();
        const controller = new AbortController();
        const check = { target, controller, provisional };
        codeCheck.value = check;
        const timeout = setTimeout(() => controller.abort(), 3000);
        let found: boolean | undefined;
        try {
            found = (await lobbyService.find(target, controller.signal)) !== null;
        } catch {
            // A failed directory request cannot establish absence. Admission can still proceed via the socket.
        } finally {
            clearTimeout(timeout);
        }

        if (codeCheck.value !== check) return;
        codeCheck.value = undefined;
        // A newer navigation may still be loading while this page is mounted.
        if (!isNavigationCurrent()) return;
        if (check.provisional) {
            if (found === undefined) {
                joinError.value = "Couldn’t check code.";
                return;
            }
            preview.value = { target, found };
            if (!found) joinError.value = "Lobby not found.";
            return;
        }
        resolveCode(target, found);
    }

    function resolveCode(target: string, found?: boolean) {
        if (found === false) {
            joinError.value = "Lobby not found.";
            return;
        }
        // Release the software keyboard before authentication or navigation.
        input()?.blur();
        void perform({ target, mode: "code" });
    }

    async function perform(action: JoinAction) {
        if (!active || working.value) return;
        if (action.mode === "code") joinError.value = "";
        else directoryError.value = "";

        if (!auth.isAuthenticated) {
            pending.value = action;
            auth.openLoginDialog("guest");
            return;
        }

        pending.value = undefined;
        working.value = action;
        try {
            if (action.target === "create") await lobby.createLobby();
            else {
                await lobby.joinLobby(action.target);
                // Enter can submit the form after the keyboard has already committed and joined.
                if (action.mode === "code") joinedCode = action.target;
            }
        } catch (cause) {
            if (active && route.name === routeName) {
                const message = cause instanceof Error ? cause.message : "Please try again.";
                if (action.mode === "code") joinError.value = message;
                else directoryError.value = message;
            }
        } finally {
            if (active) working.value = undefined;
        }
    }

    function applyInvite() {
        if (route.name !== routeName || initialMode !== "code") return;
        cancelCodeCheck();
        const next = readInvite();
        pending.value = undefined;
        joinedCode = undefined;
        setMode("code");
        code.value = next.code;
        inputError.value = next.error;
        const editing = route.query.edit === "1";
        joinError.value = "";
        if (next.code && !editing) void checkAndJoinCode(next.code);
        else focusCode();
    }

    watch(
        () => auth.isAuthenticated,
        (signedIn) => {
            if (signedIn && pending.value) void perform(pending.value);
        }
    );
    watch(
        () => auth.isLoginDialog,
        (open) => {
            if (!open && !auth.isAuthenticated) pending.value = undefined;
        }
    );

    onMounted(() => {
        watch([() => route.query.id, () => route.query.edit], applyInvite, { immediate: true });
    });
    onBeforeUnmount(() => {
        active = false;
        cancelCodeCheck();
        pending.value = undefined;
    });

    return {
        mode,
        setMode,
        code,
        codeError,
        codeStatus,
        canRetry: computed(() => !!joinError.value),
        directoryError,
        working,
        pending,
        busy,
        previewCode,
        handleCodeEdit,
        handleCodeError,
        submit,
        joinListed: (id: string) => perform({ target: id, mode: "open" }),
        create: () => perform({ target: "create", mode: "open" }),
    };
}
