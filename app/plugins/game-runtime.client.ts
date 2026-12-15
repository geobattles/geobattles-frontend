import { createGoogleRuntime } from "~/runtime/google";
import { createBattleRoyaleRuntime } from "~/runtime/battleRoyale";
import { createUIRuntime } from "~/runtime/ui";
import { createSocketRuntime } from "~/runtime/socket";
import { createSocketActions } from "~/runtime/socketActions";
import { createLobbySession } from "~/runtime/lobbySession";
import { createRoundClock } from "~/runtime/roundClock";
import { createFlight } from "~/runtime/orbit/flight";

export default defineNuxtPlugin((nuxtApp) => {
    const config = useRuntimeConfig();
    const mode = useSelectedGameMode();
    const battleState = useBattleRoyaleState();
    const countryState = useCountryBattleState();
    const { lobbySettings, roundDeadline } = useLobbyState();
    const clock = createRoundClock(roundDeadline);
    const google = createGoogleRuntime();
    const flight = createFlight();
    const battleRoyale = createBattleRoyaleRuntime(google);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const flightLobby = () => (lobbySettings.value && !lobbySettings.value.spectating ? lobbySettings.value.ID : null);
    const syncFlight = () => {
        if (!flightLobby() || motion.matches) flight.dispose();
        // Linking the shaders and uploading the globe can stall a moving
        // entry scene. Active matches and reconnects bypass the waiting room.
        else if (lobbySettings.value?.phase !== "WAITING" || flight.visibleRoom.value === flightLobby()) void flight.prepare();
    };
    // Phase changes give a lost WebGL context another chance between rounds.
    const stopFlightWatch = watch([flightLobby, () => lobbySettings.value?.phase, flight.visibleRoom], syncFlight);
    motion.addEventListener("change", syncFlight);
    const currentState = computed(() => (mode.value === "BattleRoyale" ? battleState.currentState.value : countryState.currentState.value));
    const ui = createUIRuntime(google, currentState, useUIState());
    const commandPolicy = createSocketActions();
    const apply = createSocketHandlers({
        powerupReceipt: commandPolicy.powerups.receipt,
        clock,
        reconcileLobbyRoute: () => session.reconcileLobbyRoute(),
        showPlayerPresence: ui.showPlayerPresence,
        showLiveGuess: ui.showLiveGuess,
        showReaction: ui.showReaction,
        render: (operation) => {
            // Start the view grant synchronously after state application, but
            // never wait for SDK work in dispatch or let its failure reconnect.
            const report = (epoch: number) => {
                if (epoch === battleRoyale.generation && lobbySettings.value) battleRoyale.renderError.value = true;
            };
            try {
                const pending = operation();
                const epoch = battleRoyale.generation;
                battleRoyale.trackRender(pending.catch(() => report(epoch)));
            } catch {
                report(battleRoyale.generation);
            }
        },
    });
    const socket = createSocketRuntime(config.public.BACKEND_HOST, useAuthStore(), {
        apply,
        afterFrame: commandPolicy.afterFrame,
        closeAttempt: commandPolicy.closeAttempt,
        requestError: commandPolicy.powerups.reject,
        invalidateViews: battleRoyale.clearMap,
        showClosedLobby: (id) => session.showClosedLobby(id),
        releaseSession: () => session.releaseSession(),
    });
    const session = createLobbySession(useRouter(), socket, {
        clock,
        clearViews: () => {
            commandPolicy.powerups.dispose();
            battleRoyale.clearMap();
            ui.detach();
            google.dispose();
        },
        releaseViews: () => {
            google.dispose();
            ui.detach();
        },
        disposePage: ui.dispose,
    });
    const dispose = () => {
        stopFlightWatch();
        motion.removeEventListener("change", syncFlight);
        flight.dispose();
        session.dispose();
        socket.dispose();
        commandPolicy.dispose();
        ui.dispose();
    };
    nuxtApp.vueApp.onUnmount(dispose);
    if (import.meta.hot) import.meta.hot.dispose(dispose);
    const { dispose: _dispose, releaseSession: _release, showClosedLobby: _showClosedLobby, ...membership } = session;
    return {
        provide: { gameRuntime: { google, battleRoyale, flight, ui, socket: readonly(socket.status), socketActions: commandPolicy.bind(socket.writeCommand), ...membership } },
    };
});
