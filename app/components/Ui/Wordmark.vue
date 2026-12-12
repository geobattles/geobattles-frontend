<template>
    <span class="wordmark">
        <img src="/images/emerald-mark.svg" alt="" width="34" height="36" />
        <span>Geo<span>Battles</span></span>
    </span>
</template>

<style scoped>
.wordmark {
    display: inline-flex;
    align-items: center;
    gap: 0.22em;
    color: var(--gb-text);
    font: italic 900 1em / 1 var(--gb-font-display);
    letter-spacing: -0.05em;
    white-space: nowrap;
}
.wordmark img {
    width: auto;
    height: 1.34em;
}
.wordmark span span {
    color: var(--gb-accent);
}
</style>
