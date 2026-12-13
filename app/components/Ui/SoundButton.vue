<script setup lang="ts">
defineProps<{ label?: boolean }>();
const emit = defineEmits<{ open: [] }>();
const { preferences, dialog } = useNuxtApp().$feedback;
const open = () => {
    emit("open");
    dialog.value = true;
};
</script>

<template>
    <button type="button" aria-label="Sound and haptics" title="Sound and haptics" aria-haspopup="dialog" :class="{ 'sound-control': !label }" @click="open">
        <UiIcon :name="preferences.sound && preferences.volume ? 'speaker' : 'mute'" />
        <span v-if="label">Sound and haptics</span>
    </button>
</template>

<style scoped>
.sound-control {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    min-width: 44px;
    min-height: 44px;
    color: var(--gb-text);
    border-radius: 50%;
    cursor: pointer;
}
.sound-control:hover {
    color: var(--gb-accent);
    background: var(--gb-raised);
}
</style>
