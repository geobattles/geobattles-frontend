<template>
    <div v-if="conf" class="settings-display">
        <div class="configuration-header">
            <h2>Game settings</h2>
            <div class="configuration-views" role="group" aria-label="Game configuration view">
                <button type="button" :aria-pressed="!mapPreview" @click="mapPreview = false">Game settings</button>
                <button type="button" :aria-pressed="mapPreview" @click="mapPreview = true"><UiIcon name="map" /> Map preview</button>
            </div>
            <div class="configuration-tools">
                <button v-if="mapPreview" type="button" class="preview-info" aria-label="Map and rules" title="Map and rules" aria-haspopup="dialog" @click="mapOpen = true">
                    <UiIcon name="info" />
                </button>
                <button class="btn btn-secondary map-button" type="button" aria-label="Map &amp; rules" aria-haspopup="dialog" @click="mapOpen = true">
                    <UiIcon name="map" /> <span>Map<span class="map-suffix"> &amp; rules</span></span>
                </button>
                <slot name="edit" />
            </div>
        </div>
        <div class="configuration-summary" :class="{ 'preview-selected': mapPreview }">
            <div class="region-summary" :style="artwork ? { '--region-art': `url(${artwork})` } : undefined">
                <RegionFlags v-if="coverage !== 'world' && !artwork" :codes="codes" />
                <div class="region-copy">
                    <strong :title="region">{{ region }}</strong>
                    <p>{{ conf.mode === 1 ? modeLabel : `${modeLabel} (unfinished)` }}</p>
                </div>
            </div>
            <dl class="settings-summary">
                <div>
                    <dt><UiIcon name="clock" /> Round time</dt>
                    <dd>{{ conf.roundTime }}<small>s</small></dd>
                </div>
                <div>
                    <dt><UiIcon name="compass" /> Rounds</dt>
                    <dd>{{ conf.numRounds }}</dd>
                </div>
                <div>
                    <dt><UiIcon name="pin" /> Guesses <span class="per-round">/ round</span></dt>
                    <dd>{{ conf.numAttempt }}</dd>
                </div>
            </dl>
            <p v-if="rules.length" class="display-mobile-rules">{{ rules.join(" · ") }}</p>
        </div>
        <div v-if="mapPreview" class="configuration-map">
            <RegionMapPreview v-if="!mapOpen" class="compact-map" :selected-codes="codes" :mode="coverage" readonly />
        </div>
    </div>
    <p v-else class="muted">Waiting for the server’s lobby settings.</p>
    <LobbySetupRulesDialog v-model:open="mapOpen" />
</template>
<script setup lang="ts">
import RegionFlags from "~/components/Lobby/Settings/RegionFlags.vue";
import RegionMapPreview from "~/components/Lobby/Settings/RegionMapPreview.vue";
const mapOpen = ref(false);
const mapPreview = ref(false);
const { conf, codes, coverage, region, artwork, modeLabel, rules } = useMatchSetup();
</script>
<style scoped>
.settings-display {
    display: flex;
    flex-direction: column;
    gap: clamp(0.5rem, 1.8dvh, 1rem);
    min-width: 0;
    container: setup / inline-size;
}
.configuration-header,
.configuration-tools,
.configuration-views {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}
.configuration-header {
    justify-content: space-between;
    border-bottom: 1px solid var(--gb-menu-border);
    padding-bottom: 0.4rem;
}
.configuration-header h2,
.configuration-tools .map-button,
.configuration-summary.preview-selected,
.display-mobile-rules {
    display: none;
}
.configuration-header h2,
.configuration-views button {
    font: 800 clamp(0.95rem, 3.25cqw, 1.125rem) / 1.15 var(--gb-font-display);
    letter-spacing: -0.035em;
}
.configuration-views {
    gap: 1.35rem;
}
.configuration-views button {
    display: inline-flex;
    position: relative;
    min-height: 44px;
    align-items: center;
    gap: 0.4rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--gb-muted);
    outline-offset: -2px;
}
.configuration-views button::after {
    content: "";
    position: absolute;
    inset: auto 0 calc(-0.4rem - 1px);
    height: 3px;
    border-radius: 999px;
    transform: scaleX(0);
    background: var(--gb-accent);
}
.configuration-views button[aria-pressed="true"]::after {
    transform: scaleX(1);
}
.configuration-views button:is([aria-pressed="true"], :hover) {
    color: var(--gb-text);
}
.configuration-views button[aria-pressed="true"] .ui-icon,
.settings-summary dt .ui-icon {
    color: var(--gb-accent);
}
.configuration-tools :deep(.btn) {
    min-height: 44px;
    min-width: 44px;
    padding: 0.4rem 1rem;
    border-radius: 999px;
    gap: 0.4rem;
    font-size: 0.875rem;
    font-weight: 750;
    letter-spacing: -0.02em;
    outline-offset: -3px;
    white-space: nowrap;
}
.configuration-tools :deep(.ui-icon) {
    width: 1.1rem;
    height: 1.1rem;
}
.configuration-summary,
.configuration-map {
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
    gap: clamp(0.7rem, min(3cqw, 2dvh), 1.125rem);
}
.configuration-map .compact-map {
    flex: 1;
    min-height: 0;
}
.configuration-map :deep(.map-stage) {
    contain: size;
    height: 100%;
    min-height: 9rem;
}
.preview-info {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    background: transparent;
    color: var(--gb-muted);
    cursor: pointer;
}
.preview-info:hover {
    color: var(--gb-accent);
}
.region-summary {
    display: flex;
    align-items: center;
    flex: 1 0 auto;
    gap: 0.75rem;
    min-height: 4.5rem;
    padding: 0.4rem clamp(0.875rem, 4cqw, 1.5rem);
    border: 1px solid var(--gb-menu-border);
    border-radius: 1rem;
    background:
        linear-gradient(90deg, #020b19f2, #03101fd9 34%, transparent 85%) no-repeat border-box,
        var(--region-art, url("/images/orbit-day.webp")) center 52% / cover no-repeat border-box;
}
.region-copy {
    min-width: 0;
    text-shadow: 0 2px 6px #000b;
}
.region-copy strong {
    display: block;
    overflow: hidden;
    font: 825 clamp(1.25rem, 5cqw, 1.8rem) / 1.15 var(--gb-font-display);
    letter-spacing: -0.04em;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.region-copy p {
    margin-top: 0.2rem;
    color: var(--gb-muted);
    font-size: 0.875rem;
    font-weight: 650;
}
.settings-summary {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin: 0;
    text-align: center;
}
.settings-summary > div + div {
    border-left: 1px solid var(--gb-menu-border);
}
.settings-summary dt {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    color: var(--gb-muted);
    font-size: clamp(0.75rem, 2.45cqw, 0.875rem);
    font-weight: 650;
    line-height: 1.3;
}
.settings-summary dt .ui-icon {
    width: 1.2em;
    height: 1.2em;
}
.settings-summary dd {
    margin: 0.25rem 0 0;
    font: 800 clamp(1.25rem, 4.5cqw, 1.625rem) / 1.25 var(--gb-font-display);
    letter-spacing: -0.035em;
    font-variant-numeric: tabular-nums;
}
.settings-summary dd small {
    margin-left: 0.06em;
    font-size: 0.75em;
}
/* A wide panel on a short phone also needs the compact map dialog. */
@container setup (max-width: 480px) or (min-width: 130dvh) {
    .configuration-header {
        padding-bottom: 0;
        border: 0;
    }
    .configuration-views,
    .preview-info,
    .configuration-map,
    .per-round {
        display: none;
    }
    .configuration-header h2,
    .configuration-tools .map-button {
        display: inline-flex;
    }
    .configuration-tools :deep(.btn) {
        padding-inline: 0.65rem;
        gap: 0.3rem;
        font-size: 0.8rem;
    }
    .configuration-tools :deep(.ui-icon) {
        width: 1rem;
        height: 1rem;
    }
    .configuration-summary,
    .configuration-summary.preview-selected {
        display: flex;
        gap: clamp(0.4rem, 1dvh, 0.75rem);
    }
    .region-summary {
        min-height: 3.125rem;
        padding: 0.4rem 0.75rem;
        border-radius: 0.75rem;
    }
    .region-copy strong {
        font-size: clamp(1rem, 4.8cqw, 1.25rem);
    }
    .region-copy p {
        margin-top: 0.08rem;
        font-size: 0.75rem;
        line-height: 1.2;
    }
    .settings-summary dt {
        font-size: clamp(0.68rem, 3.65cqw, 0.8rem);
    }
    .settings-summary dd {
        margin-top: 0.15rem;
        font-size: 1.125rem;
    }
    .display-mobile-rules {
        display: block;
        text-align: center;
        color: var(--gb-muted);
        font-size: 0.72rem;
        font-weight: 680;
    }
}
@container setup (max-width: 415px) {
    .configuration-tools :deep(.edit-suffix),
    .map-suffix {
        display: none;
    }
}
@container setup (max-width: 300px) {
    .configuration-tools :deep(.ui-icon),
    .settings-summary dt .ui-icon {
        display: none;
    }
}
@media screen(phone-landscape) {
    .settings-display {
        gap: 0.25rem;
    }
    .display-mobile-rules {
        display: none;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .configuration-views button {
        transition: color 160ms;
    }
    .configuration-views button::after {
        transition: transform 190ms ease-out;
    }
    .configuration-summary,
    .configuration-map {
        animation: setup-reveal 190ms ease-out;
    }
}
@keyframes setup-reveal {
    from {
        opacity: 0.2;
        translate: 0 0.35rem;
    }
}
</style>
