<template>
    <div class="directory-paging">
        <label class="sr-only" for="lobby-page-size">Lobbies per page</label>
        <select id="lobby-page-size" v-model.number="pageSize" class="input">
            <option :value="5">5</option>
            <option :value="10">10</option>
            <option :value="20">20</option>
        </select>
        <button class="scenic-button page-step previous" :disabled="page <= 1" type="button" aria-label="Previous page" @click="page--"><UiIcon name="arrow" /></button>
        <span aria-label="Current page">{{ page }} / {{ pages }}</span>
        <button class="scenic-button page-step" :disabled="page >= pages" type="button" aria-label="Next page" @click="page++"><UiIcon name="arrow" /></button>
    </div>
</template>

<script setup lang="ts">
defineProps<{ pages: number }>();
const page = defineModel<number>("page", { required: true });
const pageSize = defineModel<number>("pageSize", { required: true });
</script>

<style scoped>
.directory-paging {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
}
.input {
    width: auto;
    height: 44px;
    padding: 0.35rem 0.5rem;
    border-color: var(--gb-line);
    border-radius: 999px;
    background: #020b14a8;
}
.scenic-button.page-step {
    min-width: 44px;
    min-height: 44px;
    padding-inline: 0.75rem;
}
.page-step .ui-icon {
    width: 1.075rem;
    height: 1.075rem;
}
.page-step:disabled {
    opacity: 0.72;
}
.previous .ui-icon {
    rotate: 180deg;
}
@media (max-width: 799px), screen(phone-landscape) {
    .input {
        font-size: 1rem;
    }
}
</style>
