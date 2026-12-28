// Follows one of the named layout modes that the stylesheets use. Server rendering
// and hydration see `false`; components created later start with the real value.
export function useScreen(name: LayoutScreen) {
    const matches = shallowRef(false);
    const query = import.meta.client ? window.matchMedia(layoutScreens[name]) : undefined;
    const sync = () => (matches.value = query?.matches ?? false);
    if (!useNuxtApp().isHydrating) sync();
    onMounted(() => {
        sync();
        query?.addEventListener("change", sync);
    });
    onBeforeUnmount(() => query?.removeEventListener("change", sync));
    return readonly(matches);
}
