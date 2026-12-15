export const reactions = { wave: "👋", fire: "🔥", laugh: "😂", heart: "❤️", globe: "🌍", clap: "👏" } as const;
export type Reaction = keyof typeof reactions;
export type RoomReaction = { user: string; reaction: Reaction };
