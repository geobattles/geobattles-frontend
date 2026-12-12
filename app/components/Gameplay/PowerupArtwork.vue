<template>
    <svg v-if="type === 0" class="powerup-art boost-art" viewBox="0 0 200 104" fill="none" aria-hidden="true">
        <ellipse cx="100" cy="89" rx="43" ry="9" stroke="var(--gb-accent)" opacity=".42" />
        <ellipse cx="100" cy="89" rx="22" ry="5" fill="var(--gb-accent)" opacity=".32" />
        <path d="M10 73Q76 3 182 30" stroke="var(--gb-accent)" stroke-width="2.5" stroke-dasharray="5 6" />
        <g class="score-comet">
            <path d="M100 90C89 77 63 58 63 38a37 37 0 0 1 74 0C137 58 111 77 100 90Z" fill="var(--gb-accent)" stroke="var(--gb-bg)" stroke-width="4" />
            <path d="m78 31 16 16M94 31 78 47m26-15c1-10 18-10 18 0 0 6-14 12-18 17h19" stroke="var(--gb-bg)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
            <path d="m155 21 9 9-9 9m15-18 9 9-9 9" stroke="var(--gb-accent)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        </g>
    </svg>
    <svg v-else class="powerup-art duel-art" viewBox="0 0 200 104" fill="none" aria-hidden="true">
        <g class="rival rival-left" fill="var(--gb-text)">
            <ellipse cx="48" cy="87" rx="30" ry="8" fill-opacity=".12" stroke="var(--gb-text)" stroke-opacity=".6" />
            <path d="M48 87C39 76 16 57 16 41a32 32 0 0 1 64 0C80 57 57 76 48 87Z" stroke="var(--gb-bg)" stroke-width="4" />
            <circle cx="48" cy="40" r="11" fill="var(--gb-bg)" />
        </g>
        <g class="rival rival-right" fill="var(--gb-coral)">
            <ellipse cx="152" cy="87" rx="30" ry="8" fill-opacity=".12" stroke="var(--gb-coral)" stroke-opacity=".6" />
            <path d="M152 87C143 76 120 57 120 41a32 32 0 0 1 64 0C184 57 161 76 152 87Z" stroke="var(--gb-bg)" stroke-width="4" />
            <circle cx="152" cy="40" r="11" fill="var(--gb-bg)" />
        </g>
        <path class="duel-spark" d="m108 12-25 43h14l-6 28 27-44h-15Z" fill="var(--gb-gold)" />
    </svg>
</template>
<script setup lang="ts">
import type { PowerupType } from "~/types/powerups";
defineProps<{ type: PowerupType }>();
</script>
<style scoped>
.powerup-art {
    display: block;
    width: 100%;
    height: 104px;
    overflow: visible;
}
.score-comet {
    animation: score-climb 420ms cubic-bezier(0.2, 1.6, 0.4, 1);
}
.rival-left {
    animation: rival-left 420ms ease-out;
}
.rival-right {
    animation: rival-right 420ms ease-out;
}
.duel-spark {
    animation: duel-glow 420ms ease-out;
}
@keyframes score-climb {
    from {
        transform: translateY(10px);
    }
}
@keyframes rival-left {
    from {
        transform: translateX(-5px);
    }
}
@keyframes rival-right {
    from {
        transform: translateX(5px);
    }
}
@keyframes duel-glow {
    from {
        opacity: 0.65;
    }
}
@media (max-width: 850px), (max-width: 1100px) and (pointer: coarse) {
    .powerup-art {
        width: 75%;
        height: 78px;
    }
}
@media (prefers-reduced-motion: reduce) {
    .powerup-art * {
        animation: none;
    }
}
</style>
