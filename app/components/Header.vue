<template>
    <header ref="siteHeader" class="site-header" :class="{ 'has-navigation': navigation, 'home-header': home }">
        <div class="header-inner" :class="{ 'page-shell': navigation }">
            <NuxtLink to="/" class="brand" aria-label="GeoBattles home">
                <UiWordmark />
            </NuxtLink>
            <div v-if="$slots.default" class="shortcuts"><slot /></div>
            <button ref="navToggle" class="mobile-toggle" type="button" :disabled="!accountMounted" :aria-expanded="navOpen" aria-controls="main-nav" @click="toggleNav">
                <UiIcon :name="navOpen ? 'close' : 'menu'" />Menu
            </button>
            <nav id="main-nav" class="header-links" :class="{ 'is-open': navOpen }" aria-label="Main navigation" @click="navOpen = false">
                <NuxtLink to="/lobby/list"><UiIcon name="users" class="nav-link-icon" />Browse lobbies</NuxtLink>
                <NuxtLink to="/lobby/join" class="mobile-link"><UiIcon name="ticket" class="nav-link-icon" />Enter code</NuxtLink>
                <NuxtLink to="/journal" :aria-current="route.path === '/journal' ? 'page' : undefined"><UiIcon name="journal" class="nav-link-icon" />Expedition journal</NuxtLink>
                <NuxtLink to="/about" :aria-current="route.path === '/about' ? 'page' : undefined"><UiIcon name="help" class="nav-link-icon" />How to play</NuxtLink>
                <button
                    v-if="accountMounted && showInstall && !auth.isAuthenticated"
                    class="mobile-link"
                    type="button"
                    :disabled="installPending"
                    :aria-haspopup="canPrompt ? undefined : 'dialog'"
                    @click="installFromMenu"
                >
                    <UiIcon name="install" class="nav-link-icon" />{{ installMenuLabel }}
                </button>
            </nav>
            <div class="header-account">
                <span v-if="!accountMounted" class="account-placeholder"><UiIcon name="user" /></span>
                <template v-else>
                    <div v-if="!auth.isAuthenticated" class="guest-account">
                        <button
                            v-if="showInstall"
                            class="guest-install"
                            type="button"
                            :aria-label="installMenuLabel"
                            :aria-haspopup="canPrompt ? undefined : 'dialog'"
                            :title="installMenuLabel"
                            :disabled="installPending"
                            @click="installFromMenu"
                        >
                            <UiIcon name="install" />
                        </button>
                        <button class="sign-in" aria-label="Sign in" type="button" aria-haspopup="dialog" @click="openSignIn"><UiIcon name="user" /><span>Sign in</span></button>
                    </div>
                    <details v-else ref="accountMenu" class="account-menu" @toggle="onAccountToggle">
                        <summary class="account-summary" :aria-label="`${player.displayName || 'Explorer'}, ${player.guest ? 'guest account' : 'account'} menu`">
                            <UiIcon name="user" /><span class="account-name">{{ player.displayName || "Explorer" }}</span>
                            <span class="account-label">Account</span>
                            <svg viewBox="0 0 16 16" class="caret" aria-hidden="true"><path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" /></svg>
                        </summary>
                        <div class="account-popover">
                            <div class="account-popover-head">
                                <strong class="account-popover-name">{{ player.displayName || "Explorer" }}</strong>
                                <span v-if="player.guest" class="account-guest-pill">Guest</span>
                            </div>
                            <NuxtLink to="/profile"><UiIcon name="user" />Profile</NuxtLink>
                            <NuxtLink to="/journal"><UiIcon name="journal" />Expedition journal</NuxtLink>
                            <button
                                v-if="showInstall"
                                class="account-install"
                                type="button"
                                :disabled="installPending"
                                :aria-haspopup="canPrompt ? undefined : 'dialog'"
                                @click="installFromMenu"
                            >
                                <UiIcon name="install" />{{ installMenuLabel }}
                            </button>
                            <div class="account-popover-divider" role="separator" />
                            <button v-if="!inLobby" class="account-signout" type="button" @click="logout"><UiIcon name="leave" />Sign out</button>
                            <p v-else class="field-help">Leave the lobby before signing out.</p>
                        </div>
                    </details>
                </template>
            </div>
        </div>
        <Login />
    </header>
</template>
<script setup lang="ts">
const props = defineProps<{ navigation?: boolean; home?: boolean; installBlocked?: boolean }>();
const auth = useAuthStore();
const player = usePlayerInfo();
const route = useRoute();
const navOpen = ref(false);
const { measurements } = useMobileViewport();
watch([() => measurements.value?.layoutWidth, () => measurements.value?.layoutHeight], (_, [previousWidth, previousHeight]) => {
    if (previousWidth && previousHeight) navOpen.value = false;
});
const accountMounted = ref(false);
const siteHeader = ref<HTMLElement | null>(null);
const navToggle = ref<HTMLButtonElement | null>(null);
const accountMenu = ref<HTMLDetailsElement | null>(null);
const inLobby = computed(() => !!routeLobbyId(route));
const { available, canPrompt, pending: installPending, requestInstall } = usePwaInstall();
const showInstall = computed(() => available.value && !props.installBlocked);
const installMenuLabel = computed(() => (canPrompt.value ? "Install GeoBattles" : "How to install GeoBattles"));
function openSignIn() {
    navOpen.value = false;
    auth.openLoginDialog();
}
function toggleNav() {
    navOpen.value = !navOpen.value;
    if (navOpen.value && accountMenu.value?.open) accountMenu.value.open = false;
}
function onAccountToggle() {
    if (accountMenu.value?.open) navOpen.value = false;
}
function installFromMenu() {
    if (navOpen.value) navToggle.value?.focus({ preventScroll: true });
    navOpen.value = false;
    if (accountMenu.value?.open) {
        accountMenu.value.open = false;
        accountMenu.value.querySelector("summary")?.focus({ preventScroll: true });
    }
    void requestInstall(() => !props.installBlocked);
}
watch(
    () => route.path,
    () => {
        navOpen.value = false;
        auth.isLoginDialog = false;
        if (accountMenu.value) accountMenu.value.open = false;
    }
);
const logout = async () => {
    if (accountMenu.value) accountMenu.value.open = false;
    await auth.logout();
};
const closeMenu = (event: MouseEvent) => {
    // The hamburger SVG swaps paths before this click bubbles up to document.
    const path = event.composedPath();
    if (accountMenu.value && !path.includes(accountMenu.value)) accountMenu.value.open = false;
    if (navOpen.value && siteHeader.value && !path.includes(siteHeader.value)) navOpen.value = false;
};
const escape = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
        if (navOpen.value) navToggle.value?.focus();
        navOpen.value = false;
        if (accountMenu.value?.open) {
            accountMenu.value.open = false;
            accountMenu.value.querySelector("summary")?.focus();
        }
    }
};
onMounted(() => {
    accountMounted.value = true;
    document.addEventListener("click", closeMenu);
    document.addEventListener("keydown", escape);
});
onBeforeUnmount(() => {
    document.removeEventListener("click", closeMenu);
    document.removeEventListener("keydown", escape);
});
</script>
<style scoped>
.site-header {
    position: relative;
    z-index: 20;
    --header-safe-top: var(--gb-safe-top);
}
:global(html[data-android-app] .site-header) {
    --header-safe-top: max(var(--gb-safe-top), calc(2rem - var(--gb-screen-top, 0px)));
}
.header-inner {
    display: flex;
    align-items: center;
    gap: clamp(0.75rem, 2.4vw, 2rem);
    padding-block: max(1.5rem, var(--header-safe-top)) 1.5rem;
}
.home-header .header-inner {
    padding: max(var(--header-safe-top), var(--home-top)) var(--home-right) 0 var(--home-left);
    gap: clamp(0.6rem, 1.25vw, 1.4rem);
}
.home-header .brand {
    margin-right: 0;
}
.shortcuts {
    display: contents;
}
.brand {
    display: inline-flex;
    min-height: 44px;
    margin-right: auto;
    font-size: clamp(1.55rem, 2.25vw, 2.625rem);
    text-decoration: none;
    align-items: center;
}
.has-navigation .brand {
    font-size: clamp(1.45rem, 2.25vw, 1.875rem);
}
.header-links,
.guest-account {
    display: flex;
    align-items: center;
    gap: 0.35rem;
}
.header-links {
    gap: clamp(1rem, 2.25vw, 2rem);
}
.header-links :is(a, button),
.account-popover :is(a, button) {
    display: flex;
    align-items: center;
    gap: 0.6em;
    min-height: 44px;
    font-size: 0.9rem;
    font-weight: 680;
    text-decoration: none;
    white-space: nowrap;
    color: var(--gb-text);
    transition:
        color 160ms ease,
        background-color 160ms ease;
}
.header-links a {
    position: relative;
    text-shadow: 0 1px 5px #071420;
}
.header-links a::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    height: 2px;
    background: var(--gb-accent);
    scale: 0 1;
    transition: scale 200ms ease;
}
.header-links a:is(:hover, [aria-current]) {
    color: var(--gb-accent);
}
.header-links a:is(:hover, [aria-current])::after {
    scale: 1;
}
.home-header .header-links,
.header-links .mobile-link,
.nav-link-icon {
    display: none;
}
.guest-install,
.mobile-toggle,
.account-summary,
.sign-in,
.account-placeholder {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55em;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
    background: #071420a6;
    border: 1px solid #ffffff66;
    border-radius: var(--gb-radius);
    color: var(--gb-text);
    cursor: pointer;
    font-size: clamp(0.875rem, 1.08vw, 1.125rem);
    font-weight: 750;
    white-space: nowrap;
    transition:
        border-color 160ms ease,
        background-color 160ms ease;
}
.account-summary,
.sign-in {
    padding-inline: 1.1em;
}
.account-label,
.mobile-toggle {
    display: none;
}
.guest-install {
    background: transparent;
    border-color: transparent;
}
.header-inner :is(.guest-install, .mobile-toggle, .account-summary, .sign-in):hover,
.account-menu[open] .account-summary {
    background: var(--gb-bg);
    border-color: var(--gb-accent);
}
.header-inner .ui-icon {
    width: 1.35rem;
    height: 1.35rem;
}
.header-account {
    position: relative;
}
.account-summary {
    list-style: none;
}
.account-summary::-webkit-details-marker {
    display: none;
}
.account-name,
.account-popover-name {
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
    max-width: 8em;
}
.caret {
    width: 1em;
    transition: rotate 160ms ease;
}
.account-menu[open] .caret {
    rotate: 180deg;
}
.account-popover,
.header-links.is-open {
    position: absolute;
    right: 0;
    top: calc(100% + 0.5rem);
    display: grid;
    gap: 0.1rem;
    width: max-content;
    min-width: min(15rem, 90vw);
    max-width: calc(100vw - 2rem);
    padding: 0.4rem;
    border: 1px solid #ffffff45;
    border-radius: 1.25rem;
    background: #071827fa;
    box-shadow: 0 16px 42px #020e1a95;
    max-height: calc(var(--gb-viewport-height) - 6rem);
    overflow: auto;
    overscroll-behavior: contain;
    transform-origin: top right;
    animation: unfold 190ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
@keyframes unfold {
    from {
        opacity: 0;
        transform: translateY(-0.4rem) scale(0.96);
    }
}
.account-popover-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 0.75rem 0.75rem;
    border-bottom: 1px solid #ffffff26;
    font-size: 0.9rem;
}
.account-popover-name {
    max-width: 12em;
}
.account-guest-pill {
    color: var(--gb-accent);
    font-size: 0.78rem;
    font-weight: 700;
}
.account-popover :is(a, button),
.header-links.is-open :is(a, button) {
    border: 0;
    background: transparent;
    padding-inline: 0.75rem;
    border-radius: var(--gb-radius);
    font-size: 0.85rem;
    white-space: normal;
    text-align: left;
}
.account-popover :is(a, button):focus-visible,
.header-links.is-open :is(a, button):focus-visible {
    outline-offset: -3px;
}
.account-popover .ui-icon,
.header-links .nav-link-icon {
    width: 1.15rem;
    height: 1.15rem;
    flex: none;
}
.account-popover :is(a, button):hover,
.header-links.is-open :is(a, button):is(:hover, [aria-current]) {
    background: var(--gb-raised);
    color: var(--gb-accent);
}
.account-popover-divider {
    height: 1px;
    margin: 0.2rem 0.5rem;
    background: #ffffff26;
}
.account-popover .account-signout {
    color: var(--gb-danger);
}
.account-popover .account-signout:hover {
    color: #ffe3cc;
    background: #ff998924;
}
@media (max-width: 940px), (max-width: 1100px) and (max-height: 540px) and (orientation: landscape) {
    .header-inner,
    .home-header .header-inner {
        position: relative;
        gap: clamp(0.3rem, 1.6vw, 0.6rem);
    }
    .has-navigation .header-inner {
        padding-block: max(0.75rem, var(--header-safe-top)) 0.75rem;
    }
    .home-header .brand {
        margin-right: auto;
    }
    .mobile-toggle {
        display: inline-flex;
        order: 3;
        padding-inline: 0.8em;
        gap: 0.35em;
    }
    .sign-in,
    .account-summary {
        background: transparent;
        border-color: transparent;
        text-shadow: 0 1px 5px #071420;
    }
    .mobile-toggle[aria-expanded="true"] {
        color: var(--gb-accent);
        border-color: var(--gb-accent);
    }
    .shortcuts,
    .guest-install,
    .header-links,
    .header-links a::after {
        display: none;
    }
    .header-account {
        position: static;
    }
    .header-inner .header-links.is-open,
    .account-popover {
        display: grid;
        right: var(--home-right, max(var(--page-gutter), var(--gb-safe-right)));
        top: calc(100% + var(--menu-offset, 0px));
    }
    .home-header {
        --menu-offset: 0.5rem;
    }
    .header-links .mobile-link {
        display: flex;
    }
    .nav-link-icon {
        display: inline-block;
    }
}
@media (max-width: 740px) {
    .header-inner .brand {
        font-size: clamp(1rem, 5.1vw, 1.45rem);
    }
    .sign-in,
    .account-summary,
    .mobile-toggle {
        font-size: 0.8125rem;
    }
    .mobile-toggle {
        padding-inline: 0.7em;
    }
    .mobile-toggle .ui-icon {
        width: 1.125rem;
        height: 1.125rem;
    }
    .account-summary .ui-icon,
    .sign-in .ui-icon {
        display: none;
    }
    .sign-in,
    .account-summary {
        gap: 0.25em;
        padding-inline: 0.35em;
    }
    .account-name {
        display: none;
    }
    .account-label {
        display: inline;
    }
}
@media (orientation: landscape) and (max-height: 540px) {
    .has-navigation .header-inner {
        padding-block: max(0.3rem, var(--header-safe-top)) 0.3rem;
    }
    .header-inner .header-links.is-open,
    .account-popover {
        max-height: calc(var(--gb-viewport-height) - max(var(--header-safe-top), 0.35rem) - 3.5rem - max(0.5rem, var(--gb-safe-bottom)));
    }
}
</style>
