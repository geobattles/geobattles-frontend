<template>
    <div class="countdown-orbit" :class="{ 'orbit-light': light }" aria-hidden="true">
        <svg viewBox="0 0 400 400" fill="none" focusable="false">
            <circle class="dial-face" cx="200" cy="200" r="165" />
            <circle cx="200" cy="200" r="151" pathLength="60" stroke="currentColor" stroke-opacity=".5" stroke-dasharray=".1 .9" stroke-width="4" />
            <circle cx="200" cy="200" r="148" pathLength="12" stroke="currentColor" stroke-opacity=".9" stroke-dasharray=".03 .97" stroke-width="10" />
            <circle class="beat-arc" cx="200" cy="200" r="165" pathLength="100" transform="rotate(-90 200 200)" />
            <g class="traveller">
                <circle cx="200" cy="35" r="12" fill="currentColor" opacity=".22" />
                <circle cx="200" cy="35" r="5" fill="currentColor" stroke="white" stroke-width="1.5" />
            </g>
            <path d="M200 25c-3-4-10-10-10-16a10 10 0 1 1 20 0c0 6-7 12-10 16Z" fill="var(--gb-accent)" />
            <circle cx="200" cy="9" r="4" fill="var(--gb-bg)" />
        </svg>
        <span v-if="seconds > 0" :key="seconds" class="countdown-numeral">{{ seconds }}</span>
    </div>
</template>
<script setup lang="ts">
defineProps<{ seconds: number; light: boolean }>();
</script>
<style scoped>
.countdown-orbit {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: min(100cqw, 100cqh, 36rem);
    aspect-ratio: 1;
    container-type: inline-size;
    color: var(--gb-text);
}
svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
}
.dial-face {
    fill: #041221d9;
    stroke: #bee7ff61;
    stroke-width: 2;
}
.beat-arc {
    stroke: var(--gb-accent);
    stroke-linecap: round;
    stroke-width: 3.5;
    stroke-dasharray: 100;
}
.traveller {
    color: var(--gb-accent);
    transform-origin: center;
}
.countdown-numeral {
    position: relative;
    font: 850 55cqw/1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
    text-shadow: 0 0.03em 0.08em #0005;
}
.flight-clock .dial-face {
    fill: #020c1f78;
    stroke: #def6ffa8;
    stroke-width: 1.5;
}
.flight-clock .beat-arc {
    stroke-width: 3;
    filter: drop-shadow(0 0 5px #bcfb6466);
}
.flight-clock .countdown-numeral {
    font-size: 52cqw;
    font-weight: 900;
    font-style: italic;
    text-shadow: 0 5px 24px #02061ea8;
    line-height: 1;
    padding-right: 0.07em;
}
@media (prefers-reduced-motion: no-preference) {
    .countdown-numeral {
        animation: mark-beat 275ms cubic-bezier(0.16, 0.78, 0.28, 1) both;
    }
    .traveller {
        animation: trace-orbit 1s linear var(--countdown-offset, 0s) infinite;
    }
    .countdown-orbit:not(.orbit-light) .beat-arc {
        animation: trace-arc 1s linear var(--countdown-offset, 0s) infinite;
    }
    @keyframes trace-arc {
        from {
            stroke-dashoffset: 100;
        }
        to {
            stroke-dashoffset: 0;
        }
    }
    @keyframes trace-orbit {
        from {
            transform: rotate(0);
        }
        to {
            transform: rotate(1turn);
        }
    }
    @keyframes mark-beat {
        from {
            transform: scale(0.86);
            color: var(--gb-accent);
        }
    }
}
@media (prefers-reduced-motion: reduce) {
    .traveller {
        display: none;
    }
    .beat-arc {
        stroke-dashoffset: 0;
    }
}
</style>
