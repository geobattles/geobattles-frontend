# Runtime recovery

## Authentication and route ownership

The universal auth owner coordinates revision-scoped bootstrap/refresh and token issuance per Nuxt app or SSR request. Stale responses cannot revive a superseded identity. Token-purpose inspection supports compatibility/UI decisions; only the backend verifies signatures and authorizes access.

Logout clears local state immediately and uses the existing raw access token without refresh. Its ten-second deadline and uncertain-revocation latch fail closed: a timeout/unknown server outcome does not permit new issuance in that client app. Browser abort does not prove server cancellation. This coordination is not distributed across tabs/devices/reloads; reloading is not evidence that server revocation finished.

Create/join intents are separate from socket generations and must remain current before requests, after responses and before navigation. Successful committed navigation owns membership switching/leaving. Confirmation guards only decide; a failed, cancelled or superseded route must not tear down the previous session. Automatic phase navigation uses an exact local history-state operation ticket, not same-path inference, and cannot restart expired admission. Deliberate user retry can establish a new admission attempt.

## Street View loading

Gameplay covers the panorama until its first image is ready. The cover appears after 0.4 seconds, changes its message after 4 and 9 seconds and offers **Retry street** if loading fails. The timer, map and guessing controls stay available. A retry reuses the current round and never requests another location.

## Socket lifecycle

Initial admission has a 30-second budget. A previously admitted lobby gets a
90-second online retry window with jittered backoff. Offline time or time spent
in the background can pause established recovery. Foreground and online events
give it a prompt retry. Same-lobby callers share readiness. The complete own
JOINED snapshot establishes readiness, and the matching REJOIN companion does
not repeat restoration.

An admitted socket drop retries directly. Every WebSocket upgrade and
`/lobby/admission` diagnostic includes a per-page-load `cid` held in
memory (never persisted, so a duplicated tab cannot inherit it) so the server
can silently replace a same-tab ghost socket; replacing a stale frozen-tab socket is also handled
server-side. If a replacement fails before admission, the authenticated,
abortable `/lobby/admission` check distinguishes a closed/full lobby, an active
match that cannot admit a new player, and a duplicate. A failed or offline
diagnostic preserves the retry path. Older builds fall back to the public list
for exact-room absence when the endpoint is missing. Transient token refresh
errors leave the current credentials available for retry. A rejected refresh
asks the player to sign in.

When `/lobby/admission` returns `ALREADY_CONNECTED` with `takeover: true`, the
client keeps retrying silently for 2 seconds so brief flaps do not flash a
prompt, then enters a non-terminal conflict state. While in conflict,
admission/recovery budget timers pause and `/lobby/admission` is polled every
3 seconds while visible and online; if the other window disconnects, the client
clears the conflict and connects automatically. Choosing **Use this window**
starts a single one-shot `takeover=1` attempt with a fresh budget window (never
reused by automatic retries) and falls back to the terminal duplicate error if
the server still reports `ALREADY_CONNECTED`. If an admitted socket closes with
WebSocket code `4001` (`SESSION_REPLACED`), the client moves directly to a
terminal, resumable displaced state without automatic retries or sending
`leave`/`disconnect`; **Use this window** routes a one-shot takeover through
committed route recovery. Both states render through the single
`SocketSessionHandoff` component (copy in `app/utils/sessionHandoff.ts`), reached
by every way into a lobby because they all land on the lobby route: a full-screen
layout over the entry scene, or a dialog inside a retained lobby. It shows two
windows with an arrow, **Continue here?** / **Lobby moved**, one short line and
**Use this window** and **Home**; the carry-over hint appears only in match
phases. Do not draw a second copy. Older backends without `takeover: true` keep the
12-second silent retry window before showing the terminal duplicate error.

When admission confirms that the current lobby no longer exists, the client clears
that lobby’s saved return code and releases gameplay, timers and maps. The Lobby
Closed screen stays on the current URL until the player chooses New Lobby or Home.
Both actions keep the current account or guest session.

The connection notice is shared by gameplay and settings. Two slow foreground
heartbeat samples expose an amber early warning and two healthy samples clear it.
The client uses the optional heartbeat acknowledgement for round-trip latency
and heartbeat arrival gaps for older servers. Backgrounded pages wait for fresh
activity before measuring again. Offline and reconnect notices preserve the last
confirmed view, and confirmation follows applied recovery. Failure panels show
the relevant next action. The banner announces state changes and respects
reduced motion.

Leaving for Home sends resumable `leave` on a live socket and stops automatic
retries. The home screen can show a saved lobby code for the same identity.
Home checks the saved code on entry, on return to the foreground, and
periodically while visible. Home calls the authenticated, single-room admission
endpoint and shows Return when the caller has a retained seat. A missing room,
an expired seat or a room available only for fresh admission clears the hint.
Temporary network failures preserve the hint for a later check. The directory
uses the caller's retained flags from one summary request. Join-by-code looks
up a single public summary and continues to socket admission on a transient
lookup failure. Direct lobby switches and logout send permanent `disconnect`.
The creator reclaims admin on admission. Overlapping route changes and old
socket callbacks are fenced by their existing generation checks.

Ready, start and guess have command-specific pending state. An authoritative matching snapshot acknowledges Ready; an error settles only its named command. Recovery/phase ownership changes may reset all pending commands. Never turn a local send into an optimistic server acknowledgement or automatically retry a provider error.

## Round restoration

Apply membership, phase, round, raw attempts, scored best rows, history and totals as one authoritative snapshot. Restore PLAYING with its remaining deadline; MID-ROUND/FINISHED must not start a countdown or panorama. New game history clears only after successful first-round START.

While submitting a guess, keep the draft and freeze its location until the ordered result or command error arrives. On transport recovery, compare the saved player, lobby, match and round with the restored snapshot. Restore the draft only when the player still has a guess available and the snapshot contains no attempt newer than the one recorded before the send. Resubmission requires a new player action.

The backend deadline remains authoritative. START and recovery provide `timeRemaining` in milliseconds, including valid zero. Same-game/round/phase updates may shorten the client deadline but must not extend it. On terminal expiry the countdown is hidden; the limit is kept in memory across deliberate Retry only when a server game ID can distinguish the same round from a replay. A different identity, lobby, game or round never inherits it. Presentation uses wall-clock elapsed time and refreshes on resume; network latency means it is not an exact synchronized clock.

Score presence requires a real attempt and finite distance, not truthiness: zero metres and zero coordinates are valid. Best geometry is selected by distance, not capped score. Disconnected/removed members' scored history remains available.

## Maps-only recovery

Maps failures are separate from transport recovery. Explicit **Retry map** does not send START, refresh auth, rejoin, reset the deadline or reload the document. Lazy script/library waits are bounded and single-flight; a retry needs a current authoritative view grant. Old callbacks cannot settle a newer attempt. Preserve healthy objects and live camera/draft state; rebuild only interrupted bindings/overlays.

Map initialization is not proof of tile completeness. Panorama readiness requires native status `OK`. Configuration/authorization failures have distinct feedback rather than endless retry. Missing browser key blocks start locally without a provider request; a nonblank key is not proof that it is valid or within quota.

Result framing retains the authoritative answer and actual scored player locations, excluding timeout placeholders. Refit those bounds after the existing host becomes visible/nonzero, reparenting or resizing, with 50px padding and minimum zoom 0. Gameplay country framing is a separate one-shot contract in [regions](region-settings.md); subsequent layout changes preserve the live camera. Do not recreate SDK objects to fix layout.

## Diagnostics and verification

**About → Game diagnostics** and recovery Details expose allowlisted build/status, phase/round, retries and resource timing/counts. They must not copy names, player IDs, lobby codes, coordinates, tokens, URL queries, runtime configuration or raw provider errors. Clipboard denial has a selectable fallback; no automatic telemetry is uploaded.

**Check server** explicitly requests `/readyz` and `/version` without credentials/cache/redirects, with a four-second abort. Readiness is not full gameplay/provider availability.

Use the [testing guide](testing.md) for authenticated hard reloads, all recovery phases, late callbacks, deliberate leave versus transport loss, exact-zero scores and Maps retry acceptance. Source guards and builds do not prove those runtime paths.
