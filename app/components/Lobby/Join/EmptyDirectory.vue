<template>
    <div role="status">
        <svg class="empty-map" aria-hidden="true" viewBox="0 0 152 68" fill="none" stroke-linecap="round">
            <path d="M2 62Q76 18 150 62" stroke="#90d5ff" stroke-width="2" />
            <path d="M21 62Q76 44 131 62M49 63Q60 41 76 40Q92 41 103 63M76 40V64" stroke="var(--gb-line)" />
            <path class="empty-route" d="M36 49Q57 -6 109 45" stroke="var(--gb-text)" stroke-width="2.5" stroke-dasharray="3 6" />
            <circle cx="36" cy="49" r="4" fill="var(--gb-text)" />
            <ellipse cx="109" cy="46" rx="14" ry="5" stroke="currentColor" />
            <path class="empty-pin" fill="currentColor" fill-rule="evenodd" d="M109 46Q93 28 93 20a16 16 0 1 1 32 0q0 8-16 26ZM103 20a6 6 0 1 0 12 0 6 6 0 1 0-12 0Z" />
        </svg>
        <strong>No open lobbies yet</strong>
        <p>Create one to play solo or invite friends.</p>
    </div>
</template>

<style scoped>
.empty-map {
    width: 8.5rem;
    margin-bottom: 0.5rem;
    color: var(--gb-accent);
    overflow: visible;
}
strong {
    color: var(--gb-text);
    font-size: clamp(1.125rem, 4vw, 1.5rem);
    font-weight: 810;
    letter-spacing: -0.04em;
}
@media screen(phone-landscape) {
    .empty-map {
        display: none;
    }
}
@media (prefers-reduced-motion: no-preference) {
    .empty-route {
        animation: trace-route 510ms ease-out both;
    }
    .empty-pin {
        animation: drop-pin 320ms 250ms cubic-bezier(0.25, 1.8, 0.5, 1) both;
    }
}
@keyframes trace-route {
    from {
        clip-path: inset(0 100% 0 0);
    }
    to {
        clip-path: inset(0);
    }
}
@keyframes drop-pin {
    from {
        opacity: 0;
        transform: translateY(-14px);
    }
}
</style>
