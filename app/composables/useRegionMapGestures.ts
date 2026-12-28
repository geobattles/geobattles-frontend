import type { useRegionCamera } from "~/composables/useRegionCamera";

interface RegionMapGestureOptions {
    canvas: Readonly<Ref<SVGSVGElement | null>>;
    camera: Pick<ReturnType<typeof useRegionCamera>, "pan" | "pinch">;
    isDisabled: (event: Event) => boolean;
    onPress: () => void;
    onDrag: () => void;
}

// One finger or the mouse pans and two fingers pinch. A drag never ends in a click.
export function useRegionMapGestures({ canvas, camera, isDisabled, onPress, onDrag }: RegionMapGestureOptions) {
    const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; target: Element }>();
    const dragging = ref(false);
    let suppressClick = false;

    function start(event: PointerEvent) {
        if (isDisabled(event) || (event.pointerType === "mouse" && event.button !== 0)) return;
        if (!pointers.size) suppressClick = false;
        onPress();
        const target = (event.target as Element).closest("[data-country]") || canvas.value;
        if (!target) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, target });
        // Capture on the stable country group, not the SVG or a wrapping path.
        // Taps retain their country and wrap-copy removal cannot interrupt a drag.
        target.setPointerCapture(event.pointerId);
        if (pointers.size > 1) {
            suppressClick = true;
            dragging.value = true;
        }
    }

    function move(event: PointerEvent) {
        const pointer = pointers.get(event.pointerId);
        if (!pointer) return;
        if (isDisabled(event)) {
            clear();
            return;
        }
        const previous = [...pointers.values()].map(({ x, y }) => ({ x, y }));
        const dx = event.clientX - pointer.x;
        const dy = event.clientY - pointer.y;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        if (!dragging.value && Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) < 6) return;
        suppressClick = true;
        dragging.value = true;
        onDrag();
        const [a, b] = previous;
        const [c, d] = [...pointers.values()];
        if (a && b && c && d) camera.pinch([a, b], [c, d]);
        else camera.pan(dx, dy, pointer);
    }

    function release(pointerId: number, target: Element) {
        if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
    }

    function end(event: PointerEvent) {
        const pointer = pointers.get(event.pointerId);
        if (!pointer) return;
        pointers.delete(event.pointerId);
        release(event.pointerId, pointer.target);
        if (!pointers.size) dragging.value = false;
    }

    function cancel(event: PointerEvent) {
        if (!pointers.has(event.pointerId)) return;
        suppressClick = true;
        end(event);
    }

    function clear() {
        const captured = [...pointers.entries()];
        pointers.clear();
        for (const [pointerId, { target }] of captured) release(pointerId, target);
        dragging.value = false;
        suppressClick = true;
    }

    function guardClick(event: MouseEvent) {
        // Screen-reader activation has no pointer gesture to suppress. Native
        // pointer clicks still remain blocked after a drag, including touch clicks.
        const isPointerClick = event.detail > 0 || (event instanceof PointerEvent && !!event.pointerType);
        if (isDisabled(event) || (suppressClick && isPointerClick)) {
            event.preventDefault();
            event.stopPropagation();
        }
    }

    onBeforeUnmount(clear);

    return { dragging, isPressed: () => pointers.size > 0, start, move, end, cancel, clear, guardClick };
}
