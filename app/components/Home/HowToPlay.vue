<script setup lang="ts">
const open = shallowRef(false);
</script>

<template>
    <button class="how-to" type="button" aria-haspopup="dialog" aria-label="How to play" @click="open = true"><UiIcon name="help" /><span>How to play</span></button>
    <UiDialog v-model:open="open" class="instructions" title="How to play">
        <div class="map-example" aria-hidden="true">
            <svg viewBox="0 0 240 96" fill="none">
                <path d="M56 68Q113 75 172 44" stroke="white" stroke-width="2" stroke-dasharray="4 4" />
                <circle cx="56" cy="68" r="7" fill="#ffb16b" stroke="#071420" stroke-width="2" />
                <circle cx="172" cy="44" r="10" stroke="white" stroke-width="1.5" />
                <g>
                    <path fill="#bcfb64" stroke="#071420" stroke-width="2" d="M172 44Q159 30 159 22a13 13 0 0 1 26 0Q185 30 172 44Z" />
                    <circle cx="172" cy="22" r="4" fill="#071420" />
                </g>
            </svg>
        </div>
        <p>Everyone explores the same location. Look for clues in the road signs, buildings and landscape.</p>
        <p>Drop a pin on the map before time runs out. Closer guesses earn more base points. After each round, compare your distance with the other players.</p>
        <div class="guide-actions">
            <NuxtLink class="scenic-button scenic-button-primary" to="/lobby/list"><UiIcon name="users" />Browse lobbies</NuxtLink>
            <NuxtLink class="scenic-button" to="/about"><UiIcon name="pin" />Practice a guess</NuxtLink>
        </div>
    </UiDialog>
</template>

<style scoped>
.how-to {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    min-width: 44px;
    gap: 0.55em;
    border: 0;
    padding: 0;
    background: transparent;
    color: white;
    font-size: clamp(0.875rem, 1.08vw, 1.125rem);
    font-weight: 750;
    text-shadow: 0 1px 5px #071420;
}
.how-to:hover {
    color: var(--gb-accent);
}
.instructions :deep(.ui-dialog-inner) {
    padding: clamp(1rem, 3vw, 1.5rem);
}
.instructions :deep(.ui-dialog-header) {
    align-items: center;
}
.instructions p {
    margin: 0.9rem 0;
    font-weight: 500;
    line-height: 1.55;
}
.map-example {
    background: #0b2839 url("/globe/natural-earth-land.svg") 52% 28% / 420% auto;
    border-radius: 1rem;
    overflow: hidden;
}
.map-example svg {
    display: block;
    margin-inline: auto;
    max-height: 10rem;
    width: 100%;
}
.guide-actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
    gap: 0.75rem;
    margin-top: 1.5rem;
}
@media (prefers-reduced-motion: no-preference) {
    .map-example svg > path {
        animation: plot 650ms 200ms ease-out backwards;
    }
    @keyframes plot {
        from {
            clip-path: inset(0 100% 0 0);
        }
        to {
            clip-path: inset(0);
        }
    }
    .map-example g {
        animation: drop-pin 300ms 650ms ease-out backwards;
    }
    @keyframes drop-pin {
        from {
            translate: 0 -12px;
            opacity: 0;
        }
        70% {
            translate: 0 2px;
            opacity: 1;
        }
    }
}
@media (max-width: 740px) {
    .how-to span {
        display: none;
    }
    .how-to .ui-icon {
        width: 22px;
        height: 22px;
    }
}
@media (max-height: 540px) {
    .map-example {
        display: none;
    }
}
</style>
