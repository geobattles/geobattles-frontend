const minimumJoinDisplayMs = 2000;

// The way into the waiting room: the entry scene, the moment the room takes over
// from it, and backing out to wherever the player came from.
export function useLobbyEntry() {
    const app = useNuxtApp();
    const route = useRoute();
    const router = useRouter();
    const lobby = useLobbyStore();
    const { connectionState } = useSocketState();

    const lobbyId = computed(() => routeLobbyId(route));
    const isConnected = computed(() => connectionState.value === "connected");
    const room = computed(() => (lobby.lobbySettings?.ID === lobbyId.value ? lobby.lobbySettings : null));
    const waiting = computed(() => room.value?.phase === "WAITING");
    const openingGame = computed(() => !!room.value && !waiting.value);

    const sceneFinished = ref(route.query.resume === "1");
    const sceneHidden = shallowRef(sceneFinished.value);
    const sceneDuration = computed(() => (route.query.resume === "1" ? undefined : minimumJoinDisplayMs));
    const cancelling = ref(false);
    const revealed = ref(false);
    watch(
        () => sceneFinished.value && isConnected.value && waiting.value && !cancelling.value,
        (ready) => {
            if (ready) revealed.value = true;
        },
        { immediate: true, flush: "sync" }
    );
    // START updates the room phase before navigation commits. Keep the revealed
    // room mounted until the gameplay page takes over.
    const roomVisible = computed(() => revealed.value && !!room.value);

    // On a normal join the room mounts behind a fading overlay. Resume has no overlay.
    onMounted(() => {
        const { flight } = app.$gameRuntime;
        watchPostEffect((cleanup) => {
            if (!sceneHidden.value || !roomVisible.value || !waiting.value) return;
            const id = lobbyId.value;
            flight.visibleRoom.value = id;
            cleanup(() => {
                if (flight.visibleRoom.value === id) flight.visibleRoom.value = null;
            });
        });
    });

    const origin = computed(() => {
        const previous = router.options.history.state.back;
        return typeof previous === "string" ? previous.split(/[?#]/, 1)[0] : null;
    });
    const cancelLabel = computed(() => (origin.value === "/lobby/join" ? "Change code" : origin.value === "/lobby/list" ? "Back to lobbies" : undefined));
    async function cancel() {
        if (cancelling.value) return;
        cancelling.value = true;
        try {
            if (origin.value === "/lobby/join" && lobbyId.value) {
                await router.replace({ path: "/lobby/join", query: { id: lobbyId.value, edit: "1" } });
            } else {
                await router.replace(origin.value === "/lobby/list" ? "/lobby/list" : "/");
            }
        } finally {
            cancelling.value = false;
        }
    }

    return { isConnected, waiting, openingGame, roomVisible, sceneDuration, sceneFinished, sceneHidden, cancelling, cancelLabel, cancel };
}
