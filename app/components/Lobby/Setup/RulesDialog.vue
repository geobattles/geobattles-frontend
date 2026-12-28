<template>
    <UiDialog v-if="conf" v-model:open="open" title="Map &amp; rules" :eyebrow="`${region} · ${modeLabel}`" class="rules-dialog">
        <div v-if="open" class="rules-body">
            <div class="rules-column">
                <RegionMapPreview class="region-overview" :selected-codes="codes" :mode="coverage" readonly />
                <dl class="match-stats" aria-label="Match setup">
                    <div v-for="stat in stats" :key="stat.label">
                        <dt><UiIcon :name="stat.icon" />{{ stat.label }}</dt>
                        <dd>
                            {{ stat.value }}<small v-if="stat.unit">{{ stat.unit }}</small>
                        </dd>
                    </div>
                </dl>
            </div>

            <div class="rules-column rules-details">
                <dl class="rule-grid" aria-label="Game rules">
                    <div v-for="rule in rules" :key="rule.label">
                        <dt>{{ rule.label }}</dt>
                        <dd v-if="typeof rule.value === 'boolean'">
                            <span class="rule-pill" :class="{ 'is-on': rule.value }">{{ rule.value ? "On" : "Off" }}</span>
                        </dd>
                        <dd v-else class="rule-value">{{ rule.value }}</dd>
                    </div>
                </dl>

                <p v-if="conf.powerups?.[0] || conf.powerups?.[1]" class="rules-note">
                    Each enabled powerup is usable once per match between rounds. Double Score doubles base points; Duel stakes 1,000 points.
                </p>

                <details v-if="codes.length > 1" class="included-countries">
                    <summary>
                        <span class="included-title"><UiIcon name="globe" />Included countries</span>
                        <span class="included-meta">
                            <span class="included-count">{{ codes.length }}</span>
                            <UiIcon name="chevron-up" class="included-chevron" />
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
const stats = computed<{ icon: string; label: string; value?: number; unit?: string }[]>(() => [
    { icon: "compass", label: "Rounds", value: conf.value?.numRounds },
    { icon: "clock", label: "Time", value: conf.value?.roundTime, unit: "s" },
    { icon: "pin", label: "Guesses", value: conf.value?.numAttempt },
]);
const rules = computed<{ label: string; value: string | number | boolean }[]>(() => {
    if (!conf.value) return [];
    const { mode, maxPlayers, scoringMode, scoreFactor, dynLives, placeBonus, powerups } = conf.value;
    return [
        { label: "Max players", value: maxPlayers },
        ...(mode === 1 ? [{ label: "Scoring", value: scoringMode === "auto" ? "Adaptive" : `Manual · ${scoreFactor}` }] : []),
        { label: "Dynamic lives", value: !!dynLives },
        { label: "Placement bonus", value: !!placeBonus },
        { label: "Double score", value: !!powerups?.[0] },
        { label: "Duel", value: !!powerups?.[1] },
    ];
});
</script>
<style scoped>
.rules-dialog[open] {
    width: min(36rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
}
.rules-dialog :deep(.ui-dialog-inner) {
    padding: clamp(0.95rem, 3.5vw, 1.4rem);
}
.rules-dialog :deep(.ui-dialog-header) {
    align-items: center;
    margin-bottom: 0.85rem;
}
.rules-dialog :deep(.ui-dialog-header .eyebrow) {
    margin-block-end: 0.22rem;
    color: var(--gb-muted);
    font: 650 0.875rem / 1.35 var(--gb-font-display);
    letter-spacing: 0;
    text-transform: none;
}
.rules-dialog :deep(.ui-dialog-header h2) {
    font: 820 clamp(1.35rem, 4.8vw, 1.85rem) / 1.08 var(--gb-font-display);
    letter-spacing: -0.045em;
}
.rules-dialog :deep(.ui-dialog-header button) {
    border-color: var(--gb-menu-border);
    border-radius: 50%;
    background: var(--gb-menu-panel);
}
.rules-dialog :deep(.ui-dialog-header button:hover) {
    background: var(--gb-raised);
}
.rules-body {
    display: grid;
    gap: 0.8rem;
}
.rules-column {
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
.match-stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.42rem;
    margin: 0;
}
.match-stats > div {
    padding-block: 0.4rem;
    text-align: center;
}
.match-stats > div + div {
    border-left: 1px solid var(--gb-menu-border);
}
.match-stats dt {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    color: var(--gb-muted);
    font-size: 0.75rem;
    font-weight: 680;
}
.match-stats dt .ui-icon {
    color: var(--gb-accent);
    width: 0.88rem;
    height: 0.88rem;
}
.match-stats dd {
    margin: 0.14rem 0 0;
    font: 850 1.08rem / 1.1 var(--gb-font-display);
    font-variant-numeric: tabular-nums;
}
.match-stats dd small {
    font-size: 0.72em;
    opacity: 0.8;
}
.rule-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
    gap: 0 1.25rem;
    margin: 0;
}
.rule-grid > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    min-width: 0;
    padding-block: 0.4rem;
    border-top: 1px solid var(--gb-menu-border);
}
.rule-grid dt {
    color: var(--gb-muted);
    font-size: 0.8125rem;
    font-weight: 650;
}
.rule-grid dd {
    margin: 0;
    flex: none;
}
.rule-value {
    font-size: 0.875rem;
    font-weight: 780;
    font-variant-numeric: tabular-nums;
}
.rule-pill {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.46rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: #04101e;
    color: var(--gb-muted);
    font-size: 0.68rem;
    font-weight: 760;
    line-height: 1.3;
}
.rule-pill.is-on {
    background: #bcfb6414;
    color: var(--gb-accent);
}
.rules-note {
    color: var(--gb-muted);
    font-size: 0.8125rem;
    line-height: 1.42;
}
.included-countries {
    border: 1px solid var(--gb-menu-border);
    border-radius: 0.85rem;
    background: #04101e;
    overflow: hidden;
}
.included-countries > summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-height: 44px;
    padding: 0.45rem 0.72rem;
    outline-offset: -3px;
    font-size: 0.875rem;
    font-weight: 750;
    cursor: pointer;
    list-style: none;
}
.included-countries > summary::-webkit-details-marker {
    display: none;
}
.included-countries > summary:hover {
    background: #ffffff0a;
}
.included-title,
.included-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
}
.included-title .ui-icon,
.included-chevron {
    color: var(--gb-accent);
}
.included-count {
    padding: 0.1rem 0.48rem;
    border-radius: 999px;
    background: #bcfb6414;
    color: var(--gb-accent);
    font: 760 0.7rem / 1.3 var(--gb-font-mono);
}
.included-chevron {
    width: 0.82rem;
    height: 0.82rem;
    transition: rotate 160ms ease;
}
.included-countries:not([open]) .included-chevron {
    rotate: 180deg;
}
.country-preview {
    display: flex;
    gap: 0.34rem;
    flex-wrap: wrap;
    max-height: 155px;
    overflow: auto;
    padding: 0.45rem 0.65rem 0.65rem;
    border-top: 1px solid var(--gb-menu-border);
    outline-offset: -3px;
    scrollbar-width: thin;
}
.country-chip {
    display: inline-flex;
    gap: 0.34rem;
    align-items: center;
    font-size: 0.7rem;
    font-weight: 640;
    padding: 0.18rem 0.5rem 0.18rem 0.28rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    color: var(--gb-muted);
}
.flag {
    flex: none;
    width: 32px;
    height: 24px;
    margin: -4.5px -6px;
    border-radius: 3px;
    background-image: url("/images/flags32.webp");
    transform: scale(0.625);
}
@media (orientation: landscape) and (max-height: 520px) and (min-width: 560px) {
    .rules-dialog[open] {
        width: min(46rem, calc(100% - var(--dialog-left) - var(--dialog-right)));
    }
    .rules-body {
        grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
        align-items: start;
    }
}
@media screen(phone-landscape) {
    .rules-dialog :deep(.ui-dialog-inner) {
        padding-block: 0.65rem;
    }
    .rules-dialog :deep(.ui-dialog-header) {
        margin-bottom: 0.4rem;
    }
    .rules-dialog :deep(.ui-dialog-header .eyebrow) {
        font-size: 0.75rem;
        margin: 0;
    }
    .rules-dialog :deep(.ui-dialog-header h2) {
        font-size: 1.25rem;
    }
    .rules-column:not(.rules-details) {
        gap: 0.25rem;
    }
    .region-overview :deep(.map-stage) {
        height: clamp(110px, 38dvh, 220px);
    }
}
</style>
