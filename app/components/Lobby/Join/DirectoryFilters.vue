<template>
    <div class="directory-filters">
        <label
            >Show<select v-model="filter" class="input">
                <option value="all">All games</option>
                <option value="play">Can play</option>
                <option value="watch">Can watch</option>
            </select></label
        >
        <label
            >Sort by<select v-model="sort" class="input">
                <option value="name">Name</option>
                <option value="players">Players</option>
                <option value="round">Round</option>
            </select></label
        >
    </div>
</template>

<script setup lang="ts">
import type { DirectoryFilter, DirectorySort } from "~/composables/useLobbyDirectory";

const filter = defineModel<DirectoryFilter>("filter", { required: true });
const sort = defineModel<DirectorySort>("sort", { required: true });
</script>

<style scoped>
.directory-filters,
.directory-filters label {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
    font-size: 0.8rem;
    white-space: nowrap;
}
.directory-filters label {
    flex: 1;
}
.directory-filters select {
    min-width: 0;
    height: 44px;
    font-size: 0.85rem;
    padding: 0.25rem;
}
@media (max-width: 799px), screen(phone-landscape) {
    .directory-filters select {
        font-size: 1rem;
    }
}
@media (max-width: 620px) {
    .directory-filters label {
        display: grid;
        gap: 2px;
    }
}
</style>
