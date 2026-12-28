import type { RegionMapBounds } from "~/types/regions";

const MIN_WIDTH = 16;

// The visible part of the 1024 × 512 region map. X wraps around the date line.
export function useRegionCamera(canvas: Readonly<Ref<SVGSVGElement | null>>, size: { width: number; height: number }, refit: () => boolean) {
    const world: RegionMapBounds = { x: 0, y: 0, width: size.width, height: size.height };
    const view = ref<RegionMapBounds>({ ...world });
    // Keep the inhabited latitudes visible on wide stages without stretching coastlines.
    const aspect = ref(2);
    const isZoomed = computed(() => view.value.width < world.width);
    const isMoved = computed(() => isZoomed.value || Math.abs(view.value.x) > 0.01 || view.value.y > 0.01);
    const isClosest = computed(() => view.value.width <= MIN_WIDTH);
    const viewBox = computed(() => `${view.value.x} ${view.value.y} ${view.value.width} ${view.value.height}`);
    const wrapOffsets = computed(() => {
        const first = Math.floor(view.value.x / world.width);
        const last = Math.ceil((view.value.x + view.value.width) / world.width) - 1;
        return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * world.width);
    });

    const clampWidth = (width: number) => Math.max(MIN_WIDTH, Math.min(world.width, width));
    const wrapX = (x: number) => ((x % world.width) + world.width) % world.width;

    function setCamera(x: number, y: number, width: number) {
        const boundedWidth = clampWidth(width);
        const height = Math.min(world.height, boundedWidth / aspect.value);
        view.value = { x: wrapX(x), y: Math.max(0, Math.min(world.height - height, y)), width: boundedWidth, height };
    }

    function reset() {
        setCamera(0, 0, world.width);
    }

    function screenPoint(x: number, y: number) {
        const matrix = canvas.value?.getScreenCTM();
        if (!matrix) return null;
        // Includes SVG's meet/letterbox offset, not just the outer client rectangle.
        return { x: (x - matrix.e) / matrix.a, y: (y - matrix.f) / matrix.d, scale: matrix.a };
    }

    function zoom(factor: number, anchorX = 0.5, anchorY = 0.5) {
        const current = view.value;
        const width = clampWidth(current.width * factor);
        setCamera(current.x + (current.width - width) * anchorX, current.y + (current.height - Math.min(world.height, width / aspect.value)) * anchorY, width);
    }

    /** Zooms around the pointer. Returns whether the map handled the wheel. */
    function zoomByWheel(event: WheelEvent) {
        const point = screenPoint(event.clientX, event.clientY);
        if (!point) return false;
        const { x, y, width, height } = view.value;
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 200 : 1);
        zoom(Math.exp(Math.max(-0.5, Math.min(0.5, delta * 0.003))), (point.x - x) / width, (point.y - y) / height);
        return true;
    }

    function pan(dx: number, dy: number, at: { x: number; y: number }) {
        const point = screenPoint(at.x, at.y);
        if (point) setCamera(view.value.x - dx / point.scale, view.value.y - dy / point.scale, view.value.width);
    }

    type Finger = { x: number; y: number };
    function pinch([a, b]: [Finger, Finger], [c, d]: [Finger, Finger]) {
        const before = screenPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
        const after = screenPoint((c.x + d.x) / 2, (c.y + d.y) / 2);
        const oldDistance = Math.hypot(a.x - b.x, a.y - b.y);
        const newDistance = Math.hypot(c.x - d.x, c.y - d.y);
        if (!before || !after || oldDistance < 1 || newDistance < 1) return;
        const current = view.value;
        const width = clampWidth((current.width * oldDistance) / newDistance);
        const ratio = width / current.width;
        setCamera(before.x - (after.x - current.x) * ratio, before.y - (after.y - current.y) * ratio, width);
    }

    function frame(bounds: RegionMapBounds) {
        const width = Math.min(world.width, Math.max(32, bounds.width * 1.3, bounds.height * aspect.value * 1.3));
        const height = width / aspect.value;
        setCamera(width === world.width ? 0 : bounds.x + bounds.width / 2 - width / 2, bounds.y + bounds.height / 2 - height / 2, width);
    }

    function isInFrame(bounds: RegionMapBounds) {
        const { x, y, width, height } = view.value;
        return wrapX(bounds.x - x) + bounds.width <= width && bounds.y >= y && bounds.y + bounds.height <= y + height;
    }

    /** Merges the wrapped x intervals and leaves out the largest empty longitude gap,
     *  so a Pacific selection stays together instead of framing the whole world. */
    function frameAll(boxes: RegionMapBounds[]) {
        const intervals: Array<[number, number]> = [];
        let top = world.height;
        let bottom = 0;
        for (const box of boxes) {
            const end = box.x + box.width;
            intervals.push([box.x, Math.min(world.width, end)]);
            if (end > world.width) intervals.push([0, end - world.width]);
            top = Math.min(top, box.y);
            bottom = Math.max(bottom, box.y + box.height);
        }
        intervals.sort((a, b) => a[0] - b[0]);
        const merged: Array<[number, number]> = [];
        for (const interval of intervals) {
            const previous = merged.at(-1);
            if (previous && interval[0] <= previous[1]) previous[1] = Math.max(previous[1], interval[1]);
            else merged.push([...interval]);
        }
        let largestGap = -1;
        let left = 0;
        merged.forEach((interval, index) => {
            const nextStart = merged[index + 1]?.[0] ?? (merged[0]?.[0] ?? 0) + world.width;
            const gap = nextStart - interval[1];
            if (gap > largestGap) {
                largestGap = gap;
                left = nextStart % world.width;
            }
        });
        frame({ x: left, y: top, width: world.width - largestGap, height: bottom - top });
    }

    let resizeObserver: ResizeObserver | undefined;
    onMounted(() => {
        if (!canvas.value) return;
        resizeObserver = new ResizeObserver(([entry]) => {
            if (!entry?.contentRect.height || !entry.contentRect.width) return;
            const ratio = Math.min(2.36, Math.max(1, entry.contentRect.width / entry.contentRect.height));
            if (ratio === aspect.value) return;
            const current = view.value;
            aspect.value = ratio;
            if (refit()) return;
            if (!isMoved.value) reset();
            else setCamera(current.x, current.y + (current.height - current.width / ratio) / 2, current.width);
        });
        resizeObserver.observe(canvas.value);
    });
    onBeforeUnmount(() => resizeObserver?.disconnect());

    return { view, viewBox, wrapOffsets, isZoomed, isMoved, isClosest, reset, zoom, zoomByWheel, pan, pinch, frame, frameAll, isInFrame };
}
