<template>
    <section class="watch-main" aria-label="Match view">
        <header class="watch-nav">
            <UiViewSwitch
                class="watch-switch"
                label="Spectator view"
                :model-value="reviewing ? 'results' : 'live'"
                :options="[
                    { value: 'live', label: 'Match' },
                    { value: 'results', label: 'Round results', disabled: !canReview },
                ]"
                @update:model-value="emit('select', $event)"
            />
            <span v-if="playing && roundDeadline !== null" class="watch-clock" :aria-label="countdown + ' seconds remaining'"><UiIcon name="clock" />{{ clockLabel }}</span>
        </header>
        <GameplaySpectatorRoundMap v-if="reviewing && answer && roundResults" :answer="answer" :results="roundResults" :players="snapshot.playerList" />
        <div v-else class="watch-scenery">
            <img class="watch-earth" src="/images/orbit-night.webp" width="1586" height="992" alt="" />
            <div class="watch-story">
                <span class="watch-phase"><span :class="{ 'phase-live': playing }" />{{ phaseLabel }}</span>
                <h2>{{ snapshot.conf.name }}</h2>
                <p>
                    {{
                        playing
                            ? "The map and scores appear when this round ends."
                            : finished
                              ? "Review the completed rounds and final scores."
                              : "Waiting for the host to start the next round."
                    }}
                </p>
            </div>
        </div>
    </section>
</template>
<script setup lang="ts">
import type { LobbyInfo, Coordinates, Results } from "~/types/appTypes";

const props = defineProps<{ snapshot: LobbyInfo; reviewing: boolean; canReview: boolean; answer: Coordinates | undefined; roundResults: Results | undefined }>();
const emit = defineEmits<{ select: [view: "live" | "results"] }>();
const { roundDeadline } = useLobbyState();
const playing = computed(() => props.snapshot.phase === "PLAYING");
const finished = computed(() => props.snapshot.phase === "FINISHED");
const phaseLabel = computed(() => (playing.value ? "Round in progress" : finished.value ? (props.snapshot.endedEarly ? "Match ended early" : "Match complete") : "Between rounds"));
const { countdown } = useTimer(() => playing.value);
const clockLabel = computed(() => `${Math.floor(countdown.value / 60)}:${String(countdown.value % 60).padStart(2, "0")}`);
</script>
<style scoped>
.watch-nav,
.watch-clock {
    display: flex;
    align-items: center;
    min-width: 0;
}

.watch-nav {
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.26rem 0.65rem;
    border-bottom: 1px solid var(--watch-line);
    background: var(--gb-surface);
}

.watch-switch {
    --view-switch-inset: 2px;
    --view-switch-height: 40px;
    --view-switch-padding: clamp(0.48rem, 1.35vw, 0.9rem);
    --view-switch-font: clamp(0.71rem, 2vw, 0.85rem);
    --view-switch-color: var(--gb-text);
    --view-switch-fill: var(--gb-accent);
    --view-switch-ink: var(--gb-on-accent);
    --view-switch-ring: none;
    min-width: 0;
    gap: 0;
    flex: 0 1 auto;
}
.watch-switch :deep(button) {
    font-weight: 720;
    padding-block: 0.1rem;
}
.watch-switch :deep(button[aria-pressed="true"]:hover) {
    color: var(--gb-on-accent);
}

.watch-clock {
    color: var(--gb-accent);
    gap: 0.3rem;
    font: 800 clamp(0.87rem, 2.4vw, 1.16rem) / 1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
}
.watch-scenery {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: end;
    min-height: 0;
    overflow: hidden;
    background: var(--gb-bg);
}
.watch-earth,
.watch-scenery::after {
    position: absolute;
    inset: 0;
    z-index: -1;
}
.watch-earth {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 56% 46%;
}
.watch-scenery::after {
    content: "";
    background: linear-gradient(0deg, #030b15f7, #030b15cc 19%, transparent 67%);
}
.watch-story {
    min-width: 0;
    padding: clamp(0.7rem, 3vw, 2.6rem);
}
.watch-story h2 {
    margin-block: 0.46rem 0.28rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 840 clamp(1.38rem, min(4vw, 8dvh), 4.875rem) / 1.05 var(--gb-font-display);
    letter-spacing: -0.04em;
}
.watch-story p {
    color: var(--gb-muted);
    font-size: clamp(0.76rem, 1.5vw, 0.96rem);
}
.watch-phase {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--gb-text);
    font-size: 0.72rem;
    font-weight: 740;
}

.watch-phase span {
    flex: none;
    inline-size: 0.42rem;
    block-size: 0.42rem;
    border-radius: 50%;
    background: var(--gb-line);
}
.watch-phase .phase-live {
    background: var(--gb-accent);
    box-shadow: 0 0 0.55rem #a5e879af;
}

@media (max-width: 800px) and (orientation: landscape) {
    .watch-nav {
        padding-inline: 0.4rem;
    }
    .watch-story {
        padding: 0.75rem;
    }
    .watch-story p {
        font-size: 0.72rem;
    }
}
@media (orientation: portrait) {
    .watch-switch {
        --view-switch-height: 44px;
    }
}
@media screen(phone-portrait) {
    .watch-story {
        padding: 0.6rem 0.75rem;
    }
    .watch-story h2 {
        margin-block: 0.3rem 0.15rem;
    }
}
</style>
