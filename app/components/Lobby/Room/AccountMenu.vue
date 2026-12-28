<template>
    <details ref="menu" class="room-profile" @keydown.esc="dismiss">
        <summary aria-label="Account menu">
            <UiIcon name="user" />
            <span class="profile-name">{{ player.displayName }}</span>
            <UiIcon class="profile-chevron" name="chevron-up" />
        </summary>
        <div class="room-profile-popover">
            <NuxtLink to="/profile"><UiIcon name="user" />Profile</NuxtLink>
            <UiSoundButton label @open="dismiss" />
        </div>
    </details>
</template>
<script setup lang="ts">
const player = usePlayerInfo();
const menu = useTemplateRef("menu");
function dismiss() {
    if (!menu.value?.open) return;
    menu.value.open = false;
    menu.value.querySelector("summary")?.focus({ preventScroll: true });
}
const closeOutside = (event: MouseEvent) => {
    if (menu.value?.open && !menu.value.contains(event.target as Node)) menu.value.open = false;
};
onMounted(() => document.addEventListener("click", closeOutside));
onBeforeUnmount(() => document.removeEventListener("click", closeOutside));
</script>
<style scoped>
.room-profile {
    position: relative;
}
.room-profile summary {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    min-width: 44px;
    gap: 0.55rem;
    padding: 0.5rem 1rem;
    border-radius: var(--gb-radius);
    border: 1px solid var(--gb-menu-border);
    background: var(--gb-menu-panel);
    font-size: 0.9rem;
    font-weight: 730;
    color: var(--gb-text);
    cursor: pointer;
    list-style: none;
    transition:
        border-color 160ms ease,
        background-color 160ms ease;
}
.room-profile summary::-webkit-details-marker {
    display: none;
}
.room-profile summary:hover,
.room-profile[open] summary {
    border-color: var(--gb-accent);
    background: var(--gb-raised);
}
.profile-name {
    max-width: 9em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.profile-chevron {
    width: 1em;
    rotate: 180deg;
}
.room-profile[open] .profile-chevron {
    rotate: 0deg;
}
.room-profile-popover {
    position: absolute;
    top: calc(100% + 0.5rem);
    right: 0;
    width: max-content;
    padding: 0.45rem;
    border-radius: 1.15rem;
    border: 1px solid var(--gb-menu-border);
    box-shadow: 0 1rem 3rem #01061088;
    background: var(--gb-surface);
}
.room-profile-popover :is(a, button) {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 44px;
    padding: 0.5rem 0.85rem;
    border-radius: var(--gb-radius);
    color: var(--gb-text);
    font-size: 0.9rem;
    font-weight: 680;
    text-decoration: none;
}
.room-profile-popover :is(a, button):hover {
    color: var(--gb-accent);
    background: var(--gb-raised);
}
@media (max-width: 920px), (max-height: 680px) {
    .profile-name,
    .profile-chevron {
        display: none;
    }
    .room-profile summary {
        padding: 0;
    }
}
</style>
