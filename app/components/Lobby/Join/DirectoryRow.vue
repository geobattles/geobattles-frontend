<template>
    <li class="directory-row">
        <div class="region-thumb" aria-hidden="true">
            <RegionFlags v-if="entry.ccList?.length === 1" :codes="entry.ccList" />
            <img v-else-if="entry.art" :src="entry.art" alt="" />
            <UiIcon v-else name="map" />
        </div>
        <div class="lobby-identity">
            <div class="lobby-title">
                <strong :title="entry.name">{{ entry.name }}</strong
                ><code>{{ entry.ID }}</code>
            </div>
            <div class="lobby-meta">
                <span v-if="entry.region">{{ entry.region }} · </span
                >{{ entry.live ? "Round " + entry.currentRound + "/" + entry.numRounds : entry.numRounds + (entry.numRounds === 1 ? " round" : " rounds")
                }}<span v-if="entry.roundTime"> · {{ entry.roundTime }}s</span>
            </div>
        </div>
        <div class="lobby-details">
            <span class="room-state" :class="{ live: entry.live }">{{
                entry.starting ? "Starting" : entry.phase === "FINISHED" ? "Rematch" : entry.live ? "Live" : "Waiting"
            }}</span>
            <span class="lobby-capacity"
                ><span class="avatars" aria-hidden="true"
                    ><i v-for="(avatar, i) in entry.avatars" :key="i" :style="{ backgroundColor: avatar.color }">{{ avatar.initial }}</i></span
                ><span class="sr-only">Connected players</span>{{ entry.connected }}/{{ entry.maxPlayers
                }}<small v-if="entry.occupied > entry.connected">+{{ entry.occupied - entry.connected }} reserved</small></span
            >
        </div>
        <button
            class="scenic-button lobby-join"
            :class="{ 'scenic-button-primary': entry.access === 'play' }"
            type="button"
            :disabled="entry.access === 'closed' || !!working"
            :aria-busy="working === entry.ID"
            :aria-label="entry.action + ' ' + entry.name"
            @click="emit('join')"
        >
            <span v-if="working === entry.ID" class="spinner" aria-hidden="true" />{{ entry.action }}
        </button>
    </li>
</template>

<script setup lang="ts">
import RegionFlags from "~/components/Lobby/Settings/RegionFlags.vue";
import type { DirectoryEntry } from "~/composables/useLobbyDirectory";

defineProps<{ entry: DirectoryEntry; /** The lobby being joined, if any. */ working?: string }>();
const emit = defineEmits<{ join: [] }>();
</script>

<style scoped>
.directory-row {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr) auto 5.5rem;
    align-items: center;
    gap: 14px;
    padding: 16px 6px;
}
.directory-row + .directory-row {
    border-top: 1px solid #aac3dd2b;
}
.directory-row:is(:hover, :focus-within) {
    background: #81caff09;
}
.region-thumb {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 14px;
    background: #1a3246;
    color: #94dafa;
    overflow: hidden;
}
.region-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.lobby-title,
.lobby-details,
.lobby-capacity,
.room-state,
.avatars {
    display: flex;
    align-items: center;
    gap: 0.45rem;
}
.lobby-title strong {
    font-weight: 800;
    letter-spacing: -0.03em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.lobby-title code {
    font: 600 0.75rem var(--gb-font-mono);
    color: var(--gb-muted);
    letter-spacing: 0.04em;
}
.lobby-meta,
.lobby-details {
    font-size: 0.8rem;
    color: var(--gb-muted);
    font-weight: 600;
}
.lobby-meta {
    margin-top: 3px;
}
.lobby-details {
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
}
.room-state {
    gap: 6px;
    color: var(--gb-accent);
    font-size: 0.72rem;
    font-weight: 750;
}
.room-state.live {
    color: #7edcff;
}
.room-state::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 100%;
    background: currentColor;
    box-shadow: 0 0 8px currentColor;
}
.lobby-capacity {
    font-variant-numeric: tabular-nums;
    color: var(--gb-text);
    font-weight: 700;
}
.avatars {
    gap: 0;
}
.avatars:empty {
    display: none;
}
.avatars i {
    display: grid;
    place-items: center;
    border: 2px solid #081926;
    border-radius: 50%;
    width: 24px;
    height: 24px;
    color: #071420;
    font-weight: 850;
    font-size: 11px;
    font-style: normal;
    text-transform: uppercase;
}
.avatars i + i {
    margin-left: -6px;
}
.scenic-button.lobby-join {
    min-width: 5rem;
    min-height: 44px;
    padding-inline: 0.75rem;
    gap: 0.35rem;
}
.lobby-join:disabled {
    opacity: 0.72;
}
@media (max-width: 620px) {
    .avatars {
        display: none;
    }
    .directory-row {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 2px 8px;
        padding: 6px 0;
        line-height: 1.3;
    }
    .region-thumb {
        display: none;
    }
    .lobby-details {
        grid-column: 1;
        flex-direction: row;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }
    .scenic-button.lobby-join {
        grid-area: 1/2/3/3;
        min-width: 4.55rem;
        max-width: 5.25rem;
        padding-inline: 0.6rem;
        font-size: 0.815rem;
        white-space: normal;
    }
    .lobby-title strong {
        font-size: 0.94rem;
    }
    .lobby-title code,
    .lobby-meta,
    .lobby-details {
        font-size: 0.745rem;
    }
}
@media (min-width: 380px) and (max-width: 620px) {
    .directory-row {
        grid-template-columns: 34px minmax(0, 1fr) auto;
    }
    .region-thumb {
        display: grid;
        align-self: start;
        grid-row: 1;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        margin-top: 3px;
    }
    .region-thumb .region-flags {
        transform: scale(0.8);
    }
    .lobby-details {
        grid-column: 2;
    }
    .scenic-button.lobby-join {
        grid-area: 1/3/3/4;
    }
}
@media screen(phone-landscape) {
    .directory-row {
        grid-template-columns: 40px minmax(0, 1fr) auto 5.5rem;
        padding-block: 4px;
    }
    .region-thumb {
        width: 40px;
        height: 40px;
        border-radius: 12px;
    }
    .lobby-meta {
        margin-top: 0;
    }
    .lobby-details {
        gap: 0;
    }
}
/* Landscape phones under the narrow breakpoint still have room for one line per lobby. */
@media screen(phone-landscape) and (min-width: 560px) and (max-width: 620px) {
    .directory-row {
        grid-template-columns: 34px minmax(0, 1fr) auto auto;
        gap: 8px;
        padding: 4px 0;
    }
    .region-thumb {
        grid-area: auto;
        align-self: center;
        width: 34px;
        height: 34px;
        margin: 0;
    }
    .lobby-details {
        grid-column: auto;
        flex-direction: column;
        align-items: flex-end;
    }
    .scenic-button.lobby-join {
        grid-area: auto;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .directory-row {
        transition: background-color 140ms;
    }
}
</style>
