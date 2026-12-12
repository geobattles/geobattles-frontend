<script setup lang="ts">
const paused = ref(false);
const motionLabel = computed(() => (paused.value ? "Resume orbit animation" : "Pause orbit animation"));
const lighting = ref<"auto" | "day" | "night">("auto");
const lightingActions = {
    auto: { icon: "sun", label: "Switch to daylight" },
    day: { icon: "moon", label: "Switch to night" },
    night: { icon: "refresh", label: "Cycle day and night" },
};

function changeLighting() {
    if (lighting.value === "auto") lighting.value = "day";
    else if (lighting.value === "night" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) lighting.value = "auto";
    else lighting.value = "night";
}
</script>

<template>
    <div class="orbit" :class="{ paused }">
        <div class="earth">
            <div class="artwork" :data-light="lighting">
                <img
                    class="night"
                    src="/images/orbit-night.webp"
                    width="1586"
                    height="992"
                    alt="The Mediterranean seen from orbit, with the Alps and the coast of southern Europe below."
                    fetchpriority="high"
                />
                <div class="daylight" />
            </div>
            <slot />
        </div>
        <div class="controls">
            <button type="button" class="light" :aria-label="lightingActions[lighting].label" :title="lightingActions[lighting].label" @click="changeLighting">
                <UiIcon :name="lightingActions[lighting].icon" />
            </button>
            <button type="button" class="motion" :aria-label="motionLabel" :title="motionLabel" @click="paused = !paused">
                <UiIcon :name="paused ? 'play' : 'pause'" />
            </button>
        </div>
    </div>
</template>

<style scoped>
.orbit {
    --orbit-play: running;
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    container-type: size;
}
.orbit.paused {
    --orbit-play: paused;
}
/* Artwork and practice pins share coordinates even when the frame is cropped. */
.earth {
    position: absolute;
    left: 50%;
    top: 49%;
    transform: translate(-50%, -50%);
    width: max(100%, 155cqh);
    height: 108%;
}
.artwork,
.night,
.daylight,
.earth::after {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}
.earth::after {
    content: "";
    background: linear-gradient(to top, #010712fa 4%, transparent 38%), linear-gradient(to bottom, #01061072, transparent 19%);
}
.artwork[data-light="day"] .daylight {
    background: url("/images/orbit-day.webp") center / 100% 100% no-repeat;
}
.controls {
    position: absolute;
    bottom: max(2.4vh, var(--gb-safe-bottom));
    right: max(2vw, var(--gb-safe-right));
    display: flex;
    border-radius: 999px;
    background: #041322ab;
    border: 1px solid var(--gb-menu-border);
}
.controls button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 0;
    padding: 0;
    background: transparent;
    color: var(--gb-text);
    pointer-events: auto;
}
.controls button:hover {
    color: var(--gb-accent);
    background-color: var(--gb-raised);
}
.controls .ui-icon {
    width: 1.125rem;
    height: 1.125rem;
}
@media (max-aspect-ratio: 6/5) {
    .earth {
        top: 55%;
        width: min(169cqw, max(133cqw, 100cqh));
        height: auto;
        aspect-ratio: 1.6;
        transform: translate(-55.21%, -63.667%);
    }
    .artwork {
        mask-image: linear-gradient(transparent, black 11% 83%, transparent);
    }
    .earth::after {
        background: linear-gradient(to top, #010610, transparent 30%);
    }
}
@media (max-width: 700px) and (orientation: portrait) and ((max-height: 740px) or (min-aspect-ratio: 2/3)) {
    .earth {
        top: 50%;
    }
}
@media (orientation: landscape) and (max-height: 560px) {
    .earth {
        top: 46%;
        height: 101%;
    }
    .earth::after {
        background: linear-gradient(to top, #010610 1%, transparent 31%), linear-gradient(to bottom, #01061099, transparent 32%);
    }
}
@media (max-width: 1040px), (max-height: 560px) {
    .controls {
        bottom: max(0.25rem, calc(var(--home-bottom) - 0.8rem));
        right: max(0.5rem, var(--gb-safe-right));
        left: max(0.5rem, var(--gb-safe-left));
        justify-content: space-between;
        background: transparent;
        border: 0;
    }
    .controls button {
        border: 1px solid var(--gb-menu-border);
        background: #071827b8;
    }
}
@media (prefers-reduced-motion: reduce) {
    .controls .motion {
        display: none;
    }
}
@media (prefers-reduced-motion: no-preference) {
    /* The light band starts and ends beyond the frame, so night loops seamlessly. */
    .artwork[data-light="auto"] .daylight {
        background: url("/images/orbit-day.webp") center / 100% 100% no-repeat;
        mask-image: linear-gradient(105deg, transparent 21%, black 31% 69%, transparent 79%);
        mask-size: 500% 100%;
        mask-position: 0% 50%;
        animation: sunlight 32s linear infinite;
        animation-play-state: var(--orbit-play);
    }
    @keyframes sunlight {
        0%,
        19% {
            mask-position: 0% 50%;
        }
        47% {
            mask-position: 43% 50%;
        }
        60% {
            mask-position: 57% 50%;
        }
        88%,
        100% {
            mask-position: 100% 50%;
        }
    }
}
</style>
