<template>
    <li
        data-testid="player-row"
        :data-player-name="member.name"
        :data-connected="String(member.connected)"
        :data-ready="String(member.ready === true)"
        :data-host="String(host)"
        class="crew-row"
        :class="{ 'crew-away': !member.connected, 'crew-self': self, 'crew-paired': paired }"
    >
        <span class="avatar-slot"
            ><PlayerAvatar class="crew-avatar" :color="member.color" :name="member.name" /><span v-if="reaction" :key="reaction.serial" class="burst" role="status">{{
                reaction.emoji
            }}</span></span
        >
        <div class="crew-name">
            <span>{{ member.name }} <span v-if="self" class="muted text-xs">(you)</span></span
            ><small v-if="host"><UiIcon name="crown" />Host</small>
        </div>
        <span class="badge" :class="member.connected ? (member.ready ? 'badge-success' : '') : 'badge-warn'"
            ><UiIcon v-if="member.ready && member.connected" name="check" />{{
                !member.connected ? (member.away ? "Away" : member.ready ? "Ready, reconnecting" : "Reconnecting") : member.ready ? "Ready" : "Not ready"
            }}</span
        >
    </li>
</template>
<script setup lang="ts">
import PlayerAvatar from "~/components/Ui/PlayerAvatar.vue";
import type { Player } from "~/types/appTypes";

defineProps<{
    member: Player;
    host?: boolean;
    self?: boolean;
    /** The roster is long enough for phones to show two players per line. */
    paired?: boolean;
    reaction?: { emoji: string; serial: number };
}>();
</script>
<!-- The sizes follow the roster panel, which PlayerList declares as the `players` container. -->
<style scoped>
.crew-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 62px;
    padding: 0.55rem 0.8rem;
    border-radius: 1rem;
    background: #020c1680;
}
.crew-self {
    background: #193147;
}
.avatar-slot {
    position: relative;
    display: grid;
    flex: none;
}
.crew-avatar {
    --player-avatar-size: 2.6rem;
    margin-inline: -0.3rem;
}
.crew-away .crew-avatar {
    opacity: 0.55;
}
.burst {
    position: absolute;
    inset: 48% auto auto 65%;
    translate: -50% -50%;
    font-size: 1.28rem;
    line-height: 1;
    text-shadow: 0 2px 6px #000;
    pointer-events: none;
    z-index: 1;
}
.crew-name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 0.98rem;
    font-weight: 700;
    letter-spacing: -0.02em;
}
.crew-away .crew-name {
    color: var(--gb-muted);
}
.crew-name small {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-top: 0.15rem;
    font: 650 0.73rem/1.1 var(--gb-font-display);
    letter-spacing: 0;
    color: var(--gb-gold);
}
.crew-name small > svg {
    width: 12px;
    height: 12px;
}
.crew-row > .badge {
    flex: none;
    padding: 0.38rem 0.7rem;
    border-color: transparent;
    border-radius: 999px;
    background: #091829;
    font-size: 0.75rem;
    font-weight: 650;
    transition:
        color 180ms ease,
        background-color 180ms ease;
}
.crew-row > .badge-success {
    background: #bcfb6417;
    color: var(--gb-accent);
}
.crew-row > .badge-warn {
    background: #ff998918;
    color: var(--gb-danger);
}
@container players (max-width: 380px) or (max-height: 360px) {
    .crew-row {
        gap: 0.5rem;
        padding: 0.4rem 0.6rem;
        min-height: 48px;
        border-radius: 0.8rem;
    }
    .crew-avatar {
        --player-avatar-size: 2.05rem;
        margin-inline: -0.225rem;
    }
    .crew-name {
        font-size: 0.85rem;
    }
    .crew-name small {
        font-size: 0.68rem;
    }
    .crew-row > .badge {
        padding: 0.25rem 0.5rem;
        font-size: 0.68rem;
        max-width: 43%;
        white-space: normal;
    }
}
@container players (max-height: 165px) {
    .crew-row {
        min-height: 40px;
        padding-block: 0.25rem;
    }
}
@media (orientation: landscape) and (max-height: 540px), (orientation: portrait) and (max-width: 760px) {
    .crew-row {
        min-height: 40px;
        padding-block: 0.25rem;
    }
    @container players (min-width: 250px) {
        .crew-paired {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr);
            align-content: center;
            gap: 0.1rem 0.35rem;
            padding: 0.2rem 0.4rem;
            .crew-avatar {
                --player-avatar-size: 1.75rem;
            }
            .avatar-slot {
                grid-row: span 2;
                align-self: center;
            }
            .crew-name {
                font-size: 0.8125rem;
                line-height: 1.2;
            }
            .crew-name small {
                display: inline-flex;
                margin: 0 0 0 0.35rem;
            }
            > .badge {
                justify-self: start;
                max-width: 100%;
                font-size: 0.71rem;
                min-height: 0;
                padding: 0;
                background: none;
                line-height: 1.2;
            }
        }
    }
}
@media (prefers-reduced-motion: no-preference) {
    .badge-success .ui-icon {
        animation: ready-pop 350ms cubic-bezier(0.18, 1.6, 0.5, 1);
    }
    .burst {
        animation: react-float 1.45s ease both;
    }
    .crew-row[data-ready="true"] {
        animation: ready-light 0.65s ease-out;
    }
    .crew-change-enter-active .avatar-slot {
        animation: arrival 0.45s ease-out;
    }
}
@keyframes ready-pop {
    from {
        scale: 0.3;
    }
}
@keyframes react-float {
    0% {
        scale: 0.45;
        opacity: 0;
    }
    18% {
        scale: 1.22;
        opacity: 1;
    }
    72% {
        transform: translate(3px, -6px) rotate(8deg);
        opacity: 1;
    }
    100% {
        transform: translate(2px, -15px);
        opacity: 0;
    }
}
@keyframes ready-light {
    from {
        box-shadow:
            inset 0 0 0 1px var(--gb-accent),
            inset 0 0 20px #bcfb6438;
    }
}
@keyframes arrival {
    from {
        scale: 0.52;
        rotate: -18deg;
    }
    60% {
        scale: 1.1;
    }
}
</style>
