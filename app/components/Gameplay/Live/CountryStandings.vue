<template>
    <div class="table-scroll country-timing">
        <p class="notice mb-3">Country Battle is unfinished and is not available for new expeditions.</p>
        <table v-if="Object.keys(results).length" class="data-table">
            <caption class="sr-only">
                Legacy Country Battle results
            </caption>
            <thead>
                <tr>
                    <th scope="col">Explorer</th>
                    <th scope="col" class="numeric">Lives</th>
                    <th scope="col">Countries</th>
                    <th scope="col" class="numeric">Points</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(result, id) in results" :key="id">
                    <td>{{ getPlayerNameFromID(id) }}</td>
                    <td class="numeric">{{ result.lives }}</td>
                    <td>
                        <span v-for="code in result.player_countries" :key="code" class="badge mr-1">{{ getFlag(code)?.name || code }}</span>
                    </td>
                    <td class="numeric">{{ result.baseScr || 0 }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>
<script setup lang="ts">
const results = useLiveResults();
const { getFlag } = useCountryFlags();
const { getPlayerNameFromID } = usePlayerLookup();
</script>
<style scoped>
.is-tucked .data-table {
    display: none;
}
.country-timing {
    background: transparent;
}
.country-timing .notice {
    margin: 0;
    padding: 0.5rem 0.6rem;
    border: 0;
    border-left: 3px solid var(--gb-accent);
    border-radius: 0;
    background: var(--gb-raised);
    color: var(--gb-text);
    font-size: 0.76rem;
}
.data-table {
    table-layout: fixed;
    font-size: 0.8rem;
}
.data-table :is(td, th) {
    padding: 0.5rem 0.3rem;
    border-color: var(--hud-border);
}
.data-table th {
    font: 690 0.75rem / 1.2 var(--gb-font-display);
    letter-spacing: -0.02em;
    text-transform: none;
    background: var(--gb-surface);
    color: var(--gb-muted);
}
.data-table tbody tr:nth-child(even) {
    background: var(--gb-surface);
}
.data-table td {
    overflow-wrap: anywhere;
}
.data-table .numeric {
    width: 3.65rem;
    font-family: var(--gb-font-display);
    font-variant-numeric: tabular-nums;
}
.data-table .badge {
    display: block;
    margin: 0;
    border: 0;
    padding: 0;
    background: transparent;
    color: var(--gb-muted);
    white-space: normal;
}
.data-table td:last-child {
    color: var(--gb-accent);
    font-weight: 700;
}
</style>
