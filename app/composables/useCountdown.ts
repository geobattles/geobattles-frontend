// CSS runs the dial from the initial clock offset. Only wake Vue at a
// numeral boundary and always resample the authoritative remaining time.
export const useCountdown = (remainingTime: () => number) => {
    const seconds = shallowRef(Math.ceil(remainingTime() / 1000));
    const light = shallowRef(false);
    let stop: (() => void) | undefined;

    onMounted(() => {
        const compact = window.matchMedia("(pointer: coarse), (max-width: 850px), (max-height: 520px)");
        let timer: ReturnType<typeof setTimeout> | undefined;
        const synchronize = () => {
            clearTimeout(timer);
            if (document.hidden) return;
            light.value = compact.matches;
            const remaining = Math.max(0, remainingTime());
            seconds.value = Math.ceil(remaining / 1000);
            if (remaining > 0) timer = setTimeout(synchronize, Math.ceil(remaining - (seconds.value - 1) * 1000));
        };
        compact.addEventListener("change", synchronize);
        document.addEventListener("visibilitychange", synchronize);
        window.addEventListener("pageshow", synchronize);
        synchronize();
        stop = () => {
            clearTimeout(timer);
            compact.removeEventListener("change", synchronize);
            document.removeEventListener("visibilitychange", synchronize);
            window.removeEventListener("pageshow", synchronize);
        };
    });
    onBeforeUnmount(() => stop?.());
    return { seconds, light };
};
