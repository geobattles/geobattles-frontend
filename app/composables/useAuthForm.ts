export type AuthMode = "login" | "guest" | "register";
type AuthField = "username" | "displayname";

const submitLabels: Record<AuthMode, { idle: string; busy: string }> = {
    guest: { idle: "Continue as guest", busy: "Joining as guest…" },
    register: { idle: "Create account", busy: "Creating account…" },
    login: { idle: "Sign in", busy: "Signing in…" },
};

function failureMessage(cause: unknown) {
    const message = cause instanceof Error ? cause.message.toLowerCase() : "";
    if (message === "invalid credentials") return "Username or password is incorrect.";
    if (message.startsWith("could not create user;")) return "Check your account details or try a different username.";
    if (message.startsWith("could not create guest;")) return "Check your display name and try again.";
    return cause instanceof TypeError ? "Could not connect. Try again." : "Authentication failed. Try again.";
}

// Signing in, signing up and playing as a guest share one form: names carry over
// between the modes, while each mode with a password keeps its own.
export function useAuthForm(mode: Ref<AuthMode>, on: { invalid: (field: AuthField) => void; submitting: () => void; authenticated: () => void; failed: () => void }) {
    const auth = useAuthStore();
    const username = ref("");
    const displayName = ref("");
    const passwords = reactive({ login: "", register: "" });
    const password = computed({
        get: () => passwords[mode.value === "register" ? "register" : "login"],
        set: (value) => (passwords[mode.value === "register" ? "register" : "login"] = value),
    });
    const busy = ref(false);
    const error = ref("");
    const submitLabel = computed(() => submitLabels[mode.value][busy.value ? "busy" : "idle"]);
    let mounted = true;

    watch(mode, () => (error.value = ""));
    onBeforeUnmount(() => {
        mounted = false;
    });

    function reject(field: AuthField, message: string) {
        error.value = message;
        on.invalid(field);
    }

    async function submit() {
        if (busy.value) return;
        const kind = mode.value;
        const name = displayName.value.trim();
        if (kind === "register" && username.value.trim().length < 3) return reject("username", "Enter a username of at least 3 characters.");
        if (kind !== "login" && (name.length < 3 || name.length > 15)) return reject("displayname", "Enter a display name of 3–15 characters.");

        error.value = "";
        busy.value = true;
        on.submitting();
        try {
            if (kind === "login") await auth.login(username.value, passwords.login);
            else if (kind === "register") await auth.register(username.value, passwords.register, name);
            else await auth.register(null, null, name);
            if (!mounted) return;
            passwords.login = "";
            passwords.register = "";
            on.authenticated();
        } catch (cause) {
            if (!mounted) return;
            on.failed();
            error.value = failureMessage(cause);
        } finally {
            busy.value = false;
        }
    }

    return { username, displayName, password, busy, error, submitLabel, submit };
}
