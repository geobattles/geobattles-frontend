<template>
    <div class="powerup-body">
        <p class="sr-only" role="status">{{ appliedSummary }}</p>
        <div class="powerup-cards">
            <button
                v-for="item in items"
                :key="item.type"
                type="button"
                class="powerup-card"
                :class="{ 'duel-card': item.type === 1, 'is-confirmed': item.confirmed }"
                :disabled="!item.available"
                @click="emit('choose', item.type)"
            >
                <span class="card-art"><PowerupArtwork :type="item.type" /></span>
                <span class="card-copy">
                    <strong>{{ item.name }}</strong>
                    <small>{{ item.description }}</small>
                    <span v-if="item.status" class="card-status"> <UiIcon v-if="item.confirmed" name="check" />{{ item.status }} </span>
                </span>
                <UiIcon v-if="item.available" class="card-next" name="arrow" />
            </button>
        </div>
    </div>
</template>
<script setup lang="ts">
import PowerupArtwork from "~/components/Gameplay/Round/PowerupArtwork.vue";
import type { PowerupCard } from "~/composables/usePowerupChoices";
defineProps<{ items: PowerupCard[]; appliedSummary: string }>();
const emit = defineEmits<{ choose: [type: PowerupCard["type"]] }>();
</script>
<style scoped>
.powerup-body {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
}
.powerup-cards {
    display: grid;
    gap: 0.55rem;
}
.powerup-card {
    --card-accent: var(--gb-accent);
    display: grid;
    grid-template-columns: 5.1rem minmax(0, 1fr) auto;
    align-items: center;
    gap: clamp(0.48rem, 2.5vw, 0.95rem);
    min-width: 0;
    min-height: 68px;
    padding: 0.55rem 0.65rem;
    border: 1px solid color-mix(in srgb, var(--card-accent) 48%, transparent);
    border-radius: 0.85rem;
    background: color-mix(in srgb, var(--card-accent) 7%, var(--gb-bg));
    color: var(--gb-text);
    text-align: start;
}
.duel-card {
    --card-accent: var(--gb-coral);
}
.powerup-card:enabled:hover,
.powerup-card.is-confirmed {
    border-color: var(--card-accent);
    background: color-mix(in srgb, var(--card-accent) 13%, var(--gb-bg));
}
.powerup-card:disabled:not(.is-confirmed) {
    border-color: var(--gb-menu-border);
    background: var(--gb-menu-panel);
    box-shadow: none;
    color: var(--gb-muted);
}
.powerup-card:disabled:not(.is-confirmed) .card-art {
    opacity: 0.55;
}
.card-copy {
    display: grid;
    gap: 0.14rem;
    min-width: 0;
}
.card-copy strong {
    font: 830 clamp(0.94rem, 2.5vw, 1.16rem) / 1.15 var(--gb-font-display);
}
.card-copy small,
.card-status {
    font-size: clamp(0.71rem, 2vw, 0.85rem);
    line-height: 1.25;
}
.card-status {
    display: flex;
    align-items: center;
    gap: 0.25em;
    color: var(--card-accent);
    font-weight: 700;
    overflow-wrap: anywhere;
}
.card-next {
    color: var(--card-accent);
}
@media (orientation: landscape), (min-width: 851px) {
    .powerup-cards {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .powerup-card {
        grid-template-columns: minmax(0, 1fr);
        justify-items: center;
        text-align: center;
    }
    .card-art {
        width: min(100%, 7.6rem);
    }
    .card-status {
        justify-content: center;
    }
    .card-next {
        display: none;
    }
}
@media (min-width: 851px) and (min-height: 540px) {
    .powerup-card {
        padding-block: 1.35rem;
        border-radius: 1.15rem;
    }
    .card-art {
        width: min(100%, 10rem);
    }
}
@media screen(phone-landscape) {
    .card-copy strong {
        font-size: 0.94rem;
    }
    .card-copy small,
    .card-status {
        font-size: 0.76rem;
    }
}
@media (max-height: 420px) and (orientation: landscape) {
    .powerup-card {
        grid-template-columns: clamp(3rem, 9vw, 4rem) minmax(0, 1fr);
        justify-items: start;
        gap: 0.44rem;
        text-align: start;
    }
    .card-status {
        justify-content: start;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .powerup-card {
        transition:
            border-color 140ms ease,
            background-color 140ms ease;
    }
    .card-art {
        transition: transform 230ms cubic-bezier(0.25, 1.45, 0.45, 1);
    }
    .powerup-card:enabled:hover .card-art {
        transform: translateY(-2px) scale(1.05);
    }
    .is-confirmed .card-status {
        animation: sheet-step 180ms ease-out;
    }
    @keyframes sheet-step {
        from {
            opacity: 0.55;
            translate: 0 0.24rem;
        }
    }
}
</style>
