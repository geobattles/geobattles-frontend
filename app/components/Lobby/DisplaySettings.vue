<template>
    <div v-if="conf && compact" class="settings-compact">
        <div class="compact-settings-head">
            <span class="compact-region">
                <span class="compact-emblem" :class="{ 'flag-emblem': selectedCodes.length === 1 }" aria-hidden="true">
                    <span v-if="selectedCodes.length === 1" class="flag" :style="{ backgroundPosition: getFlagBackgroundPosition(selectedCodes[0]!) }" />
                    <UiIcon v-else name="globe" />
                </span>
                <span class="compact-region-text">
                    <strong :title="selectedRegion">{{ selectedRegion }}</strong>
                    <span class="compact-meta">{{ conf.mode === 1 ? "Battle Royale" : "Country Battle" }}</span>
                </span>
            </span>
            <div class="compact-settings-tools">
                <button class="compact-tool-btn" type="button" aria-label="Map and rules" title="Map and rules" @click="mapOpen = true">
                    <UiIcon name="map" /><span class="compact-tool-label">Rules</span>
                </button>
                <slot name="edit" />
            </div>
        </div>
        <dl class="compact-stats" aria-label="Next match settings">
            <div>
                <dt><UiIcon name="compass" />Rounds</dt>
                <dd>{{ conf.numRounds }}</dd>
            </div>
            <div>
                <dt><UiIcon name="clock" />Time</dt>
                <dd>{{ conf.roundTime }}<small>s</small></dd>
            </div>
            <div>
                <dt><UiIcon name="pin" />Guesses</dt>
                <dd>{{ conf.numAttempt }}</dd>
            </div>
        </dl>
        <div v-if="activeRules.length" class="compact-rules" aria-label="Active game rules">
            <span v-for="rule in activeRules" :key="rule" class="compact-rule-chip">{{ rule }}</span>
        </div>
    </div>
    <div v-else-if="conf" class="settings-display">
        <div class="configuration-header">
            <h2>Game settings</h2>
            <div class="configuration-views" role="group" aria-label="Game configuration view">
                <button type="button" :aria-pressed="!mapPreview" @click="mapPreview = false">Game settings</button>
                <button type="button" :aria-pressed="mapPreview" @click="mapPreview = true"><UiIcon name="map" /> Map preview</button>
            </div>
            <div class="configuration-tools">
                <button class="btn btn-secondary map-button" type="button" aria-label="Map &amp; rules" aria-haspopup="dialog" @click="mapOpen = true">
                    <UiIcon name="map" /> <span>Map<span class="map-suffix"> &amp; rules</span></span>
                </button>
                <slot name="edit" />
            </div>
        </div>
        <div class="configuration-summary" :class="{ 'preview-selected': mapPreview }">
            <div class="region-summary" :style="scenicArtwork ? { '--region-art': `url(${scenicArtwork})` } : undefined">
                <RegionFlags v-if="overviewMode !== 'world' && !scenicArtwork" :codes="selectedCodes" />
                <div class="region-copy">
                    <strong :title="selectedRegion">{{ selectedRegion }}</strong>
                    <p>{{ conf.mode === 1 ? "Battle Royale" : "Country Battle (unfinished)" }}</p>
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
            <p v-if="activeRules.length" class="display-mobile-rules">{{ activeRules.join(" · ") }}</p>
        </div>
        <div v-if="mapPreview" class="configuration-map">
            <RegionMap v-if="catalog && !mapOpen" class="compact-map" :catalog="catalog" :selected-codes="selectedCodes" :mode="overviewMode" readonly />
            <p v-else-if="!catalog" class="field-help">Map preview is unavailable.</p>
            <button class="btn btn-secondary" type="button" aria-haspopup="dialog" @click="mapOpen = true">Map and rules</button>
        </div>
    </div>
    <p v-else class="muted">Waiting for the server’s lobby settings.</p>

    <UiDialog
        v-if="conf"
        v-model:open="mapOpen"
        :title="compact ? 'Map & Rules' : 'Map & rules'"
        :eyebrow="`${selectedRegion} · ${conf.mode === 1 ? 'Battle Royale' : 'Country Battle'}`"
        class="lobby-map-dialog setup-rules"
    >
        <div v-if="mapOpen" class="rules-dialog-body">
            <div class="rules-map-col">
                <RegionMap v-if="catalog" class="region-overview" :catalog="catalog" :selected-codes="selectedCodes" :mode="overviewMode" readonly />
                <dl class="rules-quick-stats" aria-label="Match setup">
                    <div>
                        <dt><UiIcon name="compass" />Rounds</dt>
                        <dd>{{ conf.numRounds }}</dd>
                    </div>
                    <div>
                        <dt><UiIcon name="clock" />Time</dt>
                        <dd>{{ conf.roundTime }}<small>s</small></dd>
                    </div>
                    <div>
                        <dt><UiIcon name="pin" />Guesses</dt>
                        <dd>{{ conf.numAttempt }}</dd>
                    </div>
                </dl>
            </div>

            <div class="rules-details-col">
                <dl class="rule-grid" aria-label="Game rules">
                    <div>
                        <dt>Max players</dt>
                        <dd class="rule-value">{{ conf.maxPlayers }}</dd>
                    </div>
                    <div v-if="conf.mode === 1">
                        <dt>Scoring</dt>
                        <dd class="rule-value">{{ conf.scoringMode === "auto" ? "Adaptive" : `Manual · ${conf.scoreFactor}` }}</dd>
                    </div>
                    <div>
                        <dt>Dynamic lives</dt>
                        <dd>
                            <span class="rule-pill" :class="{ 'is-on': conf.dynLives }">{{ conf.dynLives ? "On" : "Off" }}</span>
                        </dd>
                    </div>
                    <div>
                        <dt>Placement bonus</dt>
                        <dd>
                            <span class="rule-pill" :class="{ 'is-on': conf.placeBonus }">{{ conf.placeBonus ? "On" : "Off" }}</span>
                        </dd>
                    </div>
                    <div>
                        <dt>Double score</dt>
                        <dd>
                            <span class="rule-pill" :class="{ 'is-on': conf.powerups?.[0] }">{{ conf.powerups?.[0] ? "On" : "Off" }}</span>
                        </dd>
                    </div>
                    <div>
                        <dt>Duel</dt>
                        <dd>
                            <span class="rule-pill" :class="{ 'is-on': conf.powerups?.[1] }">{{ conf.powerups?.[1] ? "On" : "Off" }}</span>
                        </dd>
                    </div>
                </dl>

                <p v-if="conf.powerups?.[0] || conf.powerups?.[1]" class="rules-note">
                    Each enabled powerup is usable once per match between rounds. Double Score doubles base points; Duel stakes 1,000 points.
                </p>

                <details v-if="selectedCodes.length > 1" class="rules-accordion">
                    <summary>
                        <span class="accordion-title"><UiIcon name="globe" />Included countries</span>
                        <span class="accordion-meta">
                            <span class="accordion-count">{{ selectedCodes.length }}</span>
                            <UiIcon name="chevron-up" class="accordion-chevron" />
                        </span>
                    </summary>
                    <div class="country-preview" tabindex="0" role="region" aria-label="Selected countries">
                        <span v-for="code in selectedCodes" :key="code" class="country-chip"
                            ><span class="flag" :style="{ backgroundPosition: getFlagBackgroundPosition(code) }" aria-hidden="true" />{{
                                countryDisplayName(code, flags.get(code)?.name)
                            }}</span
                        >
                    </div>
                </details>
            </div>
        </div>
    </UiDialog>
</template>
<script setup lang="ts">
import RegionMap from "./Settings/RegionMap.vue";
import RegionFlags from "./Settings/RegionFlags.vue";
import { regionLabel, sameCountries } from "~/utils/regionScoring";
import type { RegionPickerMode } from "~/types/regions";
import { countryDisplayName } from "~/utils/countryDisplayName";
import { continentArtwork } from "~/utils/regionArtwork";
const props = defineProps<{ compact?: boolean }>();
const mapOpen = ref(false);
const mapPreview = ref(false);
const lobby = useLobbyStore();
const conf = computed(() => lobby.lobbySettings?.conf);
const activeRules = computed(() => {
    const c = conf.value;
    if (!c) return [];
    const rules: string[] = [];
    if (c.dynLives) rules.push("Dyn. lives");
    if (c.placeBonus) rules.push("Bonus");
    if (c.powerups?.[0]) rules.push(props.compact ? "×2" : "Double score");
    if (c.powerups?.[1]) rules.push("Duel");
    return rules;
});
const countries = useCountryList();
const catalog = useCountryCatalog();
const flags = useCountriesFlagMap();
const { getFlagBackgroundPosition } = useCountryActions();
const { fetchCountryCatalog } = useRegionActions();
const selectedCodes = computed(() => [...new Set(conf.value?.ccList.length ? conf.value.ccList : (catalog.value?.countries.map((country) => country.code) ?? countries.value))]);
const scenicArtwork = computed(() => {
    if (overviewMode.value !== "custom") return undefined;
    const continent = catalog.value?.continents.find((region) => sameCountries(selectedCodes.value, region.codes));
    return continent ? continentArtwork[continent.id] : undefined;
});
const overviewMode = computed<RegionPickerMode>(() => {
    if (
        !conf.value?.ccList.length ||
        (catalog.value &&
            sameCountries(
                selectedCodes.value,
                catalog.value.countries.map((country) => country.code)
            ))
    )
        return "world";
    return selectedCodes.value.length === 1 ? "country" : "custom";
});
const selectedRegion = computed(() => {
    const codes = conf.value?.ccList ?? [];
    if (codes.length === 1) return countryDisplayName(codes[0]!, flags.value.get(codes[0]!)?.name);
    return regionLabel(codes, catalog.value);
});
onMounted(() => {
    void fetchCountryCatalog().catch(() => {
        /* Existing settings remain readable while the catalog is unavailable. */
    });
});
</script>
<style scoped>
.settings-compact {
    container: rematch-settings / inline-size;
    display: grid;
    gap: clamp(0.35rem, 0.9dvh, 0.7rem);
    min-width: 0;
}
.compact-settings-head,
.compact-settings-tools,
.compact-region,
.compact-tool-btn {
    display: flex;
    align-items: center;
    gap: 0.45rem;
}
.compact-region {
    flex: 1;
    min-width: 0;
    gap: 0.6rem;
}
.compact-emblem {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 2rem;
    block-size: 2rem;
    color: var(--gb-accent);
    font-size: 1.45rem;
}
.compact-emblem .flag {
    border-radius: 0.32rem;
}
.compact-region-text {
    display: grid;
    min-width: 0;
    line-height: 1.25;
}
.compact-region-text strong,
.compact-meta {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.compact-region-text strong {
    color: var(--gb-text);
    font-size: 1.03rem;
    letter-spacing: -0.035em;
    font-weight: 810;
}
.compact-meta {
    color: var(--gb-muted);
    font-size: 0.77rem;
    font-weight: 600;
}
.compact-tool-btn {
    justify-content: center;
    min-inline-size: 44px;
    min-block-size: 44px;
    padding: 0.22rem 0.7rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    font-size: 0.78rem;
    font-weight: 720;
}
.compact-tool-btn:hover {
    border-color: var(--gb-text);
    background: var(--gb-raised);
}
.compact-stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin: 0;
    padding-block-start: 0.3rem;
}
.compact-stats > div,
.compact-stats dt {
    display: flex;
    align-items: center;
    gap: 0.33rem;
    line-height: 1.15;
}
.compact-stats > div {
    justify-content: center;
}
.compact-stats > div + div {
    border-inline-start: 1px solid var(--gb-menu-border);
}
.compact-stats dt {
    color: var(--gb-muted);
    font-size: 0.81rem;
    font-weight: 620;
}
.compact-stats .ui-icon {
    color: var(--gb-accent);
}
.compact-stats dd {
    margin: 0;
    color: var(--gb-text);
    font-size: 0.98rem;
    font-weight: 810;
    font-variant-numeric: tabular-nums;
}
.compact-stats dd small {
    font-size: 0.82em;
}
.compact-rules {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.38rem;
    color: var(--gb-muted);
    font-size: 0.72rem;
    line-height: 1.18;
    font-weight: 610;
}
.compact-rule-chip + .compact-rule-chip::before {
    margin-inline-end: 0.38rem;
    content: "·";
}
@container rematch-settings (max-width: 415px) {
    .compact-region-text strong {
        font-size: 0.9rem;
    }
    .compact-meta {
        font-size: 0.695rem;
    }
    .compact-stats {
        padding-top: 0.1rem;
    }
    .compact-stats dt {
        font-size: 0.69rem;
    }
    .compact-stats .ui-icon {
        display: none;
    }
    .compact-stats dd {
        font-size: 0.86rem;
    }
}
@container rematch-settings (max-width: 329px) {
    .compact-tool-btn .ui-icon,
    .compact-emblem:not(.flag-emblem) {
        display: none;
    }
    .compact-region,
    .compact-settings-tools {
        gap: 0.3rem;
    }
    .compact-tool-btn {
        padding-inline: 0.55rem;
    }
    .compact-stats > div {
        gap: 0.28rem;
    }
    .compact-stats dt,
    .compact-rules {
        font-size: 0.66rem;
    }
}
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
.configuration-tools :deep(.btn),
.configuration-map > button {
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
.configuration-map {
    align-items: center;
}
.configuration-map .compact-map {
    flex: 1 1 5rem;
    min-height: 5rem;
    width: 100%;
    margin: 0;
}
.configuration-map :deep(.map-stage) {
    height: 100%;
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
.flag-emblem {
    border: 1px solid #b5efd08c;
    background: linear-gradient(145deg, #3b8b69, #103f39 62%, #052723);
    box-shadow:
        inset 0 1px #e0ffe64d,
        0 3px 9px #031d1c88;
}
.flag-emblem .flag {
    border-radius: 5px;
    box-shadow:
        0 0 0 1px #e6fff766,
        0 3px 6px #001f1eaa,
        inset 0 1px #ffffff66;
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
@media (orientation: landscape) and (max-height: 540px) {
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
.lobby-map-dialog[open] {
    width: min(36rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    border-color: #6fb6949c;
    border-radius: 1.35rem;
    background:
        url("/images/atlas-relief.svg") center bottom / 30rem auto no-repeat,
        linear-gradient(155deg, #0b332af5, #05201bf8);
    box-shadow:
        0 1.4rem 4.2rem #00130fc7,
        inset 0 1px #e2ffd024;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
}
.lobby-map-dialog::backdrop {
    background: #021714b8;
    backdrop-filter: blur(3px);
}
.lobby-map-dialog :deep(.ui-dialog-inner) {
    padding: clamp(0.95rem, 3.5vw, 1.4rem);
}
.lobby-map-dialog :deep(.ui-dialog-header) {
    align-items: center;
    margin-bottom: 0.85rem;
}
.lobby-map-dialog :deep(.ui-dialog-header .eyebrow) {
    margin-block-end: 0.22rem;
    color: #d8fda8;
}
.lobby-map-dialog :deep(.ui-dialog-header h2) {
    font: italic 900 clamp(1.35rem, 4.8vw, 1.85rem) / 1.08 var(--gb-font-display);
    letter-spacing: -0.035em;
}
.lobby-map-dialog :deep(.ui-dialog-header button) {
    border-radius: 50%;
    background: #a4ecd316;
}
.lobby-map-dialog :deep(.ui-dialog-header button:hover) {
    background: #a4ecd328;
}
.rules-dialog-body {
    display: grid;
    gap: 0.8rem;
}
.rules-map-col,
.rules-details-col {
    display: grid;
    gap: 0.65rem;
    min-width: 0;
    align-content: start;
}
.region-overview {
    margin: 0;
}
.region-overview :deep(.map-stage) {
    height: clamp(132px, 24dvh, 210px);
    border: 1px solid #8ddbaf4a;
    border-radius: 0.9rem;
    overflow: hidden;
    box-shadow:
        inset 0 1px #e2ffd01a,
        0 6px 18px #00140f55;
}
.region-overview :deep(.map-stage::before),
.region-overview :deep(.map-stage::after) {
    display: none;
}
.rules-quick-stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.42rem;
    margin: 0;
}
.rules-quick-stats > div {
    padding: 0.46rem 0.6rem;
    border: 1px solid #9be0a532;
    border-radius: 0.78rem;
    background: #06241ed4;
    text-align: center;
}
.rules-quick-stats dt {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    color: #b5d2c2;
    font-size: 0.68rem;
    font-weight: 680;
}
.rules-quick-stats dt .ui-icon {
    color: #b8f695;
    width: 0.88rem;
    height: 0.88rem;
}
.rules-quick-stats dd {
    margin: 0.14rem 0 0;
    color: #f4fbf3;
    font: italic 850 1.08rem / 1.1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
}
.rules-quick-stats dd small {
    font-size: 0.72em;
    font-style: normal;
    opacity: 0.8;
}
.rule-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.38rem;
    margin: 0;
}
.rule-grid > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    min-width: 0;
    padding: 0.44rem 0.62rem;
    border: 1px solid #9be0a52b;
    border-radius: 0.72rem;
    background: #06241ecc;
}
.rule-grid dt {
    color: #c2dccd;
    font-size: 0.74rem;
    font-weight: 650;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.rule-grid dd {
    margin: 0;
    flex: none;
}
.rule-value {
    color: #f1faf2;
    font-size: 0.76rem;
    font-weight: 780;
    font-variant-numeric: tabular-nums;
}
.rule-pill {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.46rem;
    border: 1px solid #8fb6a236;
    border-radius: 999px;
    background: #14332a88;
    color: #9bb8aa;
    font-size: 0.68rem;
    font-weight: 760;
    line-height: 1.3;
}
.rule-pill.is-on {
    border-color: #70d9af66;
    background: #70d9af24;
    color: #a4f5cf;
}
.rules-note {
    color: #a9c7b7;
    font-size: 0.74rem;
    line-height: 1.42;
}
.rules-accordion {
    border: 1px solid #9be0a538;
    border-radius: 0.85rem;
    background: #06241ecc;
    overflow: hidden;
}
.rules-accordion > summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-height: 44px;
    padding: 0.45rem 0.72rem;
    color: #e6f6e9;
    font-size: 0.8rem;
    font-weight: 750;
    cursor: pointer;
    list-style: none;
}
.rules-accordion > summary::-webkit-details-marker {
    display: none;
}
.rules-accordion > summary:hover {
    background: #ffffff0a;
}
.accordion-title {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
}
.accordion-title .ui-icon {
    color: #b8f695;
}
.accordion-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.42rem;
}
.accordion-count {
    padding: 0.1rem 0.48rem;
    border-radius: 999px;
    background: #b6efa320;
    color: #d8fda8;
    font: 760 0.7rem / 1.3 var(--gb-font-mono);
    font-variant-numeric: tabular-nums;
}
.accordion-chevron {
    width: 0.82rem;
    height: 0.82rem;
    color: #b6efa3;
    transition: rotate 160ms ease;
}
.rules-accordion:not([open]) .accordion-chevron {
    rotate: 180deg;
}
.country-preview {
    display: flex;
    gap: 0.34rem;
    flex-wrap: wrap;
    max-height: 155px;
    overflow: auto;
    padding: 0.45rem 0.65rem 0.65rem;
    border-top: 1px solid #9be0a524;
    scrollbar-width: thin;
}
.country-chip {
    display: inline-flex;
    gap: 0.34rem;
    align-items: center;
    font-size: 0.7rem;
    font-weight: 640;
    padding: 0.18rem 0.5rem 0.18rem 0.28rem;
    border: 1px solid #8ddbaf38;
    border-radius: 999px;
    background: #0b3128d8;
    color: #e3f4e8;
}
.country-chip .flag {
    margin: -4.5px -6px;
    border-radius: 3px;
    transform: scale(0.625);
    transform-origin: center;
}
.flag {
    width: 32px;
    height: 24px;
    display: inline-block;
    background-image: url("/images/flags32.webp");
    flex: none;
}
@media (orientation: landscape) and (max-height: 520px) and (min-width: 560px) {
    .lobby-map-dialog[open] {
        width: min(46rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    }
    .rules-dialog-body {
        grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
        align-items: start;
    }
}
@media (max-width: 340px) {
    .rule-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}

/* Waiting room and rematch share the rules dialog. */
.setup-rules :deep(.ui-dialog-header h2) {
    font-weight: 820;
    font-style: normal;
    letter-spacing: -0.045em;
}
.setup-rules :deep(.ui-dialog-header .eyebrow) {
    color: var(--gb-muted);
    font: 650 0.875rem / 1.35 var(--gb-font-display);
    letter-spacing: 0;
    text-transform: none;
}
.setup-rules :deep(.ui-dialog-header button) {
    background: var(--gb-menu-panel);
    border-color: var(--gb-menu-border);
}
.setup-rules :deep(.ui-dialog-header button:hover) {
    background: var(--gb-raised);
}
.setup-rules :deep(.map-stage),
.configuration-map :deep(.map-stage) {
    background: #04101e;
    border-color: var(--gb-menu-border);
    border-radius: 0.875rem;
    box-shadow: none;
}
.configuration-map :deep(.map-stage::before),
.configuration-map :deep(.map-stage::after) {
    display: none;
}
.setup-rules :deep(.map-backdrop),
.configuration-map :deep(.map-backdrop) {
    fill: var(--gb-raised);
}
.setup-rules :deep(.map-country path),
.configuration-map :deep(.map-country path) {
    fill: var(--gb-line);
    stroke: var(--gb-surface);
}
.setup-rules :deep(.map-country.is-selected path),
.configuration-map :deep(.map-country.is-selected path) {
    fill: var(--gb-accent);
    stroke: var(--gb-on-accent);
}
.setup-rules .rules-quick-stats > div,
.setup-rules .rule-grid > div {
    background: none;
    border: 0;
    border-radius: 0;
    padding: 0.4rem 0;
}
.setup-rules .rules-quick-stats > div + div {
    border-left: 1px solid var(--gb-menu-border);
}
.setup-rules .rules-quick-stats dt {
    color: var(--gb-muted);
    font-size: 0.75rem;
}
.setup-rules .rules-quick-stats dd {
    font-style: normal;
    color: var(--gb-text);
}
.setup-rules .rule-grid {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
    gap: 0 1.25rem;
}
.setup-rules .rule-grid > div {
    border-top: 1px solid var(--gb-menu-border);
}
.setup-rules .rule-grid dt,
.setup-rules .rules-note {
    color: var(--gb-muted);
    font-size: 0.8125rem;
    white-space: normal;
}
.setup-rules .rule-value,
.setup-rules .rules-accordion summary {
    color: var(--gb-text);
    font-size: 0.875rem;
}
.setup-rules .rule-pill,
.setup-rules .rules-accordion,
.setup-rules .country-chip {
    color: var(--gb-muted);
    background: #04101e;
    border-color: var(--gb-menu-border);
}
.setup-rules .rule-pill.is-on,
.setup-rules .accordion-count {
    background: #bcfb6414;
    color: var(--gb-accent);
}
.setup-rules .ui-icon {
    color: var(--gb-accent);
}
.setup-rules .rules-accordion summary,
.setup-rules .country-preview {
    outline-offset: -3px;
}
.setup-rules .country-preview {
    border-color: var(--gb-menu-border);
}
</style>
