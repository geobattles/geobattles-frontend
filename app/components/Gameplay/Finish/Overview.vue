<template>
    <div class="overview" :class="{ 'with-podium': showPodium }">
        <header v-if="champion && (!phone || champion.solo)" class="hero">
            <div class="identity">
                <p class="champion-label">{{ label }}</p>
                <ul class="champions" :tabindex="champion.leaders.length > 1 ? 0 : undefined" aria-label="Winning players">
                    <li v-for="leader in champion.leaders" :key="leader.id" :title="leader.name">{{ leader.name }}</li>
                </ul>
                <p class="champion-points">
                    <strong>{{ champion.points.toLocaleString() }}</strong> {{ champion.leaders.length > 1 ? "points each" : "points" }}
                </p>
            </div>
            <div class="trophy" aria-hidden="true"><GameplayFinishChampionTrophy /></div>
        </header>
        <div v-if="showPodium" class="podium-stage">
            <p v-if="phone && endedEarly" class="champion-label">{{ label }}</p>
            <GameplayFinishExpeditionPodium class="podium" :rankings="rankings" :revealed="revealed" :compact="phone" :crowned="phone && !endedEarly" />
        </div>
        <slot />
    </div>
</template>

<script setup lang="ts">
import type { ChampionIdentity } from "~/composables/useWinnerCeremony";
import type { RankedResult } from "~/utils/resultUtils";

// Who won, with the journey map in the slot below. On phones the podium names the
// champion, so only solo results keep the separate heading.
const props = defineProps<{ champion: ChampionIdentity | null; rankings: RankedResult[]; endedEarly: boolean; revealed: boolean; podium: boolean; phone: boolean }>();
const showPodium = computed(() => props.podium && !!props.champion && !props.champion.solo);
const label = computed(() => {
    if (props.endedEarly) return "Match ended early";
    if (props.champion?.solo) return "Solo expedition";
    return props.champion?.leaders.length === 1 ? "Champion" : "Shared champions";
});
</script>

<style scoped>
.overview {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: var(--finish-gap);
    min-width: 0;
    min-height: 0;
}
.with-podium {
    grid-template-rows: auto auto minmax(0, 1fr);
}
.hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    min-height: 0;
    padding-inline: var(--finish-padding);
}
.identity {
    min-width: 0;
    text-shadow: 0 2px 12px #020916;
}
.champion-label {
    color: var(--finish-gold);
    font-size: clamp(0.8rem, 1.3vw, 1rem);
    line-height: 1.25;
    font-weight: 765;
    letter-spacing: -0.02em;
}
.champions {
    max-height: 2.12em;
    padding-block-end: 0.02em;
    margin-block: 0.05em 0.12em;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    font: 890 clamp(2rem, min(4vw, 6.7dvh), 4.5rem) / 1.05 var(--gb-font-display);
    letter-spacing: -0.055em;
    list-style: none;
}
.champions:has(li:nth-child(2)) {
    font-size: clamp(1.38rem, min(3.2vw, 4.5dvh), 2.6rem);
}
.champions li {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}
.champion-points {
    display: flex;
    align-items: baseline;
    gap: 0.32em;
    line-height: 1.2;
    font-size: clamp(0.85rem, 1.4vw, 1.25rem);
    font-weight: 630;
}
.champion-points strong {
    color: var(--gb-accent);
    font-size: 1.35em;
    font-weight: 820;
    letter-spacing: -0.045em;
}
.trophy {
    width: clamp(6.7rem, min(15vw, 20dvh), 14rem);
    aspect-ratio: 1;
    background: radial-gradient(circle, #ffca6238, transparent 70%);
}
.trophy svg {
    width: 100%;
    filter: drop-shadow(0 6px 12px #030b158c);
}
@media screen(stacked-finish) {
    .overview {
        grid-template-rows: minmax(0, 1fr);
    }
    .champions {
        font-size: clamp(1.32rem, min(6.6vw, 4.6dvh), 2.65rem);
    }
    .champion-label,
    .champion-points {
        font-size: 0.8rem;
    }
    .trophy {
        width: clamp(4.25rem, min(25vw, 12dvh), 7.5rem);
    }
}
@media (orientation: portrait) {
    .overview {
        grid-template-rows: auto;
    }
}
@media (orientation: landscape) and (max-width: 850px) and (min-height: 541px) {
    .with-podium {
        grid-template-rows: minmax(0, 1fr) auto;
    }
}
@media screen(phone) {
    .podium-stage {
        display: flex;
        flex-direction: column;
        min-height: 0;
    }
    .podium-stage > .champion-label {
        text-align: center;
    }
    .podium {
        flex: 1;
    }
}
@media screen(phone-portrait) {
    .podium-stage {
        height: clamp(6.6rem, 18dvh, 10.5rem);
    }
}
</style>
