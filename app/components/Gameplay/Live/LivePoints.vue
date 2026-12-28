<script setup lang="ts">
const props = defineProps<{ value: number; animate: boolean }>();
const { motionQuery } = useNuxtApp().$display;
const reading = ref(props.value);
watch(
    () => props.value,
    (value, _, cleanup) => {
        const start = reading.value;
        if (!props.animate || value <= start || motionQuery.matches) {
            reading.value = value;
            return;
        }
        const began = performance.now();
        let frame: number;
        function draw(now: number) {
            const t = Math.min(1, Math.max(0, (now - began) / 430));
            reading.value = Math.round(value - (value - start) * (1 - t) ** 3);
            if (t < 1) frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);
        cleanup(() => cancelAnimationFrame(frame));
    }
);
</script>
<template>
    <span aria-hidden="true">{{ reading }}</span
    ><span class="sr-only">{{ value }}</span>
</template>
