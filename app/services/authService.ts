export class RefreshRejectedError extends Error {}

interface AuthResponse {
    AccessToken: string;
    RefreshToken: string;
    AccessExpiry: number;
    RefreshExpiry: number;
}

async function tokenRequest(url: string, body: object, operation: "Login" | "Registration" | "Refresh" | "Profile update", accessToken?: string): Promise<AuthResponse> {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...(accessToken ? { Authorization: accessToken } : {}),
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        if (operation === "Refresh") {
            if (response.status === 401 || response.status === 403) throw new RefreshRejectedError("Please sign in again.");
            throw new Error("The authentication server is unavailable.");
        }
        // Never log raw account payloads. The form maps known errors to user-facing text.
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.error === "string" && data.error ? data.error : `${operation} failed with status: ${response.status}`);
    }

    const data = await response.json();
    if (typeof data?.AccessToken !== "string" || typeof data.RefreshToken !== "string" || !Number.isSafeInteger(data.AccessExpiry) || !Number.isSafeInteger(data.RefreshExpiry)) {
        throw new Error("The authentication server returned an invalid session.");
    }
    return data;
}

export const createAuthService = (baseEndpoint: string) => ({
    login(username: string, password: string) {
        return tokenRequest(`${baseEndpoint}/auth/login`, { username, password }, "Login");
    },

    async register(username: string | null, password: string | null, displayName: string | null) {
        if (username === null && password === null) return tokenRequest(`${baseEndpoint}/auth/register/guest`, { displayname: displayName }, "Registration");
        if (!username || !password) throw new Error("Enter a username and password.");
        return tokenRequest(`${baseEndpoint}/auth/register/user`, { username, password, displayname: displayName }, "Registration");
    },

    refreshAccessToken(refreshToken: string) {
        return tokenRequest(`${baseEndpoint}/auth/refresh`, { refresh_token: refreshToken }, "Refresh");
    },

    async updateUser(displayName: string | null, password: string | null, accessToken: string) {
        if (!displayName && !password) throw new Error("Nothing to update. Provide display name or password.");
        const body = { ...(displayName && { DisplayName: displayName }), ...(password && { Password: password }) };
        return tokenRequest(`${baseEndpoint}/updateUser`, body, "Profile update", accessToken);
    },

    // The backend revokes all refresh tokens for this account. Aborting only bounds client waiting.
    async logout(accessToken: string, signal: AbortSignal): Promise<void> {
        const response = await fetch(`${baseEndpoint}/auth/logout`, { method: "GET", cache: "no-store", signal, headers: { Authorization: accessToken } });
        if (!response.ok) throw new Error(`Backend logout failed with status: ${response.status}`);
    },
});
