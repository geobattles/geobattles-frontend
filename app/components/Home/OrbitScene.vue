<script setup lang="ts">
import type { Stop } from "~/runtime/orbit/projection";
import { startOrbit } from "~/runtime/orbit/playback";

const props = defineProps<{ stop: Stop; dock: HTMLElement | null; prompt: HTMLElement | null; locked: boolean; flying: boolean }>();
const emit = defineEmits<{ ready: []; landed: []; fallback: [] }>();
const paused = shallowRef(false);
const live = shallowRef(false);
const canvas = useTemplateRef("canvas");
const pins = useTemplateRef("pins");
const motionLabel = computed(() => (paused.value ? "Resume orbit animation" : "Pause orbit animation"));

defineExpose({
    focusFirstPin() {
        pins.value?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    },
});

let player: ReturnType<typeof startOrbit> = null;

onMounted(async () => {
    await nextTick();
    const root = pins.value;
    if (!root || !canvas.value || !props.dock || !props.prompt) return;
    const anchors = Array.from(root.querySelectorAll<HTMLElement>(".anchor"));
    if (anchors.length !== props.stop.pins.length) return;
    player = startOrbit({
        canvas: canvas.value,
        dock: props.dock,
        prompt: props.prompt,
        anchors,
        stop: props.stop,
        paused: paused.value,
        locked: props.locked,
        ready: () => {
            live.value = true;
            emit("ready");
        },
        landed: () => emit("landed"),
        fallback: () => {
            live.value = false;
            player = null;
            anchors.forEach((anchor) => anchor.style.removeProperty("transform"));
            emit("fallback");
        },
    });
});
watch([() => props.stop, paused, () => props.locked], ([stop, pause, lock]) => {
    player?.update(stop, pause, lock);
});
onBeforeUnmount(() => player?.dispose());
</script>

<template>
    <div class="orbit" :class="{ paused, live, flying }">
        <div class="artwork" aria-hidden="true">
            <img src="/images/orbit-night.webp" width="1586" height="992" alt="" fetchpriority="high" />
        </div>
        <canvas ref="canvas" class="planet" aria-hidden="true" />
        <div ref="pins" class="anchors" role="group" aria-labelledby="welcome-title">
            <div v-for="(_, index) in stop.pins" :key="index" class="anchor">
                <slot :index="index" />
            </div>
        </div>
        <button type="button" class="motion" :aria-label="motionLabel" :title="motionLabel" @click="paused = !paused">
            <UiIcon :name="paused ? 'play' : 'pause'" />
        </button>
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
.planet,
.anchors,
.artwork img,
.orbit::after {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}
.planet {
    opacity: 0;
}
.live .planet {
    opacity: 1;
}
.live .artwork {
    visibility: hidden;
}
.orbit::after {
    content: "";
    background: linear-gradient(to top, #010712fa, #010712aa 11%, transparent 32%), linear-gradient(to bottom, #01061055, transparent 26%);
}
.anchor {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
}
.anchor:focus-within,
.anchor:hover {
    z-index: 2;
}
.flying .anchors {
    visibility: hidden;
}
.artwork,
.orbit:not(.live) .anchors {
    position: absolute;
    inset: 49% auto auto 50%;
    transform: translate(-50%, -50%);
    width: max(100%, 155cqh);
    height: 108%;
}
.orbit:not(.live) .anchor:nth-child(1) {
    left: 21%;
    top: 71%;
}
.orbit:not(.live) .anchor:nth-child(2) {
    left: 55.21%;
    top: 63.667%;
}
.orbit:not(.live) .anchor:nth-child(3) {
    left: 81%;
    top: 54%;
}
.motion {
    position: absolute;
    z-index: 2;
    bottom: max(2.4vh, var(--gb-safe-bottom));
    right: max(2vw, var(--gb-safe-right));
    background: #041322ab;
    border: 1px solid var(--gb-menu-border);
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    padding: 0;
    color: var(--gb-text);
    pointer-events: auto;
}
.motion:hover {
    color: var(--gb-accent);
    background-color: var(--gb-raised);
}
.motion .ui-icon {
    width: 1.125rem;
    height: 1.125rem;
}
@media (max-aspect-ratio: 6/5) {
    .artwork,
    .orbit:not(.live) .anchors {
        top: 55%;
        width: min(169cqw, max(133cqw, 100cqh));
        height: auto;
        aspect-ratio: 1.6;
        transform: translate(-55.21%, -63.667%);
    }
    .artwork {
        mask-image: linear-gradient(transparent, black 11% 83%, transparent);
    }
    .orbit:not(.live) .anchor:nth-child(1) {
        left: 32%;
        top: 64%;
    }
    .orbit:not(.live) .anchor:nth-child(3) {
        left: 78%;
        top: 56%;
    }
    .orbit::after {
        background: linear-gradient(to top, #010610 2%, #010610bb 16%, transparent 41%);
    }
}
@media (max-width: 700px) and (orientation: portrait) and ((max-height: 740px) or (min-aspect-ratio: 2/3)) {
    .artwork,
    .orbit:not(.live) .anchors {
        top: 50%;
    }
}
@media (orientation: landscape) and (max-height: 560px) {
    .artwork,
    .orbit:not(.live) .anchors {
        top: 46%;
        height: 101%;
    }
    .orbit::after {
        background: linear-gradient(to top, #010610dc 1%, transparent 31%);
    }
}
@media (orientation: landscape) and (max-height: 400px) {
    .artwork,
    .orbit:not(.live) .anchors {
        top: 43%;
    }
}
@media (max-width: 1040px), (max-height: 560px) {
    .motion {
        bottom: max(0.25rem, calc(var(--home-bottom) - 0.8rem));
        right: max(0.5rem, var(--gb-safe-right));
        background: #071827b8;
    }
}
@media (prefers-reduced-motion: reduce) {
    .motion {
        display: none;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .planet {
        transition: opacity 0.55s ease;
    }
    .live .artwork {
        transition: visibility 0s 0.55s;
    }
    .live .anchor {
        will-change: transform;
    }
}
</style>
