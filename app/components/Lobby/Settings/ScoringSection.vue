<template>
    <div class="scoring-controls">
        <template v-if="battleRoyale">
            <LobbySettingsToggle v-model="automatic" label="Automatic scoring" description="Match the distance curve to the selected region." />
            <template v-if="!automatic"
                ><LobbySettingsScoreFactor v-model="scoreFactor" />
                <p class="field-help">Changing the region returns to automatic scoring.</p></template
            >
            <details v-if="hasRegion && (!automatic || scoreScaleKm !== undefined)" class="score-preview">
                <summary>Preview base points</summary>
                <LobbySettingsScoreVisualizer :score-factor="scoreFactor" :score-scale-km="automatic ? scoreScaleKm : undefined" />
            </details>
        </template>
        <LobbySettingsToggle v-model="placeBonus" class="placement-setting" label="Placement bonus" description="Reward the closest players at the end of each round." />
        <fieldset class="boost-controls">
            <legend>Powerups</legend>
            <LobbySettingsToggle v-for="(label, i) in powerupLabels" :key="label" :model-value="powerups[i] ?? false" :label="label" @update:model-value="setPowerup(i, $event)" />
        </fieldset>
    </div>
</template>

<script setup lang="ts">
defineProps<{ battleRoyale: boolean; hasRegion: boolean; scoreScaleKm?: number }>();
const automatic = defineModel<boolean>("automatic", { required: true });
const scoreFactor = defineModel<number>("scoreFactor", { required: true });
const placeBonus = defineModel<boolean>("placeBonus", { required: true });
const powerups = defineModel<boolean[]>("powerups", { required: true });
const powerupLabels = ["Double score", "Duel"];

function setPowerup(index: number, enabled: boolean) {
    powerups.value = powerupLabels.map((_, i) => (i === index ? enabled : (powerups.value[i] ?? false)));
}
</script>

<style scoped>
.field-help {
    font-size: 0.8rem;
}
.score-preview {
    min-height: 44px;
    border: 1px solid var(--gb-menu-border);
    border-radius: var(--setting-radius);
    background: var(--gb-menu-panel);
    color: var(--gb-text);
    overflow: hidden;
}
.score-preview summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0.3rem 0.68rem;
    cursor: pointer;
    color: var(--gb-accent-hover);
    font-size: 0.85rem;
    font-weight: 740;
    list-style: none;
}
.score-preview summary::-webkit-details-marker {
    display: none;
}
.score-preview summary::after {
    content: "+";
    margin-left: auto;
    font-family: var(--gb-font-mono);
}
.score-preview[open] summary::after {
    content: "−";
}
.boost-controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
    gap: 0.4rem;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
}
.boost-controls legend {
    margin: 0.15rem 0 0.2rem;
    color: var(--gb-muted);
    font-size: 0.8rem;
    font-weight: 720;
}
@media screen(phone-landscape) {
    .boost-controls {
        gap: 0.34rem;
    }
}
@media screen(phone-landscape) and (min-width: 560px) and (min-height: 370px) {
    .boost-controls {
        gap: 0.6rem;
    }
}
/* Scoring rules on the left, bonuses on the right, each read top to bottom. */
@container chapter (min-width: 480px) {
    .scoring-controls {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        grid-template-rows: repeat(4, auto) 1fr;
    }
    .scoring-controls > * {
        grid-column: 1;
    }
    .scoring-controls > .placement-setting {
        grid-area: 1 / 2;
    }
    .scoring-controls > .boost-controls {
        grid-area: 2 / 2 / -1;
        grid-template-columns: minmax(0, 1fr);
        align-self: start;
    }
}
</style>
