// CSS runs the dial from the initial clock offset. Only wake Vue at a
// numeral boundary and always resample the authoritative remaining time.
export const useCountdown = (remainingTime: () => number) => {
    const seconds = shallowRef(Math.ceil(remainingTime() / 1000));
    const light = useScreen("simple-countdown");
    let stop: (() => void) | undefined;

    onMounted(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const synchronize = () => {
            clearTimeout(timer);
            if (document.hidden) return;
            const remaining = Math.max(0, remainingTime());
            seconds.value = Math.ceil(remaining / 1000);
            if (remaining > 0) timer = setTimeout(synchronize, Math.ceil(remaining - (seconds.value - 1) * 1000));
        };
        document.addEventListener("visibilitychange", synchronize);
        window.addEventListener("pageshow", synchronize);
        synchronize();
        stop = () => {
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", synchronize);
            window.removeEventListener("pageshow", synchronize);
        };
    });
    onBeforeUnmount(() => stop?.());
    return { seconds, light };
};
