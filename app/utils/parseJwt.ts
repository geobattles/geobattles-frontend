export interface SessionClaims {
    sub: string;
    token_use: "access" | "refresh";
    exp: number;
    user_name: string;
    display_name: string;
    guest: boolean;
}

// Decode display and expiry data only. The backend verifies the token.
export function parseJwt(token: string | null): SessionClaims | null {
    if (!token) return null;
    try {
        const payload = token.split(".")[1];
        if (!payload) return null;
        const binary = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
        const data: Record<string, unknown> = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
        const sub = data?.sub || data?.uid;
        const purpose = data?.token_use;
        if (typeof sub !== "string" || !sub || (purpose !== "access" && purpose !== "refresh") || typeof data.exp !== "number" || !Number.isFinite(data.exp)) return null;
        const username = data.user_name || data.username;
        const displayName = data.display_name || data.name;
        return {
            sub,
            token_use: purpose,
            exp: data.exp,
            user_name: typeof username === "string" ? username : "",
            display_name: typeof displayName === "string" ? displayName : "",
            guest: data.guest === true,
        };
    } catch {
        return null;
    }
}
