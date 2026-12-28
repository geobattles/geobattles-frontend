<template>
    <section v-if="visible" class="maps-recovery" :class="{ 'has-failure': failed || blocked }" data-testid="maps-recovery" aria-label="Map loading and recovery">
        <div class="recovery-line">
            <p role="status"><span v-if="loading && !failed" class="spinner" />{{ message }}</p>
            <button
                v-if="failed && !blocked"
                class="btn btn-secondary"
                type="button"
                :disabled="loading || owner.retryingMaps.value || !socket.isOnline"
                :aria-busy="owner.retryingMaps.value"
                @click="battle.retryMapRendering()"
            >
                {{ owner.retryingMaps.value ? "Retrying…" : "Retry map" }}
            </button>
        </div>
        <details v-if="failed || blocked">
            <summary>Details</summary>
            <DiagnosticsGameDiagnostics compact />
        </details>
    </section>
</template>
<script setup lang="ts">
const props = defineProps<{ panorama?: boolean; active?: boolean }>();
const google = useGoogleStore();
const battle = useBattleRoyaleStore();
const owner = useNuxtApp().$gameRuntime.battleRoyale;
const socket = useWebSocketStore();
const mapFailed = computed(() => google.mapStatus === "error");
const blocked = computed(() => google.mapStatus === "blocked");
const loading = computed(() => google.mapStatus === "loading" || google.mapStatus === "idle");
// During play PanoramaLoading explains a street that is slow or failed on its own,
// through to the end of a retry started there.
const streetRetry = shallowRef(false);
watch(owner.retryingMaps, (retrying) => (streetRetry.value = retrying && !!props.panorama && google.panoramaStatus === "error" && !mapFailed.value), { flush: "sync" });
const failed = computed(() => {
    if (mapFailed.value) return true;
    if (!props.panorama) return owner.renderError.value;
    if (streetRetry.value) return false;
    return owner.retryingMaps.value || (owner.renderError.value && google.panoramaStatus === "ready");
});
const visible = computed(
    () =>
        props.active !== false && !!owner.mapView.value && socket.isConnected && (failed.value || blocked.value || (!props.panorama && (loading.value || owner.retryingMaps.value)))
);
defineExpose({ visible });
const message = computed(() => {
    if (blocked.value) return "Maps access is unavailable. Contact the game operator.";
    if (failed.value) return props.panorama ? "Map unavailable. Your round continues." : "The result map could not load.";
    return "Loading the result map…";
});
</script>
<style scoped>
.maps-recovery {
    position: absolute;
    z-index: 45;
    inset-inline: 12px;
    bottom: calc(82px + var(--gb-safe-bottom));
    width: min(440px, calc(100% - 24px));
    margin-inline: auto;
    padding: 0.75rem 1rem;
    background: var(--gb-surface);
    color: var(--gb-text);
    border: 1px solid var(--gb-menu-border);
    border-radius: 1.1rem;
    box-shadow: 0 8px 26px #01081170;
    font-size: 0.85rem;
    font-weight: 620;
    max-height: calc(100dvh - 160px);
    overflow-y: auto;
}
.has-failure {
    border-color: #ff998980;
}
.recovery-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
}
p {
    display: flex;
    gap: 0.4rem;
    align-items: center;
}
.btn {
    flex-shrink: 0;
    border-radius: 999px;
    font-size: 0.8125rem;
}
summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    color: var(--gb-muted);
    font-size: 0.8125rem;
    font-weight: 710;
    outline-offset: -2px;
}
summary::after {
    content: "+";
    margin-left: auto;
}
details[open] > summary::after {
    content: "−";
}
@media (max-height: 440px) and (orientation: landscape) {
    .maps-recovery {
        bottom: calc(74px + var(--gb-safe-bottom));
        max-height: calc(100dvh - 130px);
    }
}
</style>
