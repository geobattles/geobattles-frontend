<script setup lang="ts">
import { distanceLabel, type LiveGuessFeedback } from "~/utils/resultUtils";
const ui = useUIManagerStore();
const player = usePlayerInfo();
const { $feedback } = useNuxtApp();
const moment = shallowRef<LiveGuessFeedback>();
const { getPlayerNameFromID } = usePlayerLookup();
const passedBy = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;
function receive({ detail }: CustomEvent<LiveGuessFeedback>) {
    if (document.hidden) return;
    const mine = detail.playerId === player.value.ID;
    if (!mine && !detail.displaced.includes(player.value.ID ?? "")) return;
    clearTimeout(timer);
    passedBy.value = mine ? "" : getPlayerNameFromID(detail.playerId);
    moment.value = detail;
    if (!mine) {
        timer = setTimeout(() => {
            moment.value = undefined;
        }, 1350);
        return;
    }
    if (!detail.keptBest && detail.distance < 1000) $feedback.play("perfect");
    else if (detail.passed) $feedback.play("climb");
    else $feedback.play("mark");
    timer = setTimeout(() => {
        moment.value = undefined;
    }, 2250);
}
const headline = computed(() => {
    const cue = moment.value;
    if (!cue) return "";
    if (cue.keptBest) return "Best guess kept";
    if (cue.distance < 100) return "Perfect landing";
    if (cue.distance < 1000) return "Incredible guess";
    if (cue.kind === "lead") return "You’ve taken the lead";
    if (cue.passed) return "Up " + cue.passed + (cue.passed === 1 ? " place" : " places");
    if (cue.closer >= 0.5) return distanceLabel(cue.closer) + " closer";
    return cue.final ? "Final guess" : "Guess confirmed";
});
const extra = computed(() => {
    const cue = moment.value;
    if (!cue) return "";
    const info = [];
    if (cue.kind === "lead" && cue.distance < 1000) info.push("In the lead");
    else if (cue.passed && (cue.kind === "lead" || cue.distance < 1000)) info.push("↑ " + cue.passed + (cue.passed === 1 ? " place" : " places"));
    else if (cue.closer >= 0.5 && !headline.value.endsWith("closer")) info.push(distanceLabel(cue.closer) + " closer");
    if (cue.final && headline.value !== "Final guess") info.push("Final guess");
    return info.join(" · ");
});
onMounted(() => ui.on("liveGuess", receive));
onBeforeUnmount(() => {
    ui.off("liveGuess", receive);
    clearTimeout(timer);
});
</script>
<template>
    <div class="moment-anchor" role="status" aria-atomic="true">
        <Transition name="moment">
            <div v-if="moment && passedBy" class="moment pass" :key="moment.playerId">
                <span class="crest" aria-hidden="true">↓</span>
                <div>
                    <strong>{{ passedBy }} passed you</strong>
                    <p>{{ distanceLabel(moment.distance) }} away</p>
                </div>
            </div>
            <div v-else-if="moment" :key="moment.attempt" class="moment" :class="{ gold: moment.kind === 'lead' || moment.distance < 100, neutral: moment.keptBest }">
                <span class="crest"><UiIcon :name="moment.kind === 'lead' ? 'crown' : moment.keptBest ? 'check' : 'target'" /></span>
                <div>
                    <strong>{{ headline }}</strong>
                    <p>
                        {{ distanceLabel(moment.distance) }} <b v-if="moment.points">+{{ moment.points.toLocaleString("en-US") }} pts</b>
                    </p>
                    <small v-if="extra">{{ extra }}</small>
                </div>
            </div>
        </Transition>
    </div>
</template>
<style scoped>
.moment-anchor {
    position: absolute;
    inset: auto 0 max(18%, calc(6.5rem + var(--gb-safe-bottom)));
    z-index: 28;
    display: grid;
    justify-items: center;
    pointer-events: none;
}
.moment {
    grid-area: 1/1;
    --tone: var(--gb-accent);
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 20px 12px 12px;
    border-radius: 20px;
    border: 1px solid color-mix(in srgb, var(--tone) 55%, transparent);
    background: #031321f5;
    box-shadow:
        0 10px 32px #0006,
        inset 0 0 28px color-mix(in srgb, var(--tone) 8%, transparent);
    text-align: left;
    color: var(--gb-text);
    line-height: 1.28;
    font-variant-numeric: tabular-nums;
}
.moment.pass {
    --tone: #ffa599;
    max-width: min(86vw, 20rem);
    overflow-wrap: anywhere;
}
.moment.pass .crest {
    flex: none;
}
.gold {
    --tone: #ffd37a;
}
.neutral {
    --tone: #a9d8fa;
}
.crest {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    border: 1px solid currentColor;
    font-size: 1.2rem;
    color: var(--tone);
    background: color-mix(in srgb, currentColor 12%, transparent);
}
.moment strong {
    display: block;
    color: var(--tone);
    font-weight: 850;
    font-size: 1rem;
    letter-spacing: -0.03em;
}
.moment p {
    font-size: 0.875rem;
    font-weight: 700;
}
.moment b {
    margin-left: 6px;
    color: var(--gb-accent);
}
.moment small {
    font-size: 0.74rem;
    color: var(--gb-muted);
    font-weight: 650;
}
/* Upright phones: clear of the Duel pill that sits just above the dock. */
@media (orientation: portrait) and (max-width: 600px) {
    .moment-anchor {
        bottom: max(18%, calc(8.75rem + var(--gb-safe-bottom)));
    }
}
@media (max-height: 520px) {
    .moment-anchor {
        bottom: calc(5.15rem + var(--gb-safe-bottom));
    }
    .moment {
        padding: 7px 14px;
        gap: 8px;
    }
    .crest {
        height: 32px;
        width: 32px;
        font-size: 1rem;
    }
    .moment strong {
        font-size: 0.875rem;
    }
    .moment p {
        font-size: 0.75rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .moment-enter-active {
        animation: land 0.36s cubic-bezier(0.15, 1.3, 0.4, 1);
    }
    .moment-leave-active {
        transition: opacity 0.22s;
    }
    .moment-leave-to {
        opacity: 0;
    }
    @keyframes land {
        from {
            transform: translateY(14px) scale(0.93);
            opacity: 0;
        }
    }
}
</style>
