const codeCharacters = "123456789ABCDEFGHJKLMNPRSTUVWXYZ";
const completeCode = new RegExp(`^[${codeCharacters}]{4}$`);
const partialCode = new RegExp(`^[${codeCharacters}]{0,4}$`);
const dashedCode = new RegExp(`^[${codeCharacters}](?:-[${codeCharacters}]){3}$`);

export const normalizeLobbyCode = (value: string) => value.replace(/[a-z]/g, (letter) => letter.toUpperCase());
export const isLobbyCode = (value: string) => value.length === 4 && completeCode.test(value);
export const isPartialLobbyCode = (value: string) => partialCode.test(value);

const unusedCharacters = /[0OIQ]/;
const inviteUrl = /https?:\/\/\S+/i;

// Codes leave out the characters that are easy to misread, so say which ones.
export const lobbyCodeCharacterError = (value: string) =>
    value.trim().length <= 4 && unusedCharacters.test(normalizeLobbyCode(value)) ? "Codes never use 0, O, I or Q." : "Use the letters and digits from your host’s code.";

export function parseLobbyCode(raw: string, origin?: string): { code: string } | { error: string } {
    // Shared invitations often arrive with a sentence around the link.
    const link = raw.match(inviteUrl)?.[0];
    if (link) {
        try {
            const url = new URL(link);
            if (url.origin !== origin || url.username || url.password || url.pathname !== "/lobby/join" || url.searchParams.getAll("id").length !== 1)
                throw new Error("Invalid invite");
            const code = normalizeLobbyCode((url.searchParams.get("id") ?? "").trim());
            return isLobbyCode(code) ? { code } : { error: "This invite doesn’t contain a valid game code." };
        } catch {
            return { error: "Use an invite link from this GeoBattles site." };
        }
    }
    let value = normalizeLobbyCode(raw.replace(/\s/g, ""));
    if (dashedCode.test(value)) value = value.replaceAll("-", "");
    return isLobbyCode(value) ? { code: value } : { error: "Enter the four-character code from your host." };
}

// Turns the raw value of the four-cell input into a code. `caret` is the position
// after the edit. A full code never blocks typing: characters typed inside it
// overwrite the following cells, and characters typed after it start a new code.
export function readLobbyCodeInput(previous: string, raw: string, caret: number, origin?: string): { code: string; caret: number } | { error: string } {
    if (inviteUrl.test(raw)) {
        const link = parseLobbyCode(raw, origin);
        return "error" in link ? link : { code: link.code, caret: link.code.length };
    }

    let value = raw;
    let position = caret;
    const added = raw.length - previous.length;
    const start = caret - added;
    if (previous.length === 4 && added > 0 && start >= 0 && raw.slice(0, start) + raw.slice(caret) === previous) {
        const typed = raw.slice(start, caret).replace(/\s/g, "");
        if (!typed) return { code: previous, caret: start };
        value = start === 4 ? typed : previous.slice(0, start) + typed + previous.slice(start + typed.length);
        position = start === 4 ? typed.length : start + typed.length;
    }

    // Keyboard suggestions add spaces around what they insert.
    const code = normalizeLobbyCode(value.replace(/\s/g, ""));
    if (isPartialLobbyCode(code)) return { code, caret: Math.min(position, code.length) };
    const parsed = parseLobbyCode(value, origin);
    return "error" in parsed ? { error: lobbyCodeCharacterError(value) } : { code: parsed.code, caret: parsed.code.length };
}
