import type { LobbyInfo } from "~/types/appTypes";
import type { PowerupPending, PowerupType } from "~/types/powerups";
import type { RankedResult } from "~/utils/resultUtils";
import { duelStake, roundPowerupEffects } from "~/utils/roundPowerups";

export type PowerupChoiceProps = {
    snapshot: LobbyInfo;
    playerId: string;
    standings: RankedResult[];
    remainingMs: number;
    pending: PowerupPending | null;
    feedback: string;
    online: boolean;
    startPending: boolean;
    compact?: boolean;
};
export function usePowerupChoices(props: PowerupChoiceProps, submit: (type: PowerupType, target?: string) => void) {
    const enabled = computed(() => props.snapshot.conf.powerups ?? []);
    const state = computed(() => props.snapshot.powerupState);
    const ownDecision = computed(() => state.value?.decisionReady[props.playerId]);
    const nextRound = computed(() => props.snapshot.currentRound + 1);
    const windowOpen = computed(() => Boolean(props.snapshot.phase === "MID-ROUND" && state.value?.status === "OPEN" && !state.value.starting && props.remainingMs > 0));
    const choiceSeconds = computed(() => Math.ceil(props.remainingMs / 1000));
    const duelRule = computed(() => `${props.snapshot.conf.mode === 2 ? "Faster correct country" : "Closer guess"} wins ${duelStake} points.`);
    const items = computed(() => [
        { type: 0 as const, name: "Double your score", description: "Double your base points in the next round." },
        { type: 1 as const, name: "Challenge a rival", description: duelRule.value },
    ]);
    const standings = computed(() => new Map(props.standings.map((row) => [row.id, row])));
    const rivals = computed(() =>
        Object.entries(props.snapshot.playerList)
            .filter(([id]) => id !== props.playerId)
            .map(([id, player]) => ({ id, player, standing: standings.value.get(id) }))
            .sort(
                (a, b) =>
                    Number(b.player.connected) - Number(a.player.connected) ||
                    (a.standing?.rank ?? Infinity) - (b.standing?.rank ?? Infinity) ||
                    a.player.name.localeCompare(b.player.name)
            )
    );
    const rivalName = (id?: string) => (id ? props.snapshot.playerList[id]?.name : undefined) ?? "Another player";
    const hasRival = computed(() => rivals.value.some(({ player }) => player.connected));
    const nextEffects = computed(() => roundPowerupEffects(props.snapshot, nextRound.value, "QUEUED"));
    const challengers = computed(() => nextEffects.value.filter((effect) => effect.type === 1 && effect.target === props.playerId).map((effect) => rivalName(effect.source)));
    const confirmed = computed(() => nextEffects.value.filter((effect) => effect.source === props.playerId));
    const effectFor = (type: PowerupType) => confirmed.value.find((effect) => effect.type === type);
    const appliedSummary = computed(() => {
        const duel = effectFor(1);
        return [effectFor(0) ? "Double Score queued" : "", duel ? `Duel with ${rivalName(duel.target)}` : ""].filter(Boolean).join(" · ");
    });
    const pendingType = computed(() => (props.pending?.message.command === "use_powerup" ? props.pending.message.powerup.type : undefined));
    const canUse = (type: PowerupType) =>
        !!(
            windowOpen.value &&
            ownDecision.value === false &&
            props.online &&
            !props.pending &&
            !props.startPending &&
            enabled.value[type] &&
            props.snapshot.playerList[props.playerId]?.powerups?.[type] === true &&
            !effectFor(type) &&
            (type === 0 || hasRival.value)
        );
    const entryState = computed(() => {
        if (props.pending) return props.pending.uncertain ? "Retry" : "Sending…";
        if (!state.value || !props.online) return "Unavailable";
        if (!windowOpen.value || ownDecision.value === true) return "Locked";
        if (confirmed.value.length) return "Selected";
        return items.value.some(({ type }) => canUse(type)) ? "Choose" : "Unavailable";
    });
    const cardStatus = (type: PowerupType) => {
        const effect = effectFor(type);
        if (effect) return type === 0 ? "Confirmed" : `Confirmed · ${rivalName(effect.target)}`;
        if (pendingType.value === type) return props.pending?.uncertain ? "Unconfirmed" : "Sending…";
        if (!enabled.value[type]) return "Off in settings";
        if (!state.value) return "Unavailable on this server";
        if (props.snapshot.playerList[props.playerId]?.powerups?.[type] !== true) return "Unavailable";
        if (!props.online) return "Waiting for connection";
        if (!windowOpen.value || ownDecision.value === true || props.startPending) return "Choices locked";
        if (type === 1 && !hasRival.value) return "No connected rivals";
        if (props.pending) return "Awaiting confirmation";
        return ownDecision.value === false ? "" : "Unavailable";
    };
    const notice = computed(() => {
        if (props.pending?.uncertain) return "Choice unconfirmed. Retry to check the same request.";
        if (props.pending) return "Waiting for server confirmation…";
        // A queued card already confirms a successful spend. Keep the footer
        // available for feedback about the choice currently being made.
        return props.feedback === `Confirmed for round ${nextRound.value}.` ? "" : props.feedback;
    });

    const choosingRival = ref(false);
    const search = ref("");
    const target = ref("");
    const selectedRival = computed(() => (target.value ? props.snapshot.playerList[target.value] : undefined));
    const rivalNote = computed(() => {
        if (target.value && !selectedRival.value?.connected) return "This rival is no longer available.";
        return !canUse(1) ? cardStatus(1) : "";
    });
    const filteredRivals = computed(() => {
        const query = search.value.trim().toLocaleLowerCase();
        return query ? rivals.value.filter(({ player }) => player.name.toLocaleLowerCase().includes(query)) : rivals.value;
    });
    const showPowerups = () => {
        choosingRival.value = false;
    };
    const choose = (type: PowerupType) => {
        if (!canUse(type)) return;
        if (type === 0) submit(0);
        else {
            choosingRival.value = true;
        }
    };
    const confirmRival = () => {
        if (canConfirm.value) submit(1, target.value);
    };
    watch(
        () => effectFor(1)?.id,
        (effect) => {
            if (effect && choosingRival.value && effectFor(1)?.target === target.value) showPowerups();
        }
    );
    const cards = computed(() => items.value.map((item) => ({ ...item, available: canUse(item.type), confirmed: !!effectFor(item.type), status: cardStatus(item.type) })));
    const canDuel = computed(() => canUse(1));
    const canConfirm = computed(() => canDuel.value && !!target.value && target.value !== props.playerId && !!selectedRival.value?.connected);
    const selectedRivalName = computed(() => selectedRival.value?.name);
    const resetChoice = () => {
        choosingRival.value = false;
        search.value = "";
        target.value = "";
    };
    return {
        enabled,
        ownDecision,
        nextRound,
        windowOpen,
        choiceSeconds,
        challengers,
        appliedSummary,
        entryState,
        notice,
        rivals,
        choosingRival,
        search,
        target,
        rivalNote,
        filteredRivals,
        showPowerups,
        choose,
        confirmRival,
        cards,
        canDuel,
        canConfirm,
        selectedRivalName,
        resetChoice,
    };
}
export type PowerupCard = ReturnType<typeof usePowerupChoices>["cards"]["value"][number];
export type PowerupRival = ReturnType<typeof usePowerupChoices>["rivals"]["value"][number];
export function usePowerupViewport(dialog: Ref<HTMLDialogElement | null>, opened: Ref<boolean>, choosingRival: Ref<boolean>) {
    const viewportStyle = useViewportFit(() => opened.value);
    const { measurements } = useMobileViewport();
    const { visibleHeight, editingHeightLoss, finishEditing } = useViewportForm(dialog);
    const shortViewport = computed(() => (measurements.value?.layoutHeight ?? Infinity) < 325 || (editingHeightLoss.value >= 64 && visibleHeight.value < 325));
    const compactSearch = computed(() => choosingRival.value && editingHeightLoss.value >= 64 && visibleHeight.value < 245);
    return { viewportStyle, shortViewport, compactSearch, finishEditing };
}
