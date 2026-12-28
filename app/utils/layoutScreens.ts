const phonePortrait = "(orientation: portrait) and (max-width: 600px)";
const phoneLandscape = "(orientation: landscape) and (max-height: 540px)";

// One definition per layout mode. Stylesheets write `@media screen(phone)`, which
// Tailwind expands from this map, and scripts use `useScreen("phone")`.
export const layoutScreens = {
    landscape: "(orientation: landscape)",
    "phone-portrait": phonePortrait,
    "phone-landscape": phoneLandscape,
    phone: `${phonePortrait}, ${phoneLandscape}`,
    // The live round swaps the desktop panels for docks and floating controls.
    "touch-hud": "(max-width: 850px), (max-width: 1100px) and (pointer: coarse), (max-height: 520px)",
    "tight-hud": "(max-width: 369.98px), (max-height: 379.98px)",
    // The journey map no longer fits beside the final standings.
    "stacked-finish": "(orientation: portrait), (max-width: 850px), (max-height: 540px)",
    // Lobby settings: a full-screen sheet, then a single narrow column inside it.
    "settings-sheet": `(max-width: 760px), ${phoneLandscape}, (orientation: landscape) and (pointer: coarse) and (max-width: 1100px)`,
    "settings-column": "(max-width: 559px), (max-width: 760px) and (orientation: portrait)",
    "simple-countdown": "(pointer: coarse), (max-width: 850px), (max-height: 520px)",
} as const;

export type LayoutScreen = keyof typeof layoutScreens;
