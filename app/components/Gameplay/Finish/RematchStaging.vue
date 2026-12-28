<template>
    <aside class="staging" aria-label="Next match settings and rematch">
        <LobbySetupRematchSetup class="next-settings" />
        <footer class="rematch">
            <LobbyRoomStartGame replay :cue-active="cueActive">
                <template v-if="invite" #tools><LobbyRoomInviteLink pill /></template>
            </LobbyRoomStartGame>
        </footer>
    </aside>
</template>

<script setup lang="ts">
defineProps<{ cueActive: boolean; invite: boolean }>();
</script>

<style scoped>
.next-settings {
    --rematch-setup-radius: calc(var(--finish-radius) - 1px) calc(var(--finish-radius) - 1px) 0 0;
}
.rematch {
    min-width: 0;
    padding: var(--finish-padding);
    border-top: 1px solid var(--gb-menu-border);
}
@media (orientation: landscape) and (max-width: 850px) and (min-height: 541px) {
    .staging {
        grid-template-columns: inherit;
    }
    .next-settings {
        --rematch-setup-radius: calc(var(--finish-radius) - 1px) 0 0 calc(var(--finish-radius) - 1px);
    }
    .rematch {
        display: grid;
        align-content: center;
        border-top: none;
        border-left: 1px solid var(--gb-menu-border);
    }
}
</style>
