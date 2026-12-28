<template>
    <UiDialog v-if="conf" v-model:open="open" title="Map &amp; rules" :eyebrow="`${region} · ${modeLabel}`" class="lobby-map-dialog setup-rules">
        <div v-if="open" class="rules-dialog-body">
            <div class="rules-map-col">
                <RegionMapPreview class="region-overview" :selected-codes="codes" :mode="coverage" readonly />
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

                <details v-if="codes.length > 1" class="rules-accordion">
                    <summary>
                        <span class="accordion-title"><UiIcon name="globe" />Included countries</span>
                        <span class="accordion-meta">
                            <span class="accordion-count">{{ codes.length }}</span>
                            <UiIcon name="chevron-up" class="accordion-chevron" />
                        </span>
                    </summary>
                    <div class="country-preview" tabindex="0" role="region" aria-label="Selected countries">
                        <span v-for="code in codes" :key="code" class="country-chip"
                            ><span class="flag" :style="{ backgroundPosition: getFlagBackgroundPosition(code) }" aria-hidden="true" />{{
                                countryDisplayName(code, getFlag(code)?.name)
                            }}</span
                        >
                    </div>
                </details>
            </div>
        </div>
    </UiDialog>
</template>
<script setup lang="ts">
import RegionMapPreview from "~/components/Lobby/Settings/RegionMapPreview.vue";
import { countryDisplayName } from "~/utils/countryDisplayName";
const open = defineModel<boolean>("open", { required: true });
const { conf, codes, coverage, region, modeLabel } = useMatchSetup();
const { getFlag, getFlagBackgroundPosition } = useCountryFlags();
</script>
<style scoped>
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
    container: region-preview / inline-size;
    margin: 0;
}
.region-overview :deep(.map-stage) {
    height: clamp(140px, 50cqw, 280px);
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
@media screen(phone-landscape) {
    .lobby-map-dialog :deep(.ui-dialog-inner) {
        padding-block: 0.65rem;
    }
    .lobby-map-dialog :deep(.ui-dialog-header) {
        margin-bottom: 0.4rem;
    }
    .lobby-map-dialog :deep(.ui-dialog-header .eyebrow) {
        font-size: 0.75rem;
        margin: 0;
    }
    .lobby-map-dialog :deep(.ui-dialog-header h2) {
        font-size: 1.25rem;
    }
    .rules-map-col {
        gap: 0.25rem;
    }
    .region-overview :deep(.map-stage) {
        height: clamp(110px, 38dvh, 220px);
    }
}
</style>
