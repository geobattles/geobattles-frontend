import { effectScope } from "vue";
import type { User } from "~/types/appTypes";
import type { SessionClaims } from "~/utils/parseJwt";
import { createAuthService, RefreshRejectedError } from "~/services/authService";

export const useAuthStore = () => {
    const app = useNuxtApp();
    const runtime = app.$authRuntime;
    const router = useRouter();
    const config = useRuntimeConfig();
    const secureCookies = useRequestURL().protocol === "https:";
    const service = createAuthService(import.meta.server && config.BACKEND_SERVER_HOST ? config.BACKEND_SERVER_HOST : config.public.BACKEND_HOST);
    const player = usePlayerInfo();
    const isAuthenticated = useState("auth:authenticated", () => false);
    const authError = useState<string | null>("auth:error", () => null);
    const isLoginDialog = useState("auth:loginDialog", () => false);
    const loginDialogMode = useState<"login" | "guest" | "register">("auth:loginDialogMode", () => "login");
    const openLoginDialog = (mode: "login" | "guest" = "login") => {
        loginDialogMode.value = mode;
        isLoginDialog.value = true;
    };
    const isRefreshingToken = useState("auth:refreshing", () => false);
    const revision = useState("auth:revision", () => 0);

    // Fresh cookie options preserve each token's server-provided lifetime. The
    // temporary scope flushes writes and disposes Nuxt's cookie watchers/channels.
    // This is the only intentional context re-entry, including after HTTP awaits.
    const tokenCookie = (name: string, value?: string | null, expiry?: number): string | null => {
        let result: string | null = null;
        app.runWithContext(() => {
            const scope = effectScope();
            try {
                result =
                    scope.run(() => {
                        const cookie = useCookie<string | null>(name, {
                            path: "/",
                            sameSite: "lax",
                            secure: secureCookies,
                            watch: false,
                            ...(expiry === undefined ? {} : { maxAge: Math.max(0, expiry - Math.floor(Date.now() / 1000)) }),
                        });
                        if (value !== undefined) cookie.value = value;
                        return cookie.value || null;
                    }) ?? null;
            } finally {
                scope.stop();
            }
        });
        return result;
    };
    const clearTokens = () => {
        tokenCookie("access_token", null);
        tokenCookie("refresh_token", null);
    };
    const isExpired = (claims: SessionClaims) => claims.exp - 60 < Math.floor(Date.now() / 1000);
    const clearSession = (reason: "expired" | "logout" | "sign-in-failed" = "expired") => {
        const epoch = ++revision.value;
        clearTokens();
        player.value = {} as User;
        isAuthenticated.value = false;
        isRefreshingToken.value = false;
        if (reason === "logout") app.$gameRuntime?.leave(true);
        else if (reason === "expired") app.$gameRuntime?.failAuthentication();
        return epoch;
    };
    const guardAuth = (epoch: number, assertDeadline: () => void) => () => {
        assertDeadline();
        if (epoch !== revision.value) throw new Error("Authentication was cancelled.");
    };
    const saveTokenData = (data: SessionClaims, assertReady: () => void) => {
        assertReady();
        if (player.value.ID && player.value.ID !== data.sub) app.$gameRuntime?.changePlayer();
        assertReady();
        player.value = {
            ...player.value,
            username: data.user_name,
            ID: data.sub,
            displayName: data.display_name,
            guest: data.guest,
        };
        assertReady();
        isAuthenticated.value = true;
        authError.value = null;
    };
    const saveResponse = (data: Awaited<ReturnType<typeof service.login>>, assertReady: () => void) => {
        const access = parseJwt(data.AccessToken);
        const refresh = parseJwt(data.RefreshToken);
        if (access?.token_use !== "access" || refresh?.token_use !== "refresh" || access.sub !== refresh.sub) throw new Error("Please sign in again to update your session.");
        saveTokenData(access, assertReady);
        assertReady();
        tokenCookie("access_token", data.AccessToken, data.AccessExpiry);
        assertReady();
        tokenCookie("refresh_token", data.RefreshToken, data.RefreshExpiry);
    };
    const expireSession = () => {
        clearSession();
        authError.value = "Your session has expired. Please log in again.";
        if (!routeLobbyId(router.currentRoute.value) && !isLoginDialog.value) openLoginDialog();
    };
    const readinessExpired = (epoch: number) => {
        if (epoch !== revision.value) return;
        expireSession();
        authError.value = "Authentication readiness timed out. Please try signing in again.";
    };
    const readinessUnavailable = (epoch: number) => {
        if (epoch === revision.value) authError.value = "The authentication server is taking too long. Try again.";
    };
    const logout = async () => {
        // Never refresh during logout: refresh failure used to recurse into logout.
        const accessToken = tokenCookie("access_token");
        // Install the shared issuance fence before clearing state/notifying UI.
        const revocation = accessToken && runtime ? runtime.revokeLogout((signal) => service.logout(accessToken, signal)) : runtime?.waitForLogout();
        const epoch = clearSession("logout");
        const isNavigationCurrent = app.$gameRuntime?.captureNavigation() ?? (() => true);
        authError.value = null;
        openLoginDialog();
        try {
            await revocation;
        } catch (error) {
            if (epoch === revision.value) authError.value = error instanceof Error ? error.message : "Logout could not be confirmed.";
            console.warn("Backend logout could not be confirmed; local session was cleared and new sign-in is blocked.");
        }
        if (epoch === revision.value && isNavigationCurrent()) await router.replace("/");
    };
    const refreshToken = (assertParentReady: () => void = () => {}): Promise<string | null> => {
        const epoch = revision.value;
        const pending = runtime.refresh(
            epoch,
            async (assertDeadline) => {
                const assertReady = guardAuth(epoch, () => {
                    assertParentReady();
                    assertDeadline();
                });
                try {
                    assertReady();
                    await runtime.waitForLogout();
                    assertReady();
                    await runtime.waitForIssuance();
                    assertReady();
                    const refresh = tokenCookie("refresh_token");
                    const claims = parseJwt(refresh);
                    if (!refresh || claims?.token_use !== "refresh" || isExpired(claims)) {
                        expireSession();
                        return null;
                    }
                    isRefreshingToken.value = true;
                    authError.value = null;
                    assertReady();
                    const data = await service.refreshAccessToken(refresh);
                    saveResponse(data, assertReady);
                    return data.AccessToken;
                } catch (error) {
                    if (error instanceof RefreshRejectedError) {
                        // A timed-out refresh may reject after a retry has started.
                        assertReady();
                        expireSession();
                        return null;
                    }
                    throw error;
                }
            },
            () => readinessUnavailable(epoch)
        );
        // Settle with the bounded operation, even when the underlying fetch hangs.
        return pending.finally(() => {
            if (epoch === revision.value) isRefreshingToken.value = false;
        });
    };
    const getValidAccessToken = (assertParentReady: () => void = () => {}) => {
        const epoch = revision.value;
        return runtime.bounded(
            async (assertDeadline) => {
                const assertReady = guardAuth(epoch, () => {
                    assertParentReady();
                    assertDeadline();
                });
                assertReady();
                await runtime.waitForLogout();
                assertReady();
                await runtime.waitForIssuance();
                assertReady();
                const token = tokenCookie("access_token");
                const claims = parseJwt(token);
                if (token && claims?.token_use !== "access") {
                    expireSession();
                    return null;
                }
                return claims && !isExpired(claims) ? token : await refreshToken(assertReady);
            },
            () => readinessUnavailable(epoch)
        );
    };
    const authenticate = (request: () => Promise<Awaited<ReturnType<typeof service.login>>>) => {
        const epoch = ++revision.value;
        // A failed account switch (including guest → signup) must leave the
        // existing session intact. Lobby recovery still owns its failure path.
        const previousId = player.value.ID;
        const keepSession = () => previousId && previousId === player.value.ID && isAuthenticated.value && !routeLobbyId(router.currentRoute.value);
        app.$gameRuntime?.cancelLobbyIntent();
        isRefreshingToken.value = false;
        authError.value = null;
        return runtime.issue(
            async (assertDeadline) => {
                const assertReady = guardAuth(epoch, assertDeadline);
                try {
                    assertReady();
                    await runtime?.waitForLogout();
                    assertReady();
                    const data = await request();
                    saveResponse(data, assertReady);
                } catch (error) {
                    if (epoch === revision.value) {
                        if (!keepSession()) clearSession(isAuthenticated.value || routeLobbyId(router.currentRoute.value) ? "expired" : "sign-in-failed");
                        authError.value = error instanceof Error ? error.message : "Authentication failed. Please try again.";
                    }
                    throw error;
                }
            },
            () => (keepSession() ? readinessUnavailable(epoch) : readinessExpired(epoch))
        );
    };
    const login = (username: string, password: string) => authenticate(() => service.login(username, password));
    const register = (username: string | null, password: string | null, displayName: string | null) => authenticate(() => service.register(username, password, displayName));
    const updateUser = (displayName: string | null, password: string | null) => {
        const epoch = revision.value;
        const profileId = player.value.ID;
        // Cookies are shared across tabs. Never submit this draft as another
        // player or replace a new session with a late profile response.
        const assertProfile = (token: string | null) => {
            const claims = parseJwt(token);
            if (!profileId || player.value.ID !== profileId || player.value.guest || claims?.token_use !== "access" || claims.sub !== profileId) {
                throw new Error("Your account changed. Reload your profile before saving.");
            }
        };
        return runtime.bounded(
            async (assertDeadline) => {
                const assertReady = guardAuth(epoch, assertDeadline);
                try {
                    assertReady();
                    await runtime.waitForLogout();
                    assertReady();
                    const token = await getValidAccessToken(assertReady);
                    assertReady();
                    if (!token) throw new Error("Authentication required. Please log in again.");
                    assertProfile(token);
                    const data = await service.updateUser(displayName, password, token);
                    assertReady();
                    assertProfile(tokenCookie("access_token"));
                    assertProfile(data.AccessToken);
                    saveResponse(data, assertReady);
                } catch (error) {
                    if (epoch === revision.value) authError.value = error instanceof Error ? error.message : "Profile update failed. Please try again.";
                    throw error;
                }
            },
            () => readinessExpired(epoch)
        );
    };
    const initializeAuth = (): Promise<void> => {
        const epoch = revision.value;
        return runtime.bootstrap(
            epoch,
            async (assertDeadline) => {
                const assertReady = guardAuth(epoch, assertDeadline);
                try {
                    assertReady();
                    await runtime.waitForLogout();
                    assertReady();
                    await runtime.waitForIssuance();
                    // A superseded/timed-out bootstrap cannot start new auth work.
                    assertReady();
                    const token = tokenCookie("access_token");
                    const refresh = tokenCookie("refresh_token");
                    const accessClaims = parseJwt(token);
                    const refreshClaims = parseJwt(refresh);
                    if (
                        (token && accessClaims?.token_use !== "access") ||
                        (refresh && refreshClaims?.token_use !== "refresh") ||
                        (accessClaims && refreshClaims && accessClaims.sub !== refreshClaims.sub)
                    ) {
                        expireSession();
                    } else if (accessClaims && !isExpired(accessClaims)) {
                        saveTokenData(accessClaims, assertReady);
                    } else if (refreshClaims && !isExpired(refreshClaims)) {
                        await refreshToken(assertReady);
                    } else if (token || refresh || isAuthenticated.value) {
                        expireSession();
                    }
                } catch (error) {
                    if (epoch !== revision.value) return;
                    authError.value = "The authentication server is unavailable. Try again.";
                    throw error;
                }
            },
            () => readinessUnavailable(epoch)
        );
    };
    return reactive({
        isAuthenticated,
        authError,
        isLoginDialog,
        loginDialogMode,
        openLoginDialog,
        isRefreshingToken,
        login,
        register,
        logout,
        refreshToken,
        initializeAuth,
        getValidAccessToken,
        updateUser,
        isPlayerAuthenticated: () => isAuthenticated.value,
    });
};
