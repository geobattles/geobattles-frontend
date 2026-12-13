import type { GameType } from "~/types/appTypes";

/**
 * Determine game mode from lobby settings
 */
export const getGameModeFromSettings = (mode: number): GameType => {
    switch (mode) {
        case 1:
            return "BattleRoyale";
        case 2:
            return "CountryBattle";
        default:
            throw new Error("Unknown game mode");
    }
};
