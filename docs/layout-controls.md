# Layout and controls

## Shared UI

The [First guess theme](../app/assets/css/first-guess.css) covers the entire journey from the home screen through play, spectating, final results and rematches. Nuxt applies the theme to the document so dialogs and teleported notices share it. The field is deep navy `#030b15`, panels use `#061624eb` and active controls use lime `#bcfb64`. The primary action keeps the original join gradient, brighter hover glow and press feedback.

Use one viewport for each game phase. Keep the primary action available while long rosters, settings and detailed breakdowns scroll inside their own regions. Allow scrolling when zoom or the on-screen keyboard reduces usable space. Cool jade `#70d9af` marks confirmed state. Gold identifies leaders and the trophy, while coral signals urgency or danger. Text and symbols carry the meaning without color. Use local artwork, native controls, tabular score digits and short transitions that yield to reduced motion. Keep scenery and map attribution clear during play.

The [homepage practice deck](../app/runtime/orbit/practice.ts) picks a country on arrival and on **Next country**. Each of the 12 regions appears once per pass in random order. All 36 countries get a turn before the deck resets. The browser remembers which prompts it has shown locally across refreshes. If storage is unavailable, the deck lasts for the current page. Guesses are never saved.

Touch, click or focus a pin to hold the globe still while aiming. Choosing A, B or C reveals the countries and marks the answer. Keyboard players regain focus on pin A after landing. This optional exercise runs in the browser without a map provider, account or score. All lobby actions remain available throughout.

The [WebGL globe](../app/runtime/orbit/earth.glsl) uses [local Earth imagery](../public/globe/README.md#homepage-earth). The [camera and pin projection](../app/runtime/orbit/projection.ts) share a perspective model. Frame the sphere between the measured prompt and lobby controls so the pin tips follow the terrain through resizes. Keep stop coordinates ordered west to east. To verify a new stop, check the answer labels on narrow phones and short landscape screens, including after rotating the device.

The homepage stays at night. A responsive still of Europe appears while WebGL loads a 4096-pixel world map, terrain, clouds, nebula and regional lights in parallel. Pins appear with the matching camera. Optional textures have up to 850 ms after the world map arrives before the renderer proceeds without them. If WebGL 2 is unavailable or the world map fails or takes over eight seconds to load, the still has its own rotation through Spain, Italy and Romania.

Drag the background to turn Earth horizontally or vertically. Pins follow their cities and disappear when they move behind the horizon or controls. Tap the background or wait two seconds to bring the question back into view. Pin buttons and lobby actions handle taps independently of the background. The device’s reduced-motion preference disables drift, momentum and animated camera transitions.

**Browse lobbies** opens the public directory. **Enter code** opens the dedicated code and invitation field. **Create lobby** uses the guest or account flow and resumes after authentication. A verified retained seat promotes **Return to lobby** to the primary action. The account menu links to the profile.

On phones, **Menu** groups lobby links and **How to play**. **Sign in** stays visible until a player signs in or starts as a guest. Installation is available from **Menu** before signing in and from **Account** afterwards. Phone page titles use 24–28px at the default text size, with a separate display size for the practice question.

The app uses self-hosted Latin Montserrat variable webfonts for body text, headings and controls, with system fallbacks for missing glyphs. Dedicated monospace styles remain for codes, stats and instrument labels. The two WOFF2 files in `public/fonts/` are unmodified from `@fontsource-variable/montserrat` 5.3.0 and accompanied by [their SIL Open Font License](../public/fonts/OFL-Montserrat.txt).

**How to play** illustrates scoring distance. **Practice a guess** opens a second three-pin exercise on the [bundled Natural Earth map](../public/globe/README.md). It runs locally and does not create a match.

Controls need visible focus, meaningful accessible names and at least 44px hit targets; primary mobile gameplay actions use at least 52px. Inputs retain 16px text to avoid focus zoom. Reduce density through component spacing/type tokens, not root-font scaling, disabled zoom or text adjustment. Honor reduced motion and reader preferences.

Native dialogs own focus/inert background, Escape, deliberate backdrop closing and focus restoration. They must remain inside the actual fullscreen root. Include native `summary` elements in focus candidates; exclude hidden, inert, disabled and explicitly negative-tabindex controls. Toasts/errors follow the real fullscreen target and remain escaped text.

**Sound and display** opens from the speaker control or compact menu. Its display choices are described in [display preferences](#display-preferences). Game sounds, volume, final-second ticks and vibration are local preferences. The per-app feedback runtime creates a single Web Audio context after interaction. The device must support vibration. Reduced motion defaults vibration off. Muting audio leaves an independently enabled vibration preference intact.

### Display preferences

[`$display`](../app/runtime/display.ts) stores two choices on the device: visual effects and phone interface. They never affect scoring or clocks.

- Use `$display.motionQuery` instead of `matchMedia("(prefers-reduced-motion: reduce)")`. The system setting always wins.
- In CSS, use `[data-reduced-effects]` on `<html>` beside the reduced-motion media query.
- **Auto** reduces effects on devices with little memory, very few cores or data saver on.
- **Compact** tightens spacing and secondary text. Touch targets keep their minimum sizes.

## Mobile viewport and editing

`useMobileViewport` measures the layout and visual viewports once per frame from an owner mounted at the app root. It exposes focus, scale, orientation, display mode, available height, and the difference from a settled viewport at the same width. Browsers can also report keyboard bounds. Forms combine those signals with their own space requirements. Pinch zoom uses native panning, and focusing an input in a viewport with room keeps the normal layout.

Cinematic scenes use the shared viewport height. An installed or fullscreen app shell uses the settled, unzoomed visual viewport measurement when available. Normal pages scroll in document flow. Native modal dialogs constrain themselves to the visible viewport and keep background scrolling locked until the last modal closes. A form can mark its internal scroll region with `data-viewport-scroll` and related field content with `data-viewport-field`. The focused field stays in the original DOM and its scroll region adjusts after viewport movement settles.

Short landscape Lobby Settings keeps the active field and its controls in view. Map search keeps the search field and scrollable results available. **Done typing** dismisses the keyboard while keeping the draft and settings dialog open. Authentication, lobby lookup, the profile form, and rival search each choose when to make room. The Street View and map layouts keep their own sizing and camera state.

Sign-in, guest access and registration keep the submit action above the keyboard. When the visible area is too short for the form, one labelled field appears with its position in the form. **Next** and the keyboard’s next action advance through the original inputs. The back arrow returns to the preceding field. **Done typing** restores the full form with the draft intact. Pinch zoom keeps native scrolling.

In Lobby Settings, the keyboard’s Done action finishes editing a field. The dialog’s **Done** button returns to the section containing an invalid field so the host can correct it or discard the draft. Profile edits require **Save changes**.

In a development build, append `?viewport=1` and expand **Viewport** to see measured dimensions, system insets, and the focused control type. The panel displays geometry and control types only. Physical verification of installed status bars, floating keyboards, and rotation during keyboard input uses a device.

## Lobby flow

The directory sorts playable rooms ahead of spectator seats and unavailable rooms. Search includes the selected region. The sliders open availability and sort controls. Room codes and invitation links can be copied separately. The QR image is generated locally from the invitation URL. Native sharing appears on supported devices.

Waiting players can send one of six short-lived reactions. Only the host toggles room music. Playback requires an audio gesture and follows each player's sound settings.

One labelled input displays the four code characters and supports ASCII capitalization, keyboard editing and a valid code or same-origin invite, whether pasted or inserted by the keyboard. Spaces are ignored. Codes never use 0, O, I or Q, and the error says so. Completing a valid code checks the lobby and starts joining automatically. If a keyboard keeps the last character in composition, a short pause triggers a lookup and shows the result above the keyboard. Joining waits for the keyboard to confirm the text or the player to tap **Join lobby**. Editing the code cancels the lookup. Typing after a complete code starts a new one. Tap a filled cell to overwrite from that position. Lobby addresses typed in lowercase open the uppercase code. A signed-out player who opens a lobby address continues through the invite flow. Failed joins keep a retry action. Invite links and code entry resume the intended lobby join after authentication.

The sign-in dialog shows one form at a time. Joining or creating a lobby opens guest entry. Explicit sign-in opens account entry. The code page focuses the code input when opening for entry or correction. The auth dialog tracks the visual viewport while open so its controls can be scrolled into view above the software keyboard.

Navigation away from a live lobby opens the leave confirmation. **Stay in lobby**, Escape, or closing the prompt cancels navigation. **Leave lobby** commits the requested route and follows the existing lobby exit rules. During fullscreen play the dialog is inside the game’s fullscreen element.

Lobby entry waits for the connected waiting-room snapshot before lighting **Lobby Found**. **Opening Room** and **Joining Players** are presentation stages of that same admission. The route, tracker and arrival pulse share a two-second clock, with a short finish if confirmation arrives late. Reduced motion reveals the confirmed room immediately. **Cancel** during entry returns directly to the prior join surface. Recovery and admission into a running match follow the existing socket and spectator routes.

In a development build, open `/?lobbyJourney=1` to scrub the entry scene without joining a lobby.

The waiting room groups the lobby code and **Copy invite** under the room name. Select the code to copy just the four characters. The account menu and **Leave** stay available above the roster. Portrait stacks the roster above the match setup and shows eight players in two columns on a typical phone. On phones the artwork of the region in play is the backdrop of the match setup and fades out towards the ready button. The roster scrolls for long lists while the settings summary and ready action stay in view. Short landscape keeps both sections side by side and shows four or more players in two columns, with each status under the name.

The colored pins show each player's initial. The roster includes retained seats, while the readiness meter counts only connected players. Select **Ready up** in the lobby or **Ready for rematch** after a game. While the action is available, a pointing hand taps upward as the button shifts from lime to amber and orange. A highlight sweeps across the button. A green check appears on server confirmation. Press it again to change readiness. Only the host sees **Start game** when everyone connected is ready. The connection and Maps checks still gate starting. Reduced motion skips the hand, color and highlight animations, roster transitions and room entrance. **Map preview** and **Map & rules** use local geography data. Tap a playable country to inspect it without changing lobby settings. Scroll over the map or pinch with two fingers to zoom. Drag in any direction to pan. Swipe outside the map to scroll the page. The plus and minus keys also zoom. Reset appears after interaction and restores the original region. The 0 key does the same. The info icon opens Map and rules.

Keep region selection concise: mode buttons, one selected-region line, the map and a searchable flag list. Avoid repeated instructions, numbered steps and duplicate selection cards. Retain accessible search labels, selection/result announcements and map keyboard guidance even when their visible counterparts are unnecessary. Scoring details belong in Scoring & powerups. Mobile controls use compact padding without shrinking touch targets below 44px.

In both the waiting lobby and replay, the settings editor groups the draft into Lobby, Rounds, Map, and Scoring & powerups. Narrow phones open on the Lobby section with the four sections and the close button in one bar. Map cards use two columns. Countries use one column in portrait and two in short landscape, with every row the same height. Region filters sit under **Filters**. Wide screens and short landscape keep a compact index beside one editor. The shared footer stays outside the scrolling section. In short landscape a single rail holds the title, close button, sections, save status and **Done**, so the open section uses the full dialog height. Visited controls stay mounted so rotating or switching sections preserves edits, map search and camera position. Focus moves to the chapter without opening a text keyboard. The pencil next to the lobby name focuses the labelled input. Live membership and readiness updates continue during editing. Loss of host authority invalidates the editor. Backend broadcasts confirm changes and ordinary settings changes preserve readiness. [Regions](region-settings.md) covers geographic selection and scoring.

Choose a round time with a preset or the numeric stepper. Valid settings autosave after a short pause. The footer briefly shows the new round time after the server confirms it. Done waits for pending changes to save. The dialog keeps unsaved edits available until they save or the host chooses Discard. An invalid time entry returns to the last valid value when it loses focus. On phones, the settings dialog fills the viewport in both orientations. Rounds, guesses and capacity use bounded native number fields with 44px step buttons; narrow layouts stack the controls to keep the input targets usable.

Recovery uses an inline connection notice for slow, offline and reconnecting states. Terminal panels pair the cause with an action such as New lobby, Try again or Sign in. Duplicate-window conflicts (after a brief retry delay) and displaced sessions (`SESSION_REPLACED`) use the one `SocketSessionHandoff` prompt (a calm two-window handoff card, never an error panel) in its full-screen or dialog layout with **Use this window** and **Home** actions, adding match-carryover context during gameplay phases. Delay the initial-admission modal so normal connection startup is not presented as a loss. Suppress only the exact duplicate connection alert, not unrelated action errors. Keep offline guards and the dismissed-dialog reopening control.

## Gameplay layouts

Confirmed guesses show their distance and the increase in best base points before bonuses. A worse attempt retains the previous best. Rank arrows point toward the new rank and a check beside zero marks an exhausted player. The clock turns amber at 15 seconds and red at five. The last five seconds use the timer audio preference. Reduced motion skips the animated edge pulse, score interpolation and pin glow.

The first countdown centers a ticking dial over the orbital horizon. The moving point reaches the pin once per second. Later rounds add up to three players from the confirmed total standings, with the same ranks as the results table. On compact screens a CSS-driven flare rotates over a static ring and the number updates on second boundaries. Portrait places standings below the clock. Short landscape keeps the details beside it. Reduced motion shows a static orbit and readable second-by-second changes.

The five-second descent approaches a fixed point inside the [selected country](region-settings.md#gameplay-starting-camera) when exactly one supported country is in play. All other rounds follow a preset path selected by round number. Neither path uses the panorama coordinates. City lights stretch into amber trails and the camera levels out over a stylized sunrise. The ridges and lights vary by round and are unrelated to the destination. The panorama stays covered until play begins, then the street accepts input immediately as the view opens along the horizon. Small screens use a lower pixel budget during motion. In a waiting room, shader compilation and texture uploads start after the entry overlay fades. Players returning directly to an active game can prepare the flight immediately. If the scene is unavailable, the original countdown runs on the same server deadline. The flight sounds follow the player's audio preferences.

Desktop places branding, round progress and game controls in a slim header, live scores on the right and a larger interactive guess map at the lower left. The map can be expanded or hidden. The score panel has a scrollable roster and an expanded view.

One client-owned viewport query controls compact layout and map modality. On phones, the round, time and score controls share the top row. A compact leaderboard shows player pins, guesses remaining, best distances and base points. Tap it or press Enter to expand the table with column labels and the full roster. The scoreboard stays visible over both the street and the map. The compact view shows the first five players, replacing fifth place with your row if you rank lower. A divider counts hidden players. The trophy toggles compact and expanded views. Your row stays visible when the roster scrolls. In the map, Escape collapses an expanded roster before closing the map.

In both phone orientations, the panorama extends to the bottom safe area. A single floating bar at the lower right shows guesses remaining, return to start when available and **Map**. Its actions keep 52px touch targets for the map and confirmation. The bar leaves at least 21px clear above the bottom safe area for the provider’s branding and links. Pan and zoom controls are on the left. **Map** opens a fullscreen map with a separate confirmation bar. Closing the map returns focus to the launcher. A tentative pin can be adjusted or confirmed from the street. The map host and panorama stay mounted, and resizing preserves the map camera and tentative pin.

The active round timer floats over Street View or the expanded guessing map. On phones the timer stays in the top row. Zoom and reset controls sit on the right of the map. Both surfaces use the same mounted timer and server-derived deadline. The overlay clears the score panel and allows taps and drags to pass through. The progress ring shows time remaining in the whole round. The flare and numeral pulse share the same elapsed time. Reduced motion keeps the number, ring and color cues. At zero, the client waits for the server's results event.

The lime pin marks the tentative guess. A server confirmation converts it into a smaller player-colored marker and briefly shows confirmation. A rejected guess leaves the pin available for correction or retry. The mobile map closes after a confirmation when guesses remain and more than 15 seconds are left. Live scores highlight the local player and preserve best-distance order, rank changes, and active powerup indicators. The roster scrolls internally in both orientations.

## Results

Once the server reveals the answer, the camera retraces the round’s horizon and light trails, pulls into orbit for 2.25 seconds and holds the result for another 1.55 seconds including the fade. The gold beacon marks the answer and each colored line traces a player's best guess. Guesses under the beacon share its rim in player colors. Paths to the far side of the Earth end at the horizon. Crowded locations prioritize your label and the closest guesses. Tap the flight or select **Skip** to go straight to the recap. The final flight retains 2.75 seconds for the trophy afterward.

The camera frames the answer with as many guesses as possible. It zooms in further when the answer and every guess fit within a 150 km radius. Clusters within 70 km of their common center in the Alpine region can use a finer [city-light texture](../public/globe/README.md#regional-city-lights). A distant guess or a round without guesses keeps the wide view. If no tile covers the group or the image takes too long to load, the camera limits magnification. After the pullback the renderer draws one sharper frame and continues animating the pins separately.

During a live round reveal the map shows guesses from farthest to nearest. The standings reveal distances in the same order, then count from previous scores to the server totals. Rank arrows show changes since the previous round. **Skip**, interaction with the map or switching tabs settles the animation. Replay uses the recap map alone. Reconnects and reduced motion show settled results.

Use **Replay guesses** on the recap map or an individual round of the final Journey Map to see the sequence again. Replay reuses the loaded markers and lines. Selecting another round ends the replay. The control is hidden when reduced motion is enabled.

On the finish screen, **Score progression** uses the remaining space beneath shorter rosters. Inspect earlier leads with the arrow buttons or tap the plot. A partial archive or inconsistent total suppresses the plot.

Between rounds, portrait puts the answer map above the standings, using at most half of the area below the header. All phone layouts float **Expand map** and **Compare** over the map and leave the personal totals to the highlighted row. Landscape puts the map on the left and gives most of the width to the standings. Short landscape moves the round header into the map column. The map caption sits below the interactive surface on compact screens. Expand map opens a viewport-sized dialog in either phone orientation. The same map host moves into the dialog, then returns to the recap with focus and standings scroll preserved on close. The host's flag control opens the **End match early?** confirmation during play and between rounds.

**Total Points** opens after each round with the cumulative standings and the player's cumulative score. **This Round** switches both to the completed round. Scores appear as plain integers, and guess distances display to the nearest metre or kilometre. In the round view, phone rows show indicators for placement, Double Score and the net Duel adjustment. Multiple Duels share one indicator with a count, including when their adjustments cancel out. Tap a row to see the base score, adjustments and who challenged whom. The details open in a sheet in portrait and a dialog in landscape. Wider screens show the breakdown inline. After the final round, **Last Round** beside **Final Standings** shows the same round standings and points the Journey Map at that round. Phones shorten the first label to **Final**. Column labels stay visible while the list scrolls, and switching back to a tab restores its scroll position. Powerups and Next Round or the waiting status stay below the mobile standings.

**This Round** only shows players who took part in that round. Earlier points stay in **Total Points** and **Final Standings**, with presence shown as **Away**, **Offline** or **Left lobby**.

Player and spectator round standings break zero-point ties by closest valid guess. Equal distances share a place, and players who made no guess sort after those who guessed.

Powerups open a bottom sheet in phone portrait and a centered dialog elsewhere. The powerup cards and searchable Rival Picker share one native dialog. A choice stays pending until the server confirms it. Players can recover an uncertain request with the same request ID, and a rival who disconnects becomes unavailable. The host can queue Next Round while others choose. The Powerups bar and dialog both show the server choice countdown. On phones the incoming Duel notice floats above the recap and Powerups dialog so the standings and action buttons keep their space.

The answer uses a dark target marker with a light rim. Each player's closest valid guess and its line to the answer use their leaderboard color. The map fits the visible result markers across the date line and leaves room for the legend and attribution.

The Champion Reveal runs once for a newly completed match with confirmed standings. A five-second sequence reveals the trophy and champion over the orbital horizon before showing Expedition Complete. All first-place ties appear together. Solo play celebrates completing the expedition. Players can skip locally, and reduced motion shows the award without cinematic movement. Reloading a completed match shows the standings directly.

Expedition Complete combines the podium, full final standings and live rematch readiness. Landscape places the podium below the champion trophy and gives the compact standings more room on the right. Phones name the champion on the podium only, in both orientations. Portrait puts the podium above the standings and keeps the setup and rematch actions in a compact area at the bottom. The standings column labels stay visible while the rows scroll. Short landscape gives the standings the full height and stacks the podium, settings and rematch actions on the left. A scored player who leaves keeps their place, and a newcomer can ready up without receiving a rank. The Journey Map uses the same map host to show finalized round locations and lets players review individual answers. It opens in a dialog on compact screens, falls back to the final answer when the archive is incomplete and uses scenic artwork when a map cannot be shown.

Maps retain authoritative result bounds and refit after a visible layout change; gameplay pan/zoom has different ownership. See [runtime recovery](frontend-recovery.md#maps-only-recovery).

### Comparing guesses

**Compare** appears once a round's answer is revealed and at least two players have results. It puts your best guess beside another player's: distance, points and direction, plus the pinned country in Country Battle. The diagram has the answer at its centre, north at the top and rings that grow tenfold, so a 5 km miss and a 5,000 km miss both fit.

## Spectating

An in-progress room offers **Watch** in Open Lobbies. Invitation links also
admit late arrivals as spectators. The spectator dashboard follows the same
lobby connection and shows the server's round timer, settled standings and
completed-round maps. The live panel uses local scenic artwork. Completed
rounds use the bundled Natural Earth world map and require no Google Maps
requests. The player and watcher counts use the server snapshot.

Mobile portrait stacks the match panel and the scrollable standings. While a round runs the panel stays small so the standings get the space, and the map takes it once results arrive. Landscape
and desktop show them side by side. The match progress and rematch status stay
in view. When a seat opens, the spectator gets the existing final standings and
**Ready up** controls on the same connection. A full room keeps them
watching until a seat opens.

Verify narrow portrait, short landscape, coarse-pointer tablet, desktop and desktop→mobile→desktop transitions, including keyboard/focus/fullscreen and all player rows. Provider-free component previews prove DOM geometry only, not real Maps rendering, attribution placement, camera fitting or physical-device safe areas.
