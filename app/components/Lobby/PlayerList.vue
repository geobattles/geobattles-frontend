<template>
    <section class="player-roster" :class="{ staging }" :data-player-count="entries.length" aria-label="Lobby explorers">
        <div class="panel-heading roster-heading">
            <h2 class="roster-title"><UiIcon v-if="staging" name="users" /> {{ staging ? "Players" : "Crew" }}<span v-if="!staging"> / Players</span></h2>
            <span class="roster-count">{{ entries.length }} / {{ lobby.lobbySettings?.conf.maxPlayers }}</span>
            <span v-if="staging" class="ready-short" role="status">{{ readyCount }} ready</span>
        </div>
        <div
            ref="viewport"
            :id="staging ? rosterId : undefined"
            :class="{ 'crew-scroll': staging }"
            :tabindex="overflows ? 0 : undefined"
            :role="overflows ? 'region' : undefined"
            :aria-label="overflows ? 'All players' : undefined"
            @scroll.passive="updateRosterScroll"
        >
            <TransitionGroup tag="ul" name="crew-change" class="crew-list">
                <li
                    v-for="[id, member] in entries"
                    :key="id"
                    data-testid="player-row"
                    :data-player-name="member.name"
                    :data-connected="String(member.connected)"
                    :data-ready="String(member.ready === true)"
                    :data-host="String(lobby.lobbySettings?.admin === id)"
                    class="crew-row"
                    :class="{ 'crew-away': !member.connected, 'crew-self': id === player.ID }"
                >
                    <PlayerAvatar class="crew-avatar" :color="member.color" :name="member.name" />
                    <div class="crew-name">
                        <span>{{ member.name }} <span v-if="id === player.ID" class="muted text-xs">(you)</span></span
                        ><small v-if="lobby.lobbySettings?.admin === id"><UiIcon name="crown" />Host</small>
                    </div>
                    <span class="badge" :class="member.connected ? (member.ready ? 'badge-success' : '') : 'badge-warn'"
                        ><UiIcon v-if="member.ready && member.connected" name="check" />{{
                            !member.connected ? (member.away ? "Away" : member.ready ? "Ready, reconnecting" : "Reconnecting") : member.ready ? "Ready" : "Not ready"
                        }}</span
                    >
                </li>
            </TransitionGroup>
        </div>
        <button v-if="staging && overflows" ref="more" class="roster-more btn btn-quiet" type="button" :aria-controls="rosterId" @click="scrollRoster">
            {{ atEnd ? "Back to top" : "Show more" }} <span aria-hidden="true">{{ atEnd ? "↑" : "⌄" }}</span>
        </button>
        <div v-if="staging" class="ready-progress" role="status">
            <span
                ><strong>{{ readyCount }} of {{ connected.length }}</strong> ready</span
            >
            <div class="ready-track" aria-hidden="true" :style="{ '--progress': connected.length ? readyCount / connected.length : 0 }" />
        </div>
    </section>
</template>
<script setup lang="ts">
import PlayerAvatar from "../Ui/PlayerAvatar.vue";

const props = defineProps<{ staging?: boolean }>();
const rosterId = useId();
const viewport = ref<HTMLDivElement | null>(null);
const more = useTemplateRef("more");
const overflows = ref(false);
const atEnd = ref(false);
function updateRosterScroll() {
    const box = viewport.value;
    if (box) atEnd.value = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
}
function scrollRoster() {
    const box = viewport.value;
    if (!box) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    box.scrollTo({ top: atEnd.value ? 0 : box.scrollTop + box.clientHeight, behavior });
}
let observer: ResizeObserver | undefined;
onMounted(() => {
    const list = viewport.value?.firstElementChild;
    if (!props.staging || !viewport.value || !list) return;
    observer = new ResizeObserver(() => {
        const box = viewport.value;
        if (!box) return;
        // After a resize the button can be the only reason the roster still scrolls.
        const available = box.clientHeight + (more.value?.offsetHeight ?? 0);
        overflows.value = available > 0 && box.scrollHeight > available;
        updateRosterScroll();
    });
    observer.observe(viewport.value);
    observer.observe(list);
});
onBeforeUnmount(() => observer?.disconnect());
const lobby = useLobbyStore();
const player = usePlayerInfo();
const entries = computed(() => {
    const members = Object.entries(lobby.lobbySettings?.playerList ?? {});
    if (!props.staging) return members;
    const priority = (id: string) => (id === player.value.ID ? 0 : id === lobby.lobbySettings?.admin ? 1 : 2);
    return members.sort(([a, first], [b, second]) => priority(a) - priority(b) || first.name.localeCompare(second.name) || a.localeCompare(b));
});
// Only connected players count towards the server's start condition.
const connected = computed(() => entries.value.filter(([, member]) => member.connected));
const readyCount = computed(() => connected.value.filter(([, member]) => member.ready).length);
</script>
<style scoped>
.roster-title {
    font-size: 1rem;
    font-weight: 800;
}
.roster-title span {
    font: 600 0.74rem var(--gb-font-mono);
    color: var(--gb-muted);
}
.roster-count {
    color: var(--gb-muted);
    font: 600 0.72rem var(--gb-font-mono);
    font-variant-numeric: tabular-nums;
}
.crew-list {
    display: grid;
    padding: 0;
    margin: 0;
    list-style: none;
    gap: 0.25rem;
}
.crew-row {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    min-height: 52px;
    padding: 0.6rem 0.7rem;
    background: var(--gb-bg);
    border-inline-start: 3px solid var(--gb-line);
}
.crew-self {
    border-inline-start-color: var(--gb-accent);
}
.crew-avatar {
    --player-avatar-size: 32px;
}
.crew-name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 0.85rem;
    font-weight: 700;
}
.crew-name small {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-top: 0.1rem;
    font: 500 0.62rem / 1.4 var(--gb-font-mono);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--gb-accent);
}
.crew-name small > svg {
    width: 12px;
    height: 12px;
}
.crew-row > .badge {
    flex: none;
    font-size: 0.7rem;
    border-color: transparent;
    background: none;
}
.crew-row > .badge-success {
    color: var(--gb-success);
    background: color-mix(in srgb, var(--gb-success) 10%, transparent);
}
.crew-away .crew-name {
    color: var(--gb-muted);
}
.staging {
    display: flex;
    flex-direction: column;
    min-height: 0;
    container: players / size;
}
.staging .roster-heading {
    flex: none;
    min-height: 44px;
    justify-content: flex-start;
    gap: 0.6rem;
    margin-bottom: 0.8rem;
}
.staging .roster-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.125rem;
}
.staging .roster-count {
    font: 650 0.85rem / 1 var(--gb-font-display);
}
.staging .roster-title svg {
    color: var(--gb-accent);
}
.crew-scroll {
    flex: 1 1 0;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    outline-offset: -2px;
}
.staging .crew-list {
    position: relative;
    gap: 0.25rem;
    overflow: clip;
}
.staging .crew-row {
    min-height: 62px;
    border: 0;
    border-radius: 1rem;
    background: #020c1680;
    padding: 0.55rem 0.8rem;
    gap: 0.75rem;
}
.staging .crew-self {
    background: #193147;
}
.staging .crew-avatar {
    --player-avatar-size: 2.6rem;
    margin-inline: -0.3rem;
}
.crew-away .crew-avatar {
    opacity: 0.55;
}
.staging .crew-name {
    font-size: 0.98rem;
    letter-spacing: -0.02em;
}
.staging .crew-name small {
    margin-top: 0.15rem;
    font: 650 0.73rem/1.1 var(--gb-font-display);
    text-transform: none;
    letter-spacing: 0;
    color: var(--gb-gold);
}
.staging .crew-row > .badge {
    padding: 0.38rem 0.7rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 650;
    background: #091829;
    transition:
        color 180ms ease,
        background-color 180ms ease;
}
.staging .crew-row > .badge-success {
    background: #bcfb6417;
    color: var(--gb-accent);
}
.staging .crew-row > .badge-warn {
    background: #ff998918;
    color: var(--gb-danger);
}
.roster-more {
    min-height: 44px;
    flex: none;
    align-self: center;
    padding: 0.2rem 0.65rem;
    color: var(--gb-muted);
    font-size: 0.78rem;
}
.ready-progress {
    display: grid;
    gap: 0.7rem;
    flex: none;
    padding-block: 0.65rem;
    color: var(--gb-muted);
    font-size: 0.86rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
}
.ready-progress strong {
    color: var(--gb-text);
    font-weight: 800;
}
.ready-track {
    background: #23384b;
    height: 6px;
    border-radius: 99px;
    overflow: hidden;
}
.ready-track::before {
    content: "";
    display: block;
    height: 100%;
    background: var(--gb-action-fill);
    transform: scaleX(var(--progress));
    transform-origin: left;
    transition: transform 320ms ease;
}
.ready-short {
    display: none;
    margin-left: auto;
    font-size: 0.75rem;
    font-weight: 670;
    color: var(--gb-accent);
}
@media (prefers-reduced-motion: no-preference) {
    .staging .crew-change-enter-active,
    .staging .crew-change-leave-active,
    .staging .crew-change-move {
        transition:
            transform 220ms ease,
            opacity 220ms ease;
    }
    .staging .crew-change-leave-active {
        position: absolute;
        width: 100%;
        pointer-events: none;
    }
    .staging .crew-change-enter-from,
    .staging .crew-change-leave-to {
        transform: translateY(-0.4rem);
        opacity: 0;
    }
    .staging .badge-success .ui-icon {
        animation: ready-pop 350ms cubic-bezier(0.18, 1.6, 0.5, 1);
    }
    @keyframes ready-pop {
        from {
            scale: 0.3;
        }
    }
}
@container players (max-width: 380px) or (max-height: 260px) {
    .staging .roster-heading {
        min-height: 28px;
        margin-bottom: 0.5rem;
    }
    .staging .roster-title {
        font-size: 0.98rem;
        gap: 0.35rem;
    }
    .staging .crew-row {
        gap: 0.5rem;
        padding: 0.4rem 0.6rem;
        min-height: 48px;
        border-radius: 0.8rem;
    }
    .staging .crew-avatar {
        --player-avatar-size: 2.05rem;
        margin-inline: -0.225rem;
    }
    .staging .crew-name {
        font-size: 0.85rem;
    }
    .staging .crew-name small {
        font-size: 0.68rem;
    }
    .staging .crew-row > .badge {
        padding: 0.25rem 0.5rem;
        font-size: 0.68rem;
        max-width: 43%;
        white-space: normal;
    }
    .staging .roster-count {
        font-size: 0.75rem;
    }
}
@container players (max-height: 240px) or (max-width: 380px) {
    .ready-progress {
        display: none;
    }
    .ready-short {
        display: inline;
    }
}
@container players (max-height: 165px) {
    .roster-more {
        display: none;
    }
    .staging .roster-heading {
        margin-bottom: 0.25rem;
        min-height: 22px;
    }
    .staging .crew-row {
        min-height: 40px;
        padding-block: 0.25rem;
    }
}
</style>
