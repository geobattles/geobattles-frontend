import { isLobbyCode, normalizeLobbyCode } from "~/utils/lobbyCode";

export default defineNuxtRouteMiddleware(async (to) => {
    // Even public pages can include the current player's identity in the SSR payload.
    if (import.meta.server) useResponseHeader("Cache-Control").value = "private, no-store";
    // Let Nuxt render its 404 before deciding whether a known page requires sign-in.
    if (!to.matched.length) return;
    // Codes are case-sensitive on the server. Accept a lobby address typed by hand.
    const lobbyId = routeLobbyId(to);
    const code = lobbyId && normalizeLobbyCode(lobbyId);
    if (code && code !== lobbyId && isLobbyCode(code)) {
        return navigateTo({ name: to.name!, params: { id: code }, query: to.query, hash: to.hash }, { replace: true });
    }
    const app = useNuxtApp();
    const isCurrent = import.meta.client ? app.$gameRuntime.beginNavigation(to) : () => true;
    // Lobby auth belongs to the socket's absolute readiness budget, including
    // bootstrap/issuance waits. No pre-commit lobby resource changes.
    if (import.meta.client && routeLobbyId(to)) return;
    const auth = useAuthStore();
    const player = usePlayerInfo();
    const publicPaths = ["/", "/signup", "/lobby/list", "/lobby/join", "/about"];
    if (import.meta.client && publicPaths.includes(to.path) && app.$gameRuntime.getMembershipId()) return;
    // Runs before the guard decision on both SSR and client navigation, not in
    // the later root onBeforeMount hook. Tokens stay in scoped cookies/runtime.
    try {
        await auth.initializeAuth();
    } catch {
        if (!isCurrent()) return abortNavigation();
        if (!publicPaths.includes(to.path)) return navigateTo("/", { replace: true });
    }
    if (!isCurrent()) return abortNavigation();
    if (!publicPaths.includes(to.path) && (!auth.isAuthenticated || !player.value.ID)) {
        // A copied lobby address works like an invite: join after signing in.
        if (code && isLobbyCode(code)) return navigateTo({ path: "/lobby/join", query: { id: code } }, { replace: true });
        return navigateTo("/", { replace: true });
    }
    // The client runtime restores only after successful route commit. A later
    // failed/superseded navigation must leave the previous membership intact.
});
