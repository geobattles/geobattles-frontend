<script setup lang="ts">
import { openingCamera, openings, type Stop } from "~/runtime/orbit/projection";
import { posterStop } from "~/runtime/orbit/practice";
import { placePins, startOrbit } from "~/runtime/orbit/playback";

const props = defineProps<{ stop: Stop | undefined; dock: HTMLElement | null; prompt: HTMLElement | null; locked: boolean; flying: boolean }>();
const emit = defineEmits<{ ready: []; landed: []; fallback: [] }>();
const live = shallowRef(false);
const canvas = useTemplateRef("canvas");
const pins = useTemplateRef("pins");
// Keep cached stills in sync with the camera geometry shipped in this build.
const version = encodeURIComponent(useRuntimeConfig().public.VERSION);
const posters = openings.map(({ media, src }) => ({ media, srcset: `${src}?v=${version}` }));

defineExpose({
    focusFirstPin() {
        pins.value?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    },
});

const { motionQuery } = useNuxtApp().$display;
let player: ReturnType<typeof startOrbit> = null;
let anchors: HTMLElement[] = [];

function alignPoster() {
    if (!player && anchors.length === posterStop.pins.length) placePins(anchors, posterStop, openingCamera(posterStop));
}
function fallback() {
    live.value = false;
    player = null;
    alignPoster();
    emit("fallback");
}

function start(stop: Stop) {
    if (!pins.value) return;
    anchors = Array.from(pins.value.querySelectorAll<HTMLElement>(".anchor"));
    if (!canvas.value || !props.dock || !props.prompt || anchors.length !== stop.pins.length) return fallback();
    player = startOrbit({
        canvas: canvas.value,
        dock: props.dock,
        prompt: props.prompt,
        anchors,
        stop,
        locked: props.locked,
        motion: motionQuery,
        ready: () => {
            live.value = true;
            emit("ready");
        },
        landed: () => emit("landed"),
        fallback,
    });
    if (!player) fallback();
}
// The parent draws its first question after hydration, once the launcher and
// prompt have mounted. Poster pins stay hidden until a static fallback is needed.
watch(
    [() => props.stop, () => props.locked],
    ([stop, lock], [previous]) => {
        if (!stop) return;
        if (!previous) start(stop);
        else player?.update(stop, lock);
    },
    { flush: "post" }
);
onBeforeUnmount(() => player?.dispose());
</script>

<template>
    <div class="orbit" :class="{ live, flying }">
        <canvas
            ref="canvas"
            class="planet"
            aria-hidden="true"
            @pointerdown="player?.drag.start($event)"
            @pointermove="player?.drag.move($event)"
            @pointerup="player?.drag.end($event)"
            @pointercancel="player?.drag.end($event)"
            @lostpointercapture="player?.drag.end($event)"
        />
        <Transition name="poster">
            <picture v-if="!live" class="artwork" aria-hidden="true">
                <!-- Bind as a group so hydration doesn't rewrite media and reload the poster. -->
                <source v-for="poster in posters" :key="poster.srcset" v-bind="poster" />
                <img :src="posters.at(-1)?.srcset" alt="" fetchpriority="high" @load="alignPoster" />
            </picture>
        </Transition>
        <div ref="pins" class="anchors" role="group" aria-labelledby="welcome-title">
            <div v-for="(_, index) in (stop ?? posterStop).pins" :key="index" class="anchor">
                <slot :index="index" />
            </div>
        </div>
    </div>
</template>

<style scoped>
.orbit {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    container-type: size;
}
.planet,
.anchors,
.artwork,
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
.live:not(.flying) .planet {
    pointer-events: auto;
    cursor: grab;
    touch-action: pinch-zoom;
    user-select: none;
}
@media (max-height: 20rem), (orientation: portrait) and (max-height: 30rem) {
    .live:not(.flying) .planet {
        touch-action: pan-y pinch-zoom;
    }
}
.live .planet:active {
    cursor: grabbing;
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
.anchor:not([style]) {
    visibility: hidden;
}
.anchor:focus-within,
.anchor:hover {
    z-index: 2;
}
.flying .anchors {
    visibility: hidden;
}
@media (max-aspect-ratio: 6/5) {
    .orbit::after {
        background: linear-gradient(to top, #010610 2%, #010610bb 16%, transparent 41%);
    }
}
@media (orientation: landscape) and (max-height: 560px) {
    .orbit::after {
        background: linear-gradient(to top, #010610dc 1%, transparent 31%);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .poster-leave-active {
        transition: opacity 0.18s ease-out;
    }
    .poster-leave-to {
        opacity: 0;
    }
    .live .anchor {
        will-change: transform;
    }
}
</style>
