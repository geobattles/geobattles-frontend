export type SettingsEditLayout = "map" | "field";

// While an on-screen keyboard leaves little room, the form shows only the field in
// use. The section returns to its scroll position when typing ends.
export function useSettingsEditing(form: Ref<HTMLElement | null>) {
    const { field, visibleHeight, editingHeightLoss, landscape, finishEditing } = useViewportForm(form);
    const layout = computed<SettingsEditLayout | undefined>(() => {
        if (!field.value) return undefined;
        const shortLandscape = landscape.value && visibleHeight.value < 250;
        // Some browsers resize both viewports, leaving no height delta on first focus.
        if (!shortLandscape && visibleHeight.value >= 190 && editingHeightLoss.value < 64) return undefined;
        if (field.value.closest('[data-section="map"]') && (shortLandscape || visibleHeight.value < 340)) return "map";
        return shortLandscape || visibleHeight.value < 300 ? "field" : undefined;
    });

    let scroll: { element: HTMLElement; top: number } | undefined;
    watch(layout, async (current, previous) => {
        if (current && !previous) {
            const element = field.value?.closest<HTMLElement>("[data-viewport-scroll]");
            if (element) scroll = { element, top: element.scrollTop };
        } else if (!current && scroll) {
            const { element, top } = scroll;
            scroll = undefined;
            await nextTick();
            if (element.isConnected && !layout.value) element.scrollTop = top;
        }
    });

    return { layout, landscape, finishEditing };
}
