import { SocketStatus, SocketType, type GameSocketEvent, type SocketCommand } from "~/types/socketTypes";
import { decodeGameSocketEvent, decodeRequestError, decodeSocketFrame, socketEventContext, type SocketEnvelope } from "~/runtime/socketProtocol";
import type { useAuthStore } from "~/composables/auth";
import type { RequestError } from "~/composables/requestState";

export type LobbyExit = "transport" | "leave" | "disconnect";

const TAB_ID_KEY = "geobattles:tab";
const TAB_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

const resolveTabId = (): string => {
    try {
        const stored = sessionStorage.getItem(TAB_ID_KEY);
        if (stored && TAB_ID_PATTERN.test(stored)) return stored;
    } catch {
        // Storage access can be blocked in private or restricted contexts.
    }
    const randomChunk = () => Math.random().toString(36).slice(2).padEnd(8, "0").slice(0, 8);
    const generated =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `tab_${Date.now().toString(36)}_${randomChunk()}${randomChunk()}`;
    try {
        sessionStorage.setItem(TAB_ID_KEY, generated);
    } catch {
        // Fall back to an in-memory per-tab ID for this page lifetime.
    }
    return generated;
};

const admissionFailures: Record<string, string> = {
    LOBBY_NOT_FOUND: "This lobby is no longer available.",
    LOBBY_FULL: "All seats are taken. Try again when a seat opens.",
    SPECTATORS_FULL: "The spectator area is full. Try again when someone leaves.",
    GAME_IN_PROGRESS: "This match is underway and you don’t have a reserved seat. You can join after it ends.",
    ALREADY_CONNECTED: "This player is already connected in another window or device. Close it, or wait a minute for it to time out, then try again.",
};

export const createSocketRuntime = (
    endpoint: string,
    auth: ReturnType<typeof useAuthStore>,
    ports: {
        apply: (event: GameSocketEvent) => void;
        afterFrame: () => void;
        closeAttempt: () => void;
        invalidateViews: (preserveDraft?: boolean) => void;
        showClosedLobby: (id: string) => boolean;
        releaseSession: () => void;
        requestError?: (error: RequestError) => boolean;
    }
) => {
    const { connectionState, isOnline, isWeak, isRestored, recoveryDeadline, recoverySecondsRemaining, retryAttempt, nextRetryAt, connectionError, conflict } = useSocketState();
    const request = useRequestState();
    const player = usePlayerInfo();
    const tabId = resolveTabId();
    const admissionBudget = 30_000;
    const recoveryBudget = 90_000;
    const duplicateWait = 12_000;
    const conflictDelay = 2_000;
    const conflictPollInterval = 3_000;
    const heartbeatTimeout = 10_000;
    const availabilityTimeout = 3_000;
    type Failure = RequestError & { terminal?: boolean };
    type Attempt = {
        generation: number;
        socket: WebSocket | null;
        admitted: boolean;
        takeover: boolean;
        identity: string | null;
        lastActivity: number;
        lastHeartbeatCheck: number;
        resumeUntil: number;
        wasHidden: boolean;
        lastSeq: number;
        lastPing: number;
        probe: { id: number; sentAt: number } | null;
        nextProbe: number;
        measuresLatency: boolean;
        slowSamples: number;
        healthySamples: number;
        availabilityCheck?: AbortController;
    };
    let lobbyId: string | null = null;
    let identity: string | null = null;
    let generation = 0;
    let sessionGeneration = 0;
    let disposed = false;
    let hasAdmitted = false;
    let duplicateSince: number | null = null;
    let pendingTakeover: { lobbyId: string } | null = null;
    let attempt: Attempt | null = null;
    let readiness: Promise<void> | null = null;
    let resolveReadiness: (() => void) | undefined;
    let rejectReadiness: ((error: Error) => void) | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let admissionTimer: ReturnType<typeof setTimeout> | undefined;
    let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
    let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
    let statusTimer: ReturnType<typeof setInterval> | undefined;
    let restoredTimer: ReturnType<typeof setTimeout> | undefined;
    let conflictPollTimer: ReturnType<typeof setTimeout> | undefined;
    let conflictPollTimeout: ReturnType<typeof setTimeout> | undefined;
    let conflictPollController: AbortController | null = null;
    const failure = (code: string, message: string, terminal = false): Failure => ({ command: "", code, message, terminal });
    const unavailable = () => failure("CONNECTION_FAILED", "The lobby connection is unavailable. Wait for reconnection before retrying.");
    const cancelled = () => new Error("Lobby connection was cancelled or expired.");
    const current = (owner: Attempt) => !disposed && attempt === owner && owner.generation === generation && (!owner.identity || owner.identity === player.value.ID);
    const waitForReadiness = () => {
        if (!readiness) {
            readiness = new Promise<void>((resolve, reject) => {
                resolveReadiness = resolve;
                rejectReadiness = reject;
            });
            // Recovery need not have an awaiting route/create/join caller.
            void readiness.catch(() => {});
        }
        return readiness;
    };
    const settleReadiness = (error?: Error) => {
        if (error) rejectReadiness?.(error);
        else resolveReadiness?.();
        readiness = null;
        resolveReadiness = rejectReadiness = undefined;
    };
    const clearRetry = () => {
        clearTimeout(retryTimer);
        retryTimer = undefined;
        nextRetryAt.value = null;
    };
    const clearConflictPoll = () => {
        clearTimeout(conflictPollTimer);
        conflictPollTimer = undefined;
        clearTimeout(conflictPollTimeout);
        conflictPollTimeout = undefined;
        conflictPollController?.abort();
        conflictPollController = null;
    };
    const clearConflict = () => {
        clearConflictPoll();
        conflict.value = null;
    };
    const clearAttempt = (exit: LobbyExit = "transport") => {
        const previous = attempt;
        attempt = null;
        generation++;
        clearTimeout(admissionTimer);
        clearInterval(heartbeatTimer);
        admissionTimer = heartbeatTimer = undefined;
        clearTimeout(restoredTimer);
        clearConflictPoll();
        isRestored.value = isWeak.value = false;
        ports.closeAttempt();
        previous?.availabilityCheck?.abort();
        const socket = previous?.socket;
        if (!socket) return;
        // Only committed navigation or logout sends a departure command.
        if (exit !== "transport" && socket.readyState === WebSocket.OPEN) {
            try {
                socket.send(JSON.stringify({ command: exit }));
            } catch {
                // Local release is still required; sending is not a server ACK.
            }
        }
        socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
        try {
            socket.close();
        } catch {
            // CONNECTING/closing transports must not prevent local disposal.
        }
    };
    const clearBudget = () => {
        clearTimeout(deadlineTimer);
        clearInterval(statusTimer);
        deadlineTimer = statusTimer = undefined;
        recoveryDeadline.value = null;
        recoverySecondsRemaining.value = 0;
    };
    const disconnect = (exit: LobbyExit = "transport") => {
        sessionGeneration++;
        pendingTakeover = null;
        clearConflict();
        clearRetry();
        clearBudget();
        clearAttempt(exit);
        settleReadiness(cancelled());
        ports.invalidateViews();
        lobbyId = identity = null;
        hasAdmitted = false;
        duplicateSince = null;
        retryAttempt.value = 0;
        connectionState.value = "disconnected";
        connectionError.value = null;
        request.resetPending();
        window.removeEventListener("pageshow", onResume);
        document.removeEventListener("visibilitychange", onVisibility);
    };
    const terminate = (error: Failure) => {
        // Retain the exact, curated cause after teardown rather than replacing
        // an admission/auth/protocol failure with an invented HTTP upgrade reason.
        settleReadiness(new Error(error.message));
        if (error.code === "LOBBY_NOT_FOUND" && lobbyId && ports.showClosedLobby(lobbyId)) return;
        disconnect();
        connectionError.value = { command: error.command, code: error.code, message: error.message };
        request.fail(connectionError.value);
        ports.releaseSession();
    };
    const failAuthentication = () => terminate(failure("AUTHENTICATION_REQUIRED", "Sign in to reconnect to this lobby.", true));
    const canAttempt = () => isOnline.value && (!hasAdmitted || !document.hidden);
    const canPollConflict = () => canAttempt() && !document.hidden;
    const expire = () => {
        if (hasAdmitted && !canAttempt()) {
            clearRetry();
            clearAttempt();
            clearBudget();
            return;
        }
        terminate(failure("RECOVERY_EXPIRED", "Automatic retries stopped. Try again to return to the lobby.", true));
    };
    const withinBudget = () => {
        if (recoveryDeadline.value !== null && Date.now() >= recoveryDeadline.value) {
            expire();
            return false;
        }
        return !!lobbyId && !disposed;
    };
    const beginBudget = () => {
        if (recoveryDeadline.value !== null) return;
        const session = sessionGeneration;
        const duration = hasAdmitted ? recoveryBudget : admissionBudget;
        recoveryDeadline.value = Date.now() + duration;
        const tick = () => {
            if (session !== sessionGeneration || recoveryDeadline.value === null) return;
            recoverySecondsRemaining.value = Math.max(0, Math.ceil((recoveryDeadline.value - Date.now()) / 1000));
            if (Date.now() >= recoveryDeadline.value) expire();
        };
        tick();
        statusTimer = setInterval(tick, 1000);
        deadlineTimer = setTimeout(tick, duration);
    };
    const scheduleRetry = (immediate = false) => {
        if (!lobbyId || disposed || attempt || retryTimer !== undefined || !canAttempt()) return;
        beginBudget();
        if (!withinBudget()) return;
        // Equal jitter avoids synchronized clients and zero-delay retry loops.
        const remaining = recoveryDeadline.value! - Date.now();
        const base = Math.min(500 * 2 ** Math.max(0, retryAttempt.value - 1), 5000);
        const delay = Math.min(remaining, immediate ? 0 : Math.floor(base * (0.5 + Math.random() * 0.5)));
        nextRetryAt.value = Date.now() + delay;
        const session = sessionGeneration;
        retryTimer = setTimeout(() => {
            retryTimer = undefined;
            nextRetryAt.value = null;
            if (session === sessionGeneration && withinBudget()) open();
        }, delay);
    };
    const recover = () => {
        if (!lobbyId || disposed) return;
        pendingTakeover = null;
        clearConflict();
        clearRetry();
        clearAttempt();
        request.resetPending();
        connectionState.value = hasAdmitted ? "reconnecting" : "connecting";
        waitForReadiness();
        if (hasAdmitted && !canAttempt()) {
            duplicateSince = null;
            clearBudget();
        } else scheduleRetry();
    };
    const resumeFromConflict = () => {
        if (!lobbyId || disposed) return;
        clearConflict();
        clearRetry();
        clearBudget();
        duplicateSince = null;
        retryAttempt.value = 0;
        clearConnectionFeedback();
        connectionState.value = hasAdmitted ? "reconnecting" : "connecting";
        beginBudget();
        waitForReadiness();
        if (canAttempt()) open();
    };
    const scheduleConflictPoll = (immediate = false) => {
        if (!lobbyId || disposed || !conflict.value || conflictPollController || !canPollConflict()) return;
        if (immediate) {
            clearTimeout(conflictPollTimer);
            conflictPollTimer = undefined;
        } else if (conflictPollTimer !== undefined) return;
        const session = sessionGeneration;
        const gen = generation;
        const id = lobbyId;
        conflictPollTimer = setTimeout(
            () => {
                conflictPollTimer = undefined;
                if (disposed || session !== sessionGeneration || gen !== generation || !conflict.value || lobbyId !== id || !canPollConflict()) return;
                void pollConflict(id, session, gen);
            },
            immediate ? 0 : conflictPollInterval
        );
    };
    const pollConflict = async (id: string, session: number, gen: number) => {
        const pollCurrent = () => !disposed && session === sessionGeneration && gen === generation && conflict.value !== null && lobbyId === id;
        const check = new AbortController();
        conflictPollController = check;
        conflictPollTimeout = setTimeout(() => check.abort(), availabilityTimeout);
        let settled = false;
        try {
            const token = await auth.getValidAccessToken();
            if (!pollCurrent() || check.signal.aborted) return;
            if (!token || !player.value.ID) {
                settled = true;
                terminate(failure("AUTHENTICATION_REQUIRED", "Sign in to reconnect to this lobby.", true));
                return;
            }
            if (identity && identity !== player.value.ID) {
                settled = true;
                terminate(failure("IDENTITY_CHANGED", "The player identity changed. Deliberately re-enter the lobby with your current identity.", true));
                return;
            }
            const base = endpoint.replace(/\/$/, "");
            const response = await fetch(`${base}/lobby/admission?id=${encodeURIComponent(id)}&spectate=1&cid=${encodeURIComponent(tabId)}`, {
                cache: "no-store",
                signal: check.signal,
                headers: { Authorization: token },
            });
            if (!pollCurrent() || check.signal.aborted) return;
            if (response.status === 401) {
                settled = true;
                terminate(failure("AUTHENTICATION_REQUIRED", "Sign in to reconnect to this lobby.", true));
                return;
            }
            if (response.ok) {
                const result = (await response.json()) as { code?: unknown } | null;
                if (!pollCurrent() || check.signal.aborted) return;
                const code = result?.code;
                if (code === "ALREADY_CONNECTED") return;
                if (typeof code === "string" && Object.hasOwn(admissionFailures, code)) {
                    settled = true;
                    terminate(failure(code, admissionFailures[code]!, true));
                    return;
                }
                settled = true;
                resumeFromConflict();
            }
        } catch {
            // Transient poll failure keeps the conflict prompt open and polls again.
        } finally {
            clearTimeout(conflictPollTimeout);
            conflictPollTimeout = undefined;
            if (conflictPollController === check) conflictPollController = null;
            if (!settled && pollCurrent() && canPollConflict()) scheduleConflictPoll();
        }
    };
    const enterConflict = () => {
        if (!lobbyId || disposed) return;
        pendingTakeover = null;
        clearRetry();
        clearBudget();
        clearAttempt();
        clearConnectionFeedback();
        connectionState.value = hasAdmitted ? "reconnecting" : "connecting";
        conflict.value = { kind: "other-window", canTakeOver: true };
        waitForReadiness();
        scheduleConflictPoll();
    };
    const onOffline = () => {
        isOnline.value = false;
        if (conflict.value) {
            clearConflictPoll();
            return;
        }
        if (lobbyId) recover();
    };
    const onOnline = () => {
        isOnline.value = true;
        if (conflict.value) {
            if (canPollConflict()) scheduleConflictPoll(true);
            return;
        }
        if (!lobbyId || attempt) return;
        clearRetry();
        scheduleRetry(true);
    };
    const sampleHealth = (owner: Attempt, slow: boolean) => {
        if (!owner.admitted || document.hidden || owner.wasHidden || owner.resumeUntil) return;
        owner.slowSamples = slow ? owner.slowSamples + 1 : 0;
        owner.healthySamples = slow ? 0 : owner.healthySamples + 1;
        if (owner.slowSamples >= 2) isWeak.value = true;
        if (owner.healthySamples >= 2) isWeak.value = false;
    };
    const probeAfterResume = (owner: Attempt) => {
        // Browsers answer native control pings without running this page's JS.
        // Give queued/next legacy pings one cadence to arrive after suspension;
        // do not hand away a healthy host just because a hidden timer was late.
        if (owner.resumeUntil) {
            if (Date.now() >= owner.resumeUntil) recover();
            return;
        }
        owner.lastHeartbeatCheck = Date.now();
        owner.lastPing = 0;
        owner.probe = null;
        owner.slowSamples = owner.healthySamples = 0;
        owner.resumeUntil = Date.now() + 4000;
        owner.wasHidden = false;
        try {
            owner.socket?.send(JSON.stringify({ command: "pong" }));
        } catch {
            recover();
        }
    };
    const onResume = () => {
        isOnline.value = navigator.onLine;
        if (!lobbyId) return;
        if (conflict.value) {
            if (!canPollConflict()) clearConflictPoll();
            else scheduleConflictPoll(true);
            return;
        }
        if (!isOnline.value) {
            recover();
            return;
        }
        if (attempt?.admitted) {
            if (attempt.socket?.readyState !== WebSocket.OPEN) recover();
            else if (attempt.wasHidden || Date.now() - attempt.lastActivity > heartbeatTimeout) probeAfterResume(attempt);
        } else if (!attempt) {
            clearRetry();
            scheduleRetry(true);
        }
    };
    const onVisibility = () => {
        if (!document.hidden) {
            onResume();
            return;
        }
        if (conflict.value) {
            clearConflictPoll();
            return;
        }
        if (attempt?.admitted) attempt.wasHidden = true;
        else if (lobbyId && hasAdmitted) recover();
    };
    const clearConnectionFeedback = () => {
        connectionError.value = null;
        if (
            request.requestError &&
            [
                "CONNECTION_FAILED",
                "RECOVERY_EXPIRED",
                "CLIENT_STATE_INVALID",
                "ADMISSION_TIMEOUT",
                "AUTHENTICATION_REQUIRED",
                "IDENTITY_CHANGED",
                "PLAYER_NOT_IN_LOBBY",
                "SESSION_REPLACED",
                ...Object.keys(admissionFailures),
            ].includes(request.requestError.code)
        )
            request.clearError();
    };
    const dispatch = async (data: SocketEnvelope, admitted: boolean) => {
        if (data.status === SocketStatus.ERROR) {
            const error = decodeRequestError(data);
            if (!admitted || error.code === "PLAYER_NOT_IN_LOBBY") {
                throw { ...error, terminal: error.code !== "LOBBY_BUSY" } satisfies Failure;
            }
            if (!ports.requestError?.(error)) request.fail(error);
        } else {
            const event = decodeGameSocketEvent(data);
            if (event) await ports.apply(event);
        }
        ports.afterFrame();
    };
    const open = () => {
        const useTakeover = pendingTakeover !== null && pendingTakeover.lobbyId === lobbyId;
        pendingTakeover = null;
        if (!withinBudget() || !canAttempt() || attempt) return;
        const id = lobbyId!;
        const owner: Attempt = {
            generation: ++generation,
            socket: null,
            admitted: false,
            takeover: useTakeover,
            identity: null,
            lastActivity: Date.now(),
            lastHeartbeatCheck: Date.now(),
            resumeUntil: 0,
            wasHidden: document.visibilityState === "hidden",
            lastSeq: -1,
            lastPing: 0,
            probe: null,
            nextProbe: 0,
            measuresLatency: false,
            slowSamples: 0,
            healthySamples: 0,
        };
        attempt = owner;
        retryAttempt.value++;
        const assertCurrent = () => {
            if (!current(owner) || !withinBudget()) throw cancelled();
        };
        const failed = (error: Failure) => {
            if (!current(owner)) return;
            if (error.terminal) terminate(error);
            else {
                connectionError.value = { command: error.command, code: error.code, message: error.message };
                recover();
            }
        };
        void (async () => {
            assertCurrent();
            await auth.initializeAuth();
            assertCurrent();
            // Refresh remains shared/revision-scoped in the auth owner. Cancelling
            // this attempt must not cancel/log out a newer user's auth operation.
            const token = await auth.getValidAccessToken();
            assertCurrent();
            if (!token || !player.value.ID) {
                failed(failure("AUTHENTICATION_REQUIRED", "Please sign in again before joining the lobby.", true));
                return;
            }
            if (identity && identity !== player.value.ID) {
                failed(failure("IDENTITY_CHANGED", "The player identity changed. Deliberately re-enter the lobby with your current identity.", true));
                return;
            }
            identity = owner.identity = player.value.ID;
            const url = `${endpoint.replace(/\/$/, "").replace(/^http(s)?:\/\//, "ws$1://")}/lobbySocket?id=${encodeURIComponent(id)}&spectate=1&cid=${encodeURIComponent(tabId)}${owner.takeover ? "&takeover=1" : ""}`;
            const socket = new WebSocket(url, ["json", token]);
            owner.socket = socket;
            const receiving = () => current(owner) && !owner.availabilityCheck && withinBudget();
            let messages = Promise.resolve();
            let companion: { phase: unknown; round: unknown; gameId: unknown } | null = null;
            admissionTimer = setTimeout(
                () => {
                    if (current(owner) && !owner.admitted)
                        failed(failure("ADMISSION_TIMEOUT", "The server did not acknowledge lobby admission. Retrying within the connection window."));
                },
                Math.min(10_000, recoveryDeadline.value! - Date.now())
            );
            const markReady = () => {
                if (hasAdmitted) {
                    isRestored.value = true;
                    restoredTimer = setTimeout(() => (isRestored.value = false), 2200);
                }
                owner.admitted = hasAdmitted = true;
                clearTimeout(admissionTimer);
                admissionTimer = undefined;
                clearConflict();
                clearRetry();
                clearBudget();
                retryAttempt.value = 0;
                duplicateSince = null;
                connectionState.value = "connected";
                clearConnectionFeedback();
                settleReadiness();
            };
            socket.onopen = () => {
                if (!receiving()) return;
                owner.lastActivity = Date.now();
                owner.lastHeartbeatCheck = Date.now();
                heartbeatTimer = setInterval(() => {
                    if (!receiving()) return;
                    const now = Date.now();
                    const suspended = now - owner.lastHeartbeatCheck > heartbeatTimeout;
                    owner.lastHeartbeatCheck = now;
                    if (document.visibilityState === "hidden") {
                        owner.wasHidden = true;
                        return;
                    }
                    if (owner.admitted && (owner.wasHidden || suspended)) {
                        probeAfterResume(owner);
                        return;
                    }
                    const silence = now - owner.lastActivity;
                    if (silence > heartbeatTimeout && now >= owner.resumeUntil) failed(unavailable());
                    else if (silence > 5500) sampleHealth(owner, true);
                }, 2000);
            };
            socket.onmessage = (event) => {
                if (!receiving()) return;
                let data: SocketEnvelope;
                try {
                    const frame = decodeSocketFrame(event.data);
                    owner.lastActivity = Date.now();
                    owner.resumeUntil = 0;
                    if (frame.kind === "ping") {
                        if (socket.readyState !== WebSocket.OPEN) return;
                        const now = performance.now();
                        if (owner.admitted && !document.hidden && !owner.wasHidden) {
                            if (!owner.measuresLatency && owner.lastPing) sampleHealth(owner, now - owner.lastPing > 4500);
                            if (owner.probe && owner.measuresLatency) sampleHealth(owner, true);
                            owner.lastPing = now;
                            owner.probe = { id: ++owner.nextProbe, sentAt: now };
                            socket.send(JSON.stringify({ command: "pong", probe: owner.probe.id }));
                        } else socket.send(JSON.stringify({ command: "pong" }));
                        return;
                    }
                    if (frame.kind === "heartbeat") {
                        if (owner.probe?.id === frame.probe) {
                            owner.measuresLatency = true;
                            sampleHealth(owner, performance.now() - owner.probe.sentAt > 750);
                            owner.probe = null;
                        }
                        return;
                    }
                    data = frame.envelope;
                } catch {
                    failed(failure("CLIENT_STATE_INVALID", "The lobby update was invalid. Restoring an authoritative snapshot."));
                    return;
                }
                messages = messages
                    .then(async () => {
                        if (!receiving()) return;
                        // Optional for compatibility; gaps are legal (unicast and
                        // omitted event types), never evidence of a lost replay log.
                        if (data.seq !== undefined && data.seq <= owner.lastSeq) return;
                        const context = socketEventContext(data.payload);
                        const snapshot = context.lobby;
                        const ownJoin = data.status !== SocketStatus.ERROR && data.type === SocketType.JOINED_LOBBY && context.user === owner.identity && snapshot?.ID === id;
                        if (!owner.admitted && !ownJoin && data.status !== SocketStatus.ERROR) return;
                        if (snapshot && snapshot.ID !== id) throw new Error("Unexpected lobby.");
                        const repeatedAdmission =
                            companion &&
                            data.type === SocketType.REJOIN_ROUND &&
                            snapshot?.ID === id &&
                            context.phase === companion.phase &&
                            context.round === companion.round &&
                            (context.gameId ?? snapshot.gameId) === companion.gameId;
                        companion = null;
                        if (!repeatedAdmission) await dispatch(data, owner.admitted);
                        if (!receiving()) return;
                        if (data.seq !== undefined) owner.lastSeq = data.seq;
                        if (ownJoin && snapshot) {
                            // The JOINED_LOBBY handler validated the connected own membership.
                            companion = { phase: snapshot.phase, round: snapshot.currentRound, gameId: snapshot.gameId };
                            markReady();
                        }
                    })
                    .catch((error: unknown) => {
                        if (!receiving()) return;
                        const known =
                            error &&
                            typeof error === "object" &&
                            "code" in error &&
                            typeof error.code === "string" &&
                            "command" in error &&
                            typeof error.command === "string" &&
                            "message" in error &&
                            typeof error.message === "string" &&
                            "terminal" in error &&
                            typeof error.terminal === "boolean";
                        failed(known ? (error as Failure) : failure("CLIENT_STATE_INVALID", "The game update could not be applied. Restoring an authoritative snapshot."));
                    });
            };
            const transportFailed = async () => {
                if (!current(owner) || owner.availabilityCheck) return;
                if (owner.admitted || !canAttempt()) {
                    failed(unavailable());
                    return;
                }
                if (!withinBudget()) return;
                // Browser upgrade errors are opaque. Diagnose only our identity
                // and lobby, and let the next upgrade recheck capacity and lease.
                const check = new AbortController();
                owner.availabilityCheck = check;
                const timeout = setTimeout(() => check.abort(), availabilityTimeout);
                try {
                    const base = endpoint.replace(/\/$/, "");
                    const options = { cache: "no-store", signal: check.signal } as const;
                    const response = await fetch(`${base}/lobby/admission?id=${encodeURIComponent(id)}&spectate=1&cid=${encodeURIComponent(tabId)}`, {
                        ...options,
                        headers: { Authorization: token },
                    });
                    const valid = () => current(owner) && !check.signal.aborted && withinBudget();
                    if (response.status === 401 && valid()) {
                        failed(failure("AUTHENTICATION_REQUIRED", "Sign in to reconnect to this lobby.", true));
                        return;
                    }
                    if (response.ok) {
                        const result = (await response.json()) as { code?: unknown; takeover?: unknown } | null;
                        if (!valid()) return;
                        const code = result?.code;
                        if (code === "ALREADY_CONNECTED") {
                            if (owner.takeover) {
                                failed(failure("ALREADY_CONNECTED", admissionFailures.ALREADY_CONNECTED!, true));
                                return;
                            }
                            const now = Date.now();
                            duplicateSince ??= now;
                            if (result?.takeover === true) {
                                if (now - duplicateSince >= conflictDelay) {
                                    enterConflict();
                                    return;
                                }
                                failed(failure("ALREADY_CONNECTED", admissionFailures.ALREADY_CONNECTED!, false));
                                return;
                            }
                            const terminal = now - duplicateSince >= duplicateWait;
                            failed(failure("ALREADY_CONNECTED", admissionFailures.ALREADY_CONNECTED!, terminal));
                            return;
                        }
                        duplicateSince = null;
                        if (typeof code === "string" && Object.hasOwn(admissionFailures, code)) {
                            failed(failure(code, admissionFailures[code]!, true));
                            return;
                        }
                    } else if (response.status === 404 || response.status === 405) {
                        // Older backends still support the exact-room absence check.
                        const legacy = await fetch(`${base}/lobby`, options);
                        const lobbies: unknown = legacy.ok ? await legacy.json() : null;
                        if (valid() && lobbies && typeof lobbies === "object" && !Array.isArray(lobbies) && !Object.hasOwn(lobbies, id)) {
                            failed(failure("LOBBY_NOT_FOUND", admissionFailures.LOBBY_NOT_FOUND!, true));
                            return;
                        }
                    }
                } catch {
                    // An unavailable diagnostic is still a retryable transport failure.
                } finally {
                    clearTimeout(timeout);
                }
                if (current(owner)) failed(unavailable());
            };
            socket.onerror = () => void transportFailed();
            socket.onclose = (event) => {
                if (!current(owner)) return;
                if (owner.admitted && event.code === 4001) {
                    terminate(failure("SESSION_REPLACED", "This lobby is now open in another window. Use this window to continue here instead.", true));
                    return;
                }
                void transportFailed();
            };
        })().catch(() => {
            if (current(owner)) failed(unavailable());
        });
    };
    const takeOver = (): Promise<void> => {
        if (disposed) return Promise.reject(new Error("The game runtime has been disposed."));
        if (!lobbyId) return Promise.reject(new Error("A lobby ID is required."));
        if (!canAttempt()) return Promise.reject(new Error("The lobby connection is unavailable right now."));
        clearConflict();
        clearRetry();
        clearAttempt();
        clearBudget();
        duplicateSince = null;
        retryAttempt.value = 0;
        clearConnectionFeedback();
        connectionState.value = hasAdmitted ? "reconnecting" : "connecting";
        beginBudget();
        const ready = waitForReadiness();
        pendingTakeover = { lobbyId };
        open();
        return ready;
    };
    const connect = (id: string, options?: { takeover?: boolean }): Promise<void> => {
        if (disposed) return Promise.reject(new Error("The game runtime has been disposed."));
        if (!id) return Promise.reject(new Error("A lobby ID is required."));
        if (id === lobbyId) {
            if (options?.takeover) return takeOver();
            if (conflict.value) return waitForReadiness();
            if (!withinBudget()) return Promise.reject(cancelled());
            if (readiness) return readiness;
            if (connectionState.value === "connected" && attempt?.admitted && attempt.socket?.readyState === WebSocket.OPEN) return Promise.resolve();
            const ready = waitForReadiness();
            recover();
            return ready;
        }
        // Only a committed route may release/switch membership, never connect().
        if (lobbyId) return Promise.reject(new Error("Leave the current lobby through navigation before joining another."));
        disconnect();
        lobbyId = id;
        isOnline.value = navigator.onLine;
        window.addEventListener("pageshow", onResume);
        document.addEventListener("visibilitychange", onVisibility);
        connectionState.value = "connecting";
        clearConnectionFeedback();
        beginBudget();
        const ready = waitForReadiness();
        // Offline initial entry waits inside the absolute budget, not an
        // immediate terminal failure or an unbounded online-event subscription.
        if (isOnline.value) {
            if (options?.takeover) pendingTakeover = { lobbyId: id };
            open();
        }
        return ready;
    };
    const writeCommand = (message: SocketCommand, beforeWrite: () => void, onUnavailable: (error: RequestError) => void): (() => boolean) | undefined => {
        const reject = () => onUnavailable({ ...unavailable(), command: message.command });
        const owner = attempt;
        if (!owner || !current(owner) || !withinBudget() || !owner.admitted || connectionState.value !== "connected" || owner.socket?.readyState !== WebSocket.OPEN) {
            reject();
            return;
        }
        if (Date.now() - owner.lastActivity > heartbeatTimeout && Date.now() >= owner.resumeUntil) {
            recover();
            reject();
            return;
        }
        beforeWrite();
        try {
            owner.socket.send(JSON.stringify(message));
            return () => current(owner);
        } catch {
            reject();
            recover();
        }
    };
    // Network presentation outlives terminal lobby attempts so an offline
    // expiry cannot strand the retained recovery screen with disabled actions.
    isOnline.value = navigator.onLine;
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return {
        status: reactive({
            connectionState,
            isOnline,
            isWeak,
            recoveryDeadline,
            recoverySecondsRemaining,
            retryAttempt,
            nextRetryAt,
            connectionError,
            conflict,
            isConnected: computed(() => connectionState.value === "connected"),
            isRecovering: computed(() => connectionState.value === "connecting" || connectionState.value === "reconnecting"),
        }),
        getLobbyId: () => lobbyId,
        captureSession: () => {
            const epoch = sessionGeneration;
            return () => !disposed && epoch === sessionGeneration;
        },
        connect,
        disconnect,
        takeOver,
        failAuthentication,
        writeCommand,
        dispose: () => {
            if (disposed) return;
            disposed = true;
            disconnect();
            window.removeEventListener("online", onOnline);
            window.removeEventListener("offline", onOffline);
        },
    };
};
