export type SessionHandoffKind = "elsewhere" | "moved";

// Single source of copy for the "lobby is live in another window" prompt, shared
// by the prompt component, its dialog title and the assistive-technology alert.
export const sessionHandoffCopy = (kind: SessionHandoffKind) =>
    kind === "moved" ? { title: "Lobby moved", line: "It’s open in another window now." } : { title: "Continue here?", line: "Your lobby is open in another window." };

export const sessionHandoffHint = "Your seat and score carry over. An unsent guess in the other window is lost.";
