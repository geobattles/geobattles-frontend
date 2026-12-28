# Frontend architecture

GeoBattles uses Nuxt 4.6.4, Vue, strict TypeScript, Tailwind 3 and native HTML controls. The application has no Pinia, PrimeVue or Three.js landing globe. [package.json](../package.json) defines the pinned dependencies.

## Source layout

| Location                                                 | Responsibility                                                        |
| -------------------------------------------------------- | --------------------------------------------------------------------- |
| `app/app.vue`, `app/pages/`                              | SSR route shell, navigation and page composition                      |
| `app/components/`                                        | Domain UI grouped by feature, small native controls in `Ui/`          |
| `app/composables/`                                       | Request-scoped data, captured actions, socket handlers and Vue timers |
| `app/services/`                                          | HTTP authentication and lobby factories                               |
| `app/plugins/feedback.ts`, `app/runtime/gameFeedback.ts` | Per-app sound bus, haptic preferences and device lifecycle            |
| `app/plugins/auth-runtime.ts`, `app/runtime/auth.ts`     | Per-Nuxt-app authentication coordination, including SSR               |
| `app/plugins/game-runtime.client.ts`, `app/runtime/`     | Client socket, Google, overlay and DOM resource ownership             |
| `app/types/`, `app/utils/`                               | Application/wire types and pure helpers                               |
| `app/assets/`, `public/`                                 | Bundled application data/styles and public assets                     |
| `e2e/`, `tools/`                                         | Optional browser/protocol checks and asset generators                 |

Nuxt's default `app/` layout makes `~` app-relative and `~~` root-relative. Configuration, Docker and documentation stay at the root. TypeScript references Nuxt's generated app/server/shared/Node projects; Google Maps globals belong to the app project. Keep strict indexed-access checks. Do not create a shared/server layer without actual server-side responsibilities.

### Components

Folders follow the feature a player sees, and Nuxt builds the component name from the path. Repeated words collapse, so `Gameplay/Round/RoundStandings.vue` is `<GameplayRoundStandings>`.

| Folder                                              | Contents                                                                                 |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `Gameplay/Views/`                                   | One component per phase. Each composes the parts below and holds little logic of its own |
| `Gameplay/Live/`, `Gameplay/Map/`                   | Playing: scoreboard, guess map, timer and menu; Google hosts and their recovery          |
| `Gameplay/Round/`, `Gameplay/Finish/`               | Round results with powerups; final standings, podium, journey and rematch                |
| `Gameplay/Countdown/`, `Gameplay/Spectator/`        | Round start flight; watching a match                                                     |
| `Lobby/Join/`, `Lobby/Room/`                        | Directory and game code; waiting room, readiness and invitations                         |
| `Lobby/Setup/`, `Lobby/Settings/`                   | Read-only match setup; the host's editor and region picker                               |
| `Auth/`, `Pwa/`, `Socket/`, `Home/`, `Diagnostics/` | Sign-in, installation and updates, connection states, landing page, development panels   |
| `Ui/`                                               | Controls without game knowledge, such as dialogs, icons and `ViewSwitch`                 |

Keep a component to one job. Move behavior that is not about markup into a composable named after what it provides, such as `useMatchResults`. A parent sizes and places a child through its root element, props or documented custom properties. It does not reach into the child's markup with `:deep()`, except for slotted content or a generic `Ui/` control.

### Styles

`app/assets/css/main.css` imports the global files in cascade order: tokens first, then shared elements, dialogs, notices, phone density and reduced effects. Everything else is scoped to its component.

[`layoutScreens`](../app/utils/layoutScreens.ts) names the layout modes. Stylesheets write `@media screen(phone)` and scripts call `useScreen("phone")`, so both switch at the same size. Add a name there when several places need the same condition. Prefer container queries when a component only depends on its own width. `phone` lists two conditions, so combine `phone-portrait` or `phone-landscape` with further limits instead.

## Backend contract

Protected HTTP sends the raw JWT in `Authorization`, without `Bearer`. The socket connects to `/lobbySocket?id=…` using subprotocols `["json", token]`. A configured `/api` proxy prefix also applies to the socket. [Setup](setup-deployment.md) distinguishes public browser and private SSR origins.

The backend owns membership, host, readiness, round numbers, scores and deadlines. Phases are `WAITING`, `PLAYING`, `MID-ROUND`, `FINISHED`; `STARTING` is client countdown presentation. Waiting uses `/lobby/:id`, nonwaiting play uses `/gameplay-:id`.

- A complete own-member `JOINED_LOBBY` snapshot acknowledges admission, not a WebSocket open or SDK load.
- `setReady` carries an explicit boolean. Initial play/replay requires all retained members connected and ready; next-round progression does not. Settings changes preserve Ready values. Transport/match lifecycle rules remain separate.
- Supplied envelope `seq` must be a positive safe integer. Gaps are valid for private replies; each new connection generation resets its fence. Omitted sequence fields retain legacy compatibility.
- `gameId` identifies a successful match, remains stable across rounds/recovery, and changes on successful replay. Pending or failed replay does not erase prior results.
- Full snapshots replace authoritative state. Raw attempts, scored best results and aggregate totals are distinct; never add recovered totals a second time.
- `timeRemaining` is milliseconds and zero is valid. The clock continues during disconnection. In-memory lobbies do not survive a backend restart.

See [frontend socket architecture](socket-architecture.md) for the component diagram and extension points, and [runtime recovery](frontend-recovery.md) for cancellation rules. Cross-repository changes must update backend DTOs, frontend types/handlers and protocol verification together.

## Change placement

Use focused composables for serializable data and explicit client owners for sockets, SDK/DOM handles, observers and timers. Keep transport out of view templates and generated Nuxt files out of source changes. Preserve [native ownership](native-state.md), [layout contracts](layout-controls.md) and [PWA policy](pwa-lifecycle.md). Build success alone does not establish runtime acceptance.
