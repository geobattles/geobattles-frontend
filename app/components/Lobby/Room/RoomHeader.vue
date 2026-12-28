<template>
    <header class="room-header">
        <UiWordmark class="room-brand" />
        <SocketConnectionStatus class="room-connection" />
        <LobbyRoomAccountMenu class="room-account" />
        <button type="button" class="btn btn-danger room-leave" aria-label="Leave lobby" @click="emit('leave')"><UiIcon name="leave" />Leave</button>
        <div class="room-headline">
            <h1 ref="title" data-testid="lobby-name" tabindex="-1" :title="name">{{ name || "Lobby" }}</h1>
            <div class="room-access" role="group" aria-label="Invite players">
                <LobbyRoomInviteLink code-only bar />
                <LobbyRoomInviteLink class="invite-actions" bar />
            </div>
        </div>
    </header>
</template>
<script setup lang="ts">
const emit = defineEmits<{ leave: [] }>();
const lobby = useLobbyStore();
const name = computed(() => lobby.lobbySettings?.conf.name);
const title = useTemplateRef("title");
defineExpose({ focusTitle: () => title.value?.focus({ preventScroll: true }) });
</script>
<style scoped>
.room-header {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    grid-template-areas: "brand status account leave" "headline headline headline headline";
    grid-template-rows: auto 1fr;
    align-items: center;
    gap: 0 clamp(0.5rem, 1.15vw, 1.25rem);
}
.room-brand {
    grid-area: brand;
    font-size: clamp(1.35rem, 2.2vw, 2.4rem);
}
.room-connection {
    grid-area: status;
    padding: 0.4rem;
    color: var(--gb-danger);
    border: 0;
    background: none;
    font-size: 0.84rem;
    font-weight: 650;
    text-shadow: 0 1px 5px #010610;
}
.room-connection.badge-success {
    color: var(--gb-text);
}
.room-connection.badge-success :deep(.status-dot) {
    background: var(--gb-accent);
    box-shadow: 0 0 9px #bcfb6480;
}
.room-account {
    grid-area: account;
}
.room-leave {
    grid-area: leave;
    min-width: 44px;
    gap: 0.55rem;
    padding: 0.5rem 1rem;
    border-color: var(--gb-menu-border);
    background: var(--gb-menu-panel);
    font-size: 0.9rem;
    font-weight: 730;
    color: var(--gb-text);
    transition:
        border-color 160ms ease,
        background-color 160ms ease;
}
.room-leave:hover {
    color: #ffe4df;
    border-color: var(--gb-danger);
}
.room-headline {
    grid-area: headline;
    min-width: 0;
    padding-block: 1.5rem 2rem;
    display: grid;
    justify-items: center;
    gap: clamp(0.8rem, 2.5vh, 1.6rem);
}
.room-headline h1 {
    max-width: 100%;
    min-width: 0;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    text-align: center;
    font: 835 clamp(2.5rem, min(5.2vw, 8vh), 5.4rem) / 1.07 var(--gb-font-display);
    letter-spacing: -0.055em;
    text-shadow: 0 2px 16px #010610;
}
.room-access {
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 5px;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    box-shadow: 0 8px 26px #01061066;
}
.room-access::before {
    content: "";
    height: 1.4rem;
    width: 1px;
    background: var(--gb-menu-border);
    order: 1;
}
.invite-actions {
    order: 2;
}
@media (max-width: 920px), (max-height: 680px) {
    .room-headline {
        padding-block: 1rem;
        gap: 0.65rem;
    }
}
@media (max-width: 760px) and (orientation: portrait) {
    .room-header {
        gap: 0 0.4rem;
    }
    .room-brand {
        font-size: clamp(1rem, 5vw, 1.55rem);
    }
    .room-leave {
        padding-inline: 0.7rem;
        font-size: 0.8125rem;
        gap: 0.35rem;
    }
    .room-headline {
        padding-block: clamp(0.5rem, 2.2vh, 1.6rem);
    }
    .room-headline h1 {
        font-size: clamp(1.5rem, 6.7vw, 1.75rem);
        font-weight: 800;
        line-height: 1.13;
        letter-spacing: -0.04em;
    }
    .room-access {
        --invite-padding: 0.85rem;
        --invite-font-size: 0.84rem;
        padding: 2px;
    }
}
@media (max-width: 760px) and (orientation: portrait) and (max-height: 680px) {
    .room-headline {
        padding-block: 0.5rem;
        gap: 0.4rem;
    }
}
/* Short landscape: the room name takes the wordmark's place in a single row. */
@media (orientation: landscape) and (max-height: 540px), (orientation: landscape) and (max-width: 760px) {
    .room-header {
        grid-template-areas: "headline status account leave";
        grid-template-rows: auto;
        padding-bottom: 0.45rem;
        gap: 0.4rem;
    }
    .room-brand {
        display: none;
    }
    .room-headline {
        grid-template-columns: minmax(0, 1fr) auto;
        justify-items: start;
        align-items: center;
        gap: 0.4rem;
        padding: 0;
    }
    .room-headline h1 {
        display: block;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: clamp(1rem, 2.7vw, 1.25rem);
        letter-spacing: -0.035em;
    }
    .room-access {
        --invite-padding: 0.7rem;
        --invite-font-size: 0.8rem;
        --invite-gap: 0.35rem;
        padding: 1px;
    }
    .room-leave {
        padding: 0.4rem 0.7rem;
        font-size: 0.8rem;
        gap: 0.35rem;
    }
}
@media (max-width: 520px), screen(phone-landscape) and (max-width: 900px) {
    .room-connection :deep(.connection-label) {
        @apply sr-only;
    }
}
@media (max-width: 360px), (orientation: landscape) and (max-width: 740px) {
    .room-connection {
        padding-inline: 0.1rem;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .room-headline {
        animation: atlas-arrive 350ms ease-out backwards;
    }
}
</style>
