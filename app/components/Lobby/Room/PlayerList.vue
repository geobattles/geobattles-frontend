<template>
    <section class="player-roster" :data-player-count="entries.length" aria-label="Lobby explorers">
        <div class="panel-heading roster-heading">
            <h2 class="roster-title"><UiIcon name="users" /> Players</h2>
            <span class="roster-count">{{ entries.length }} / {{ lobby.lobbySettings?.conf.maxPlayers }}</span>
            <span class="ready-short" role="status">{{ readyCount }} ready</span>
            <button
                v-if="overflows"
                class="roster-jump btn btn-quiet"
                type="button"
                :aria-label="atEnd ? 'Back to top' : 'Show more'"
                :aria-controls="rosterId"
                @click="scrollRoster"
            >
                <UiIcon name="chevron-up" :class="{ 'jump-down': !atEnd }" />
            </button>
            <LobbyRoomSocial v-if="typeof lobby.lobbySettings?.music === 'boolean'" />
        </div>
        <div
            ref="viewport"
            :id="rosterId"
            class="crew-scroll"
            :tabindex="overflows ? 0 : undefined"
            :role="overflows ? 'region' : undefined"
            :aria-label="overflows ? 'All players' : undefined"
            @scroll.passive="updateRosterScroll"
        >
            <TransitionGroup tag="ul" name="crew-change" class="crew-list">
                <LobbyRoomPlayerRow
                    v-for="[id, member] in entries"
                    :key="id"
                    :member="member"
                    :host="lobby.lobbySettings?.admin === id"
                    :self="id === player.ID"
                    :paired="entries.length > 3"
                    :reaction="bursts.get(id)"
                />
            </TransitionGroup>
        </div>
        <button v-if="overflows" ref="more" class="roster-more btn btn-quiet" type="button" :aria-controls="rosterId" @click="scrollRoster">
            {{ atEnd ? "Back to top" : "Show more" }} <span aria-hidden="true">{{ atEnd ? "↑" : "⌄" }}</span>
        </button>
        <div class="ready-progress" role="status">
            <span
                ><strong>{{ readyCount }} of {{ connected.length }}</strong> ready</span
            >
            <div class="ready-track" aria-hidden="true" :style="{ '--progress': connected.length ? readyCount / connected.length : 0 }" />
        </div>
    </section>
</template>
<script setup lang="ts">
import { reactions, type RoomReaction } from "~/types/reactions";

const bursts = reactive(new Map<string, { emoji: string; serial: number }>());
const expires = new Map<string, ReturnType<typeof setTimeout>>();
let serial = 0;
function receive({ detail: { user, reaction } }: CustomEvent<RoomReaction>) {
    clearTimeout(expires.get(user));
    bursts.set(user, { emoji: reactions[reaction], serial: ++serial });
    expires.set(
        user,
        setTimeout(() => {
            bursts.delete(user);
            expires.delete(user);
        }, 1450)
    );
}
const ui = useUIManagerStore();
onMounted(() => ui.on("reaction", receive));
onBeforeUnmount(() => {
    ui.off("reaction", receive);
    expires.forEach(clearTimeout);
});
const rosterId = useId();
const viewport = ref<HTMLDivElement | null>(null);
const more = useTemplateRef("more");
const overflows = ref(false);
const atEnd = ref(false);
function updateRosterScroll() {
    const box = viewport.value;
    if (box) atEnd.value = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
}
const { motionQuery } = useNuxtApp().$display;
function scrollRoster() {
    const box = viewport.value;
    if (!box) return;
    const behavior = motionQuery.matches ? "auto" : "smooth";
    box.scrollTo({ top: atEnd.value ? 0 : box.scrollTop + box.clientHeight, behavior });
}
let observer: ResizeObserver | undefined;
onMounted(() => {
    const list = viewport.value?.firstElementChild;
    if (!viewport.value || !list) return;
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
    const priority = (id: string) => (id === player.value.ID ? 0 : id === lobby.lobbySettings?.admin ? 1 : 2);
    return members.sort(([a, first], [b, second]) => priority(a) - priority(b) || first.name.localeCompare(second.name) || a.localeCompare(b));
});
// Only connected players count towards the server's start condition.
const connected = computed(() => entries.value.filter(([, member]) => member.connected));
const readyCount = computed(() => connected.value.filter(([, member]) => member.ready).length);
</script>
<style scoped>
.player-roster {
    display: flex;
    flex-direction: column;
    min-height: 0;
    container: players / size;
}
.roster-heading {
    flex: none;
    min-height: 44px;
    justify-content: flex-start;
    gap: 0.6rem;
    margin-bottom: 0.8rem;
}
.roster-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.125rem;
    font-weight: 800;
}
.roster-title svg {
    color: var(--gb-accent);
}
.roster-count {
    color: var(--gb-muted);
    font: 650 0.85rem / 1 var(--gb-font-display);
}
.crew-scroll {
    flex: 1 1 0;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    outline-offset: -2px;
}
.crew-list {
    position: relative;
    display: grid;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    overflow: clip;
    list-style: none;
}
.roster-jump {
    display: none;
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
    .crew-change-enter-active,
    .crew-change-leave-active,
    .crew-change-move {
        transition:
            transform 220ms ease,
            opacity 220ms ease;
    }
    .crew-change-leave-active {
        position: absolute;
        width: 100%;
        pointer-events: none;
    }
    .crew-change-enter-from,
    .crew-change-leave-to {
        transform: translateY(-0.4rem);
        opacity: 0;
    }
}
@container players (max-width: 380px) or (max-height: 360px) {
    .roster-heading {
        min-height: 28px;
        margin-bottom: 0.5rem;
    }
    .roster-title {
        font-size: 0.98rem;
        gap: 0.35rem;
    }
    .roster-count {
        font-size: 0.75rem;
    }
}
@container players (max-height: 346px) or (max-width: 380px) {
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
    .roster-heading {
        margin-bottom: 0.25rem;
        min-height: 22px;
    }
}
@container players (max-width:355px) {
    .roster-title svg {
        display: none;
    }
    .roster-heading {
        gap: 0.35rem;
    }
}
@container players (max-width:300px) {
    .ready-short {
        display: none;
    }
}
@media (orientation: landscape) and (max-height: 540px), (orientation: portrait) and (max-width: 760px) {
    .roster-heading {
        min-height: 44px;
        margin-bottom: 0.35rem;
    }
    .crew-scroll {
        scrollbar-color: var(--gb-line) transparent;
    }
    .roster-more {
        display: none;
    }
    .roster-jump {
        display: inline-flex;
        min-width: 44px;
        min-height: 44px;
        padding: 0;
        color: var(--gb-accent);
        margin-left: auto;
        border-radius: 50%;
        border: 1px solid var(--gb-line);
    }
    .roster-jump .ui-icon {
        width: 1.25rem;
        height: 1.25rem;
    }
    .jump-down {
        rotate: 180deg;
    }
    .roster-jump + .social {
        margin-left: 0;
    }
    /* Fit four pairs below the toolbar, or spread a smaller group over three rows. */
    .crew-list {
        grid-auto-rows: minmax(clamp(40px, calc(25cqh - 16px), 4rem), auto);
    }
    .player-roster:is([data-player-count="4"], [data-player-count="5"], [data-player-count="6"]) .crew-list {
        grid-auto-rows: minmax(clamp(40px, calc(33cqh - 20px), 4rem), auto);
    }
    @container players (max-width:330px) {
        .roster-heading:has(.roster-jump) .ready-short {
            display: none;
        }
    }
    @container players (min-width: 250px) {
        .player-roster:not([data-player-count="1"], [data-player-count="2"], [data-player-count="3"]) {
            .crew-list {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }
            .crew-change-leave-active {
                width: calc(50% - 0.125rem);
            }
        }
    }
}
</style>
