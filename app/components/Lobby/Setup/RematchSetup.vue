<template>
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
        <div v-if="rules.length" class="compact-rules" aria-label="Active game rules">
            <span v-for="rule in rules" :key="rule" class="compact-rule-chip">{{ rule }}</span>
        </div>
    </div>
    <p v-else class="muted">Waiting for the server’s lobby settings.</p>
    <LobbySetupRulesDialog v-model:open="mapOpen" />
</template>
<script setup lang="ts">
import RegionFlags from "~/components/Lobby/Settings/RegionFlags.vue";
const mapOpen = ref(false);
const { conf, codes, coverage, region, artwork, modeLabel, rules } = useMatchSetup({ shortRules: true });
</script>
<style scoped>
.settings-compact {
    container: rematch-settings / inline-size;
    display: grid;
    align-content: center;
    gap: clamp(0.35rem, 0.9dvh, 0.7rem);
    min-width: 0;
    padding: var(--compact-settings-padding, 0);
    border-radius: var(--compact-settings-radius, 0);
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
.compact-tool-btn:hover {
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
    .compact-tool-btn .ui-icon {
        display: none;
    }
    .compact-region,
    .compact-settings-tools {
        gap: 0.3rem;
    }
    .compact-region :deep(.region-flags > span + span) {
        margin-inline-start: -20px;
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
</style>
