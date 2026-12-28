<template>
    <div class="rematch-setup">
        <div v-if="conf" class="settings-compact" :style="artwork ? { '--region-art': `url(${artwork})` } : undefined">
            <div class="compact-settings-head">
                <span class="compact-region">
                    <RegionFlags v-if="coverage !== 'world' && !artwork" :codes="codes" />
                    <span class="compact-region-text">
                        <strong :title="region">{{ region }}</strong>
                        <span class="compact-meta">{{ modeLabel }}</span>
                    </span>
                </span>
                <div class="compact-settings-tools">
                    <button class="compact-tool-btn rules-btn" type="button" aria-label="Map and rules" title="Map and rules" @click="rulesOpen = true">
                        <UiIcon name="map" /><span>Rules</span>
                    </button>
                    <button
                        v-if="lobby.isPlayerAdmin()"
                        class="compact-tool-btn edit-btn"
                        type="button"
                        aria-label="Rematch settings"
                        title="Rematch settings"
                        :disabled="!socket.isConnected || !socket.isOnline || request.isStartPending"
                        @click="lobby.modifySettingsModal = true"
                    >
                        <UiIcon name="settings" /><span>Edit</span>
                    </button>
                </div>
            </div>
            <dl class="compact-stats" aria-label="Next match settings">
                <div v-for="stat in stats" :key="stat.label">
                    <dt><UiIcon :name="stat.icon" />{{ stat.label }}</dt>
                    <dd>
                        {{ stat.value }}<small v-if="stat.unit">{{ stat.unit }}</small>
                    </dd>
                </div>
            </dl>
            <div v-if="rules.length" class="compact-rules" aria-label="Active game rules">
                <span v-for="rule in rules" :key="rule" class="compact-rule-chip">{{ rule }}</span>
            </div>
        </div>
        <p v-else class="muted">Waiting for the server’s lobby settings.</p>
        <LobbySetupRulesDialog v-model:open="rulesOpen" />
    </div>
</template>
<script setup lang="ts">
import RegionFlags from "~/components/Lobby/Settings/RegionFlags.vue";
const lobby = useLobbyStore();
const socket = useWebSocketStore();
const request = useRequestState();
const rulesOpen = ref(false);
const { conf, codes, coverage, region, artwork, modeLabel, rules } = useMatchSetup({ shortRules: true });
const stats = computed<{ icon: string; label: string; value?: number; unit?: string }[]>(() => [
    { icon: "compass", label: "Rounds", value: conf.value?.numRounds },
    { icon: "clock", label: "Time", value: conf.value?.roundTime, unit: "s" },
    { icon: "pin", label: "Guesses", value: conf.value?.numAttempt },
]);
</script>
<style scoped>
.rematch-setup {
    display: grid;
    min-width: 0;
}
.muted {
    padding: var(--finish-padding);
}
.settings-compact {
    container: rematch-settings / inline-size;
    display: grid;
    align-content: center;
    gap: clamp(0.35rem, 0.9dvh, 0.7rem);
    min-width: 0;
    padding: var(--finish-padding);
    border-radius: var(--rematch-setup-radius, 0);
    background:
        linear-gradient(180deg, #020b191c, #030f1ec4 58%, #030e1ced) no-repeat border-box,
        linear-gradient(90deg, #020b19eb, #03101fc2 42%, #03101f2b 82%, #03101f4d) no-repeat border-box,
        var(--region-art, url("/images/orbit-day.webp")) center 52% / cover no-repeat border-box;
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
.compact-region-text {
    display: grid;
    min-width: 0;
    line-height: 1.25;
    text-shadow: 0 2px 6px #000b;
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
    color: #d6e4f0;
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
    backdrop-filter: blur(8px);
    color: var(--gb-text);
    font-size: 0.78rem;
    font-weight: 720;
}
.edit-btn {
    gap: 0.42rem;
    min-inline-size: 38px;
    min-block-size: 38px;
    line-height: 1.15;
}
.edit-btn:disabled {
    opacity: 0.55;
}
.compact-tool-btn:enabled:hover {
    border-color: var(--gb-text);
    background: var(--gb-raised);
}
.compact-stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin: 0;
    padding-block-start: 0.3rem;
    text-shadow: 0 1px 6px #010610cc;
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
    color: #d6e4f0;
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
    color: #d6e4f0;
    font-size: 0.72rem;
    line-height: 1.18;
    font-weight: 610;
    text-shadow: 0 1px 6px #010610cc;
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
    .rules-btn .ui-icon {
        display: none;
    }
    .compact-region,
    .compact-settings-tools {
        gap: 0.3rem;
    }
    .compact-region :deep(.region-flags > span + span) {
        margin-inline-start: -20px;
    }
    .rules-btn {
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
@media screen(stacked-finish) {
    .edit-btn {
        min-inline-size: 44px;
        min-block-size: 44px;
        padding-inline: 0.55rem;
        font-size: 0.76rem;
    }
}
@media (max-width: 700px) {
    .edit-btn {
        gap: 0.32rem;
        white-space: nowrap;
    }
}
/* One settings row: region and rules on the left, the two buttons on the right. */
@media screen(phone-portrait) {
    .settings-compact {
        grid-template-areas: "region region tools" "stats rules tools";
        grid-template-columns: auto minmax(0, 1fr) auto;
        gap: 0.1rem 0.5rem;
        padding-block: 0.3rem;
    }
    .settings-compact:has(.compact-rule-chip:nth-child(3)) {
        grid-template-areas: "region region tools" "stats stats tools" "rules rules tools";
    }
    .compact-settings-head {
        display: contents;
    }
    .compact-region {
        grid-area: region;
        align-self: end;
    }
    .compact-region-text {
        display: flex;
        align-items: baseline;
        gap: 0.4rem;
    }
    .compact-region-text strong {
        font-size: 0.92rem;
    }
    .compact-meta {
        flex: none;
        font-size: 0.72rem;
    }
    .compact-settings-tools {
        grid-area: tools;
        gap: 0.3rem;
    }
    .rules-btn .ui-icon {
        display: none;
    }
    .compact-stats {
        grid-area: stats;
        display: flex;
        gap: 0.55rem;
        padding: 0;
    }
    .compact-stats > div {
        gap: 0.2rem;
    }
    .compact-stats > div + div {
        border: 0;
    }
    /* Icons replace the visible labels here, screen readers still get the text. */
    .compact-stats dt {
        gap: 0;
        font-size: 0;
    }
    .compact-stats .ui-icon {
        display: block;
        width: 0.85rem;
        height: 0.85rem;
    }
    .compact-stats dd,
    .compact-rules {
        font-size: 0.8rem;
    }
    .compact-rules {
        grid-area: rules;
        flex-wrap: wrap;
        justify-content: start;
        gap: 0 0.25rem;
    }
    .compact-rule-chip + .compact-rule-chip::before {
        margin-inline-end: 0.25rem;
    }
}
@media screen(phone-portrait) and (max-width: 340px) {
    .settings-compact:not(:has(.compact-rule-chip:nth-child(3))) {
        grid-template-areas: "region rules tools" "stats stats tools";
        grid-template-columns: minmax(0, 1fr) auto auto;
    }
    .compact-meta {
        @apply sr-only;
    }
    .compact-rules {
        font-size: 0.72rem;
    }
    .edit-btn .ui-icon {
        display: none;
    }
}
/* Active rules share the line with the round, time and guess counts. */
@media screen(phone-landscape) {
    .settings-compact {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.12rem 0.4rem;
    }
    .compact-settings-head,
    .compact-stats:last-child {
        grid-column: 1 / -1;
    }
    .compact-stats {
        align-items: center;
        padding: 0;
    }
    .compact-stats dt,
    .compact-rules {
        font-size: 0.7rem;
    }
    .compact-rules {
        flex-wrap: wrap;
        gap: 0 0.25rem;
    }
    .compact-rule-chip + .compact-rule-chip::before {
        margin-inline-end: 0.25rem;
    }
    /* Long rule lists and narrow panels swap the stat labels for icons. */
    .settings-compact:has(.compact-rule-chip:nth-child(3)) {
        grid-template-columns: auto minmax(0, 1fr);
    }
    .compact-stats:has(+ .compact-rules > :nth-child(3)) {
        display: flex;
        gap: 0.5rem;
    }
    .compact-stats:has(+ .compact-rules > :nth-child(3)) > div {
        border: 0;
    }
    .compact-stats:has(+ .compact-rules > :nth-child(3)) dt {
        gap: 0;
        font-size: 0;
    }
    .compact-stats:has(+ .compact-rules > :nth-child(3)) .ui-icon {
        display: block;
        width: 0.85rem;
        height: 0.85rem;
    }
    @container rematch-settings (max-width: 310px) {
        .compact-stats dt {
            gap: 0;
            font-size: 0;
        }
        .compact-stats .ui-icon {
            display: block;
            width: 0.85rem;
            height: 0.85rem;
        }
    }
}
</style>
