<template>
    <div class="invite-link" :class="{ 'invite-pill': pill, 'invite-bar': bar, 'can-share': canShare }">
        <button
            type="button"
            class="btn btn-secondary"
            :class="{ 'code-button': codeOnly }"
            :aria-label="codeOnly ? (copied ? 'Lobby code copied' : 'Copy lobby code') : copied ? 'Invite copied' : 'Copy invite link'"
            :aria-describedby="codeOnly ? codeId : undefined"
            :disabled="!copyValue || copying"
            @click="copy"
        >
            <template v-if="codeOnly"
                ><span class="code-label">Code</span><strong :id="codeId" data-testid="lobby-code">{{ lobby.lobbySettings?.ID }}</strong></template
            >
            <UiIcon :name="copied ? 'check' : codeOnly ? 'copy' : 'link'" />
            <template v-if="!codeOnly">
                <span class="invite-label">{{ copied ? "Copied" : "Copy invite" }}</span>
                <span class="invite-compact-label">{{ copied ? "Copied" : "Invite" }}</span>
            </template>
        </button>
        <template v-if="!codeOnly">
            <button type="button" class="btn btn-secondary invite-tool" aria-label="Show invite QR code" title="Show QR code" :disabled="!inviteLink" @click="qrOpen = true">
                <UiIcon name="qr" />
            </button>
            <button v-if="canShare" type="button" class="btn btn-secondary invite-tool" aria-label="Share invite" title="Share invite" @click="share">
                <UiIcon name="share" />
            </button>
            <UiDialog v-model:open="qrOpen" title="Scan to join">
                <div v-if="qrOpen" class="qr-invite">
                    <img :src="qrImage" alt="Lobby invitation QR code" />
                    <strong>{{ lobby.lobbySettings?.ID }}</strong>
                    <p>Scan with your phone camera or enter the game code.</p>
                </div>
            </UiDialog>
        </template>
        <UiDialog v-model:open="manual" :title="codeOnly ? 'Copy lobby code' : 'Copy invite link'">
            <div class="field">
                <label :for="inputId">{{ codeOnly ? "Lobby code" : "Invite link" }}</label>
                <input :id="inputId" class="input" :value="copyValue" readonly autofocus @focus="select" />
                <p class="field-help">Use your device’s Copy action to copy the selected text.</p>
            </div>
        </UiDialog>
        <span v-if="copied" class="sr-only" role="status">{{ codeOnly ? "Lobby code copied." : "Invite link copied to your clipboard." }}</span>
    </div>
</template>
<script setup lang="ts">
import { renderSVG } from "uqr";
const qrOpen = ref(false);
const canShare = ref(false);
const qrImage = computed(() => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(renderSVG(inviteLink.value, { border: 4 })));
async function share() {
    try {
        await navigator.share({ title: "GeoBattles", text: "Join my GeoBattles lobby", url: inviteLink.value });
    } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError")) manual.value = true;
    }
}
const props = defineProps<{ codeOnly?: boolean; pill?: boolean; bar?: boolean }>();
const lobby = useLobbyStore();
const origin = ref("");
const inputId = useId();
const codeId = `${inputId}-code`;
const copied = ref(false);
const copying = ref(false);
const manual = ref(false);
let active = true;
let timer: ReturnType<typeof setTimeout> | undefined;
const inviteLink = computed(() => {
    const id = lobby.lobbySettings?.ID;
    if (!origin.value || !id) return "";
    const url = new URL("/lobby/join", origin.value);
    url.searchParams.set("id", id);
    return url.href;
});
const copyValue = computed(() => (props.codeOnly ? (lobby.lobbySettings?.ID ?? "") : inviteLink.value));
const select = (event: FocusEvent) => (event.currentTarget as HTMLInputElement).select();
const copy = async () => {
    if (!copyValue.value || copying.value) return;
    copying.value = true;
    try {
        if (!window.isSecureContext || !navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(copyValue.value);
        if (!active) return;
        copied.value = true;
        manual.value = false;
        clearTimeout(timer);
        timer = setTimeout(() => {
            copied.value = false;
        }, 4000);
    } catch {
        if (!active) return;
        manual.value = true;
    } finally {
        if (active) copying.value = false;
    }
};
onMounted(() => {
    origin.value = window.location.origin;
    canShare.value = typeof navigator.share === "function";
});
onBeforeUnmount(() => {
    active = false;
    clearTimeout(timer);
});
</script>
<style scoped>
.invite-link {
    display: flex;
    align-items: center;
}
.invite-link .btn.invite-tool {
    width: 44px;
    padding-inline: 0;
}
.qr-invite {
    display: grid;
    justify-items: center;
    gap: 8px;
    text-align: center;
    color: var(--gb-muted);
}
.qr-invite img {
    width: min(270px, 100%, 52dvh);
    aspect-ratio: 1;
    border-radius: 12px;
    background: white;
}
.qr-invite strong {
    color: var(--gb-accent);
    letter-spacing: 0.14em;
    font: 800 1.65rem var(--gb-font-mono);
}
@media (max-width: 480px), (max-height: 540px) {
    .invite-link .btn {
        padding-inline: 8px;
    }
    .invite-link .code-label,
    .invite-link .invite-label,
    .invite-link .invite-compact-label {
        display: none !important;
    }
    .invite-link .btn:not(.code-button) {
        width: 44px;
    }
}
.invite-compact-label {
    display: none;
}
/* Borderless segments of the waiting room's invite bar, which sets their size. */
.invite-bar .btn {
    min-height: 44px;
    gap: var(--invite-gap, 0.62em);
    padding-inline: var(--invite-padding, 1.15rem);
    border: 0;
    border-radius: 999px;
    font-size: var(--invite-font-size, clamp(0.875rem, 1.05vw, 1.1rem));
    font-weight: 750;
}
.code-button strong {
    color: var(--gb-accent);
    font: 800 1.35em/1 var(--gb-font-mono);
    letter-spacing: 0.09em;
}
.code-label {
    color: var(--gb-muted);
    font-weight: 600;
}
@media (orientation: landscape) and (max-width: 740px) {
    .invite-bar .invite-label {
        display: none;
    }
    .invite-bar .invite-compact-label {
        display: inline;
    }
}
/* Rounded tools for the finish screen, icons only on phones. */
.invite-pill .btn {
    gap: 0.42rem;
    min-width: 38px;
    min-height: 38px;
    padding: 0.22rem 0.7rem;
    border: 1px solid var(--gb-menu-border);
    border-radius: 999px;
    background: var(--gb-menu-panel);
    font-size: 0.78rem;
    font-weight: 720;
    line-height: 1.15;
}
.invite-pill .btn:enabled:hover {
    border-color: var(--gb-text);
    background: var(--gb-raised);
}
@media screen(stacked-finish) {
    .invite-pill .btn {
        min-width: 44px;
        min-height: 44px;
        padding-inline: 0.55rem;
        font-size: 0.76rem;
    }
    .invite-pill .invite-label {
        display: none;
    }
    .invite-pill .invite-compact-label {
        display: inline;
    }
}
@container rematch (max-width: 17rem) {
    .invite-pill .invite-compact-label {
        display: none;
    }
}
@media screen(phone) {
    .invite-pill {
        gap: 2px;
    }
}
@media screen(phone-landscape) {
    .qr-invite {
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        column-gap: 1.25rem;
    }
    .qr-invite img {
        grid-row: span 2;
        width: min(270px, 40vw, 58dvh);
    }
    .qr-invite strong {
        align-self: end;
    }
    .qr-invite p {
        align-self: start;
    }
}
</style>
