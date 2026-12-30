# Room servers

The Windows server and the hosted room use the same client, library floor plans and room actions. The Windows server uses Socket.IO and SQLite on the host computer. The hosted room uses a Cloudflare Worker, native WebSockets and a SQLite Durable Object. Each version has its own data. Use [the picture guide](Start%20here.html) to get started.

## Local Windows or Node server

Use Node.js 22.13 or later. Run `npm ci`, `npm run build`, and `npm start` from the project folder. The Node process serves both `dist/` and Socket.IO on the same port. For development, `npm run dev` starts this process along with Vite, which proxies `/socket.io`. Run `npm test` for local integration tests using temporary databases and real client connections.

To check voice chat, run `node --test tests/voice.browser.mjs`. This optional test uses Playwright Chromium or installed Microsoft Edge on Windows. If needed, install the browser with `npx playwright install chromium`. Two local browser contexts use simulated microphones to verify two-way audio, silence during Do Not Disturb, and reconnection.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | HTTP and Socket.IO port. Keep this default with the supplied Vite proxy. |
| `HOST` | `0.0.0.0` | Listen on all network interfaces. Set to `127.0.0.1` for local use. |
| `STUDY_DATA_DIR` | `.data/` | Writable directory for `study.sqlite` and its journal files. |
| `CLOUDFLARED_PATH` | Bundled Windows executable or `cloudflared` on PATH | Optional location of the sharing helper. |

The Windows launcher uses a local listener at `127.0.0.1:3001` and a database in `%LOCALAPPDATA%\Study Together`. It opens the browser at `http://localhost:3001`. The first three environment variables above apply to the manual server. Keep one host running on the selected port.

For a reusable link while keeping the game on your PC, follow the [Tailscale Serve guide](docs/HOSTING.md#host-from-your-pc-without-cloudflare). The default Windows launcher can stay on loopback behind the HTTPS proxy.

## Temporary invitations

The host starts sharing explicitly. Only a same-origin request from a browser on the host machine can use the sharing controls. A local listener on a separate random loopback port serves the compiled app and invited Socket.IO clients. The helper connects this guest listener to [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). Cloudflare handles the HTTPS connection. This is a temporary service for testing, with no availability guarantee.

The app waits for registration, then checks a random, single-purpose endpoint on that listener over HTTPS. A link contains the room code and a 24-byte random invitation key in the URL fragment. The browser sends the key in Socket.IO authentication. The gateway checks it before accepting a guest and restricts entry to the selected room. Each link opens one guest passport and allows one active connection. It can be reused if that guest disconnects. The host can invite more people with separate links.

**End sharing** invalidates all keys, disconnects the guests and shuts down the tunnel. Closing the host tab gives it 90 seconds to reconnect. Switching rooms also ends sharing. The link itself is a credential. Avoid logging links and keep them private. Guests do not prove their identity beyond knowing the link. Only reissue a saved guest passport to the intended recipient.

Run one server process per database. For a remote deployment, use persistent storage and an HTTPS origin with WebSocket upgrades enabled. Static hosting alone cannot run rooms. Socket.IO exchanges voice connection details. When two members opt into voice, their browsers use WebRTC and Google and Cloudflare public STUN services for connection discovery. This can reveal network addresses to peers and the service. Some networks block direct connections. Each participant can supply [temporary TURN credentials](docs/VOICE.md) in the voice panel. No relay service is bundled.

## One reusable hosted invitation

Use Node.js 22.19 or newer for the optional hosting tools. The separate `online/package-lock.json` pins the Wrangler toolchain. From the project root run these commands for a completely local check after installing dependencies.

```sh
npm ci
npm ci --prefix online --ignore-scripts
npm run build:online
node online/setup.mjs --check
npm run test:online
```

The check compiles the Worker with a disposable configuration and Wrangler’s dry-run option. The tests use a loopback Miniflare simulation, synthetic account responses and temporary storage. They exercise room entry, guest-only visits, reconnects, shared seats, a saved pair, messaging, timers, hibernation, a full restart, and the phone and desktop experience. Windows can use Edge. On other systems install Chromium with `npx playwright install chromium`.

For an intentional deployment on Windows, **Set up our link.cmd** opens a loopback setup page. Its ephemeral key is specific to that window. The owner signs in through Wrangler in a browser, chooses an account and explicitly publishes. The setup creates a new randomly named Worker on the first run and uses the same identity on subsequent updates. It publishes the client in `dist-online/` plus the bundled Worker. The dashboard, launcher, local database, local room codes and original reference media are excluded.

Keep `%LOCALAPPDATA%\Study Together\room-setup.json` private and backed up. It contains the account ID, Worker name and the reusable invitation secret. Setup saves the identity before a deployment attempt so a retry can reuse it. Wrangler manages its own login credentials. The setup checks the returned address with an authenticated request before offering the link. If that check fails, try the check again after DNS and routing have had time to propagate. Never paste the setup window’s loopback address into a message.

- The base URL serves a public invitation prompt. The complete bookmark includes a randomly generated 32-byte key in `#together=…`. It grants entry to a single room of up to eight connected browsers. Keep the full bookmark out of issue reports, analytics and Git.
- The Worker checks the origin and compares a digest of the supplied key with its configured digest. The client sends the invitation via a bearer header at `/api/entry` and the WebSocket subprotocol header at `/api/room`. Only the version protocol is selected. The Worker forwards an authorized upgrade to the room without the invitation. Avoid logging request headers.
- `src/online.js` adapts room actions to JSON WebSocket messages. Requests carry `event`, `data` and an optional numeric `id`. A reply carries `ack` and `result`. Movement needs no acknowledgement. The hosted build uses a random browser token of 48 hexadecimal characters and ignores local room codes. There is no temporary tunnel or `city` action.
- SQLite holds browser-keyed passports, study sessions, the optional seat bookmark and the latest 50 chat messages during a visit. Chat is cleared when the room empties. Appearance, goals and study history are restored from the hosted database. Clearing browser storage can lose access to a passport. The server stores no recorded audio.
- WebSocket attachments retain active player state over [Durable Object hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/). Alarms checkpoint study time about once per minute, finish timers at their deadline and refresh local dates. After a disconnect the server releases the chair. Neither person has to be online for the other to enter.
- Use Workers Free with a SQLite-backed Durable Object. Daily quotas apply. Check [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) before publishing. Exceeding limits may interrupt the room. The setup cannot guarantee availability or that future prices will stay the same.

For Windows packaging, build the client and run `.\scripts\build-windows.ps1`. Use `.\scripts\build-online.ps1` for the separate setup archive. The scripts expect Node 26.15.1 x64. Add `-Offline` if the checked runtimes and locked dependencies are already cached. Both build into a temporary directory and verify the result before replacing the relevant ZIP.

After both ZIPs have been built, run `node scripts/check-packages.mjs` to test clean extractions outside the source tree. It checks the included guides offline, opens the Windows app and the installer locally with disposable data and runs the packaged dry run. Use `.\scripts\build-source.ps1` to package the source and approved documentation images separately. Review the contents before distributing an archive.

## What the local Node server stores

- Anyone with access to the manual server and a room code can join while there is room. The separate internet gateway also requires a valid invitation key.
- For each invited guest, the database keeps the host profile identifier, a random guest identifier and their saved name, animal, clothing, goal, join date and photo pose. Selecting a saved guest issues a fresh link tied to the original guest identifier. This preserves study history even when the hostname changes. The host can read this data on disk.
- The database keeps room codes and study sessions, including subjects, start and end times, and a hash of each browser profile key. Keep the data directory out of Git and public file hosting. To reset the entire server, stop it and move the data directory to a private backup location.
- Keep the browser profile key private. Losing that key, for example by clearing site data, loses access to the previous history. Members of the same room can see one another's totals and the 30 latest completed sessions, including sessions from other rooms.
- The current room keeps up to 50 messages in memory until everyone leaves. Do Not Disturb suppresses interruptions on the client. Messages still arrive. The server does not record audio.
- The optional library bookmark stores the first seat ID of one pair for each room. It remains when everyone leaves. It does not reserve a seat.
- Standing, changing seats, switching rooms or disconnecting ends the current session. Timed sessions finish automatically. The server checks every second and caps the recorded time at the exact deadline, even on disconnect. The server saves progress every 30 seconds in case of an unexpected shutdown. Sessions under one second are ignored. Dates use the time zone supplied on entry. The week starts Monday. A streak stays active through the day after the last study day.

## Checklist, daily focus and deliveries

Both servers add the SQLite table `extras` on first start. No existing passports, seats or session records need conversion. Keep one writer per database. Back up the database before upgrades. The `learning:` records are keyed by server-side passport identity. Each list has a revision for stale edit detection. Today's two goals, award date and item ledger share a `plot:` record keyed by room. The public view omits identity keys.

`together.js` clips saved intervals to the first participant’s local calendar day, excludes the database row for any current clock, then adds that live interval once, capped by its deadline. The two targets are evaluated independently. The Node clock or Worker alarm rechecks at the next threshold and at local midnight. The item list and achievement date are saved with one SQLite write before the reveal. A later visit can recover the reward from the collection.

`delivery.js` uses a fixed-step rigid body with horizontal motion, vertical gravity, yaw, roll and damped grip constraints. The authoritative room resolves grabs and collisions, and sends changed poses at up to 20 Hz during a delivery. The client interpolates the item and previews the same oriented-box placement rules from `harvest.js`. A release, 90-second idle timeout or disconnect drops the item. The server saves actions, checkpoints motion and clears stale grips on restoration. It keeps one active delivery per room.

## Socket.IO protocol

Clients send an object and an optional acknowledgement callback. Success returns `{ok: true, ...}` and failures return `{ok: false, error}`. All timestamps are Unix milliseconds. Positions use world units and yaw is in radians.

| Client event | Payload | Result |
| --- | --- | --- |
| `city` | `{action, slot?}` | Local host only. Use `start`, `status` or `stop`. An optional saved slot restores a guest passport. Returns `city` with state, saved partners and active links. The server also emits `cityState` to the host. |
| `enter` | `{code, token, name, look, tz, goal?, pose?, joined?}` | Omit the code or use an empty string to create a room. The response includes `code, id, now, players, messages`. Use a random browser token of 16–128 characters and an IANA time zone. Reusing a live token replaces its old connection. |
| `move` | `{x, z, yaw}` | Walk while standing. Server limits are ±12 in town and ±21.34 on x and ±14.38 on z within the library. Send at most 40 times per second. |
| `change` | Any subset of `{name, look, mode, voice, muted, goal, pose, joined}` | Names have 1–24 characters. Modes are `open`, `focus` and `dnd`. Goals allow up to 80 characters. Pose IDs allow up to 24 letters, digits, underscores or hyphens. The client supplies the join date in Unix milliseconds. |
| `place` | `{zone, x, z, yaw, seat}` | Choose `cafe`, `garden`, `plot`, `room`, `plaza`, `classroom`, `street` or a library floor in `aucG, auc, auc1, auc2, auc3`. Use a seat like `auc-4` or `null` to stand. Library seat positions must match the floor plan. Entering `auc2` turns off voice. |
| `spot` | `{seat, from}` | Save the current library seat pair for this room or clear it with `seat: null`. Supply the previous bookmark ID or `null` as `from` to avoid overwriting a concurrent change. The room emits `spot {spot}` and also returns it on entry. |
| `study` | `{subject, tool, seconds?}` | Start while seated. Use a subject of 1–80 characters and `laptop` or `notebook`. A positive integer from 1 through 14,400 starts a timer. Omit `seconds` or set it to zero for a stopwatch. |
| `stop` | `{}` | Finish studying and remain seated. |
| `chat` | `{text}` | Send 1–500 characters. |
| `typing` | `{active}` | Relays only the sender’s ID and a boolean. Clients expire stale indicators after 2.8 seconds. |
| `plan` | `{id, week, op?, revision?, day?, task?, done?, text?}` | Read a current member’s list for a Monday in YYYY-MM-DD format. Only the owner can send revision-checked writes. Use `add` with text and a day (empty for all week), `edit` with task ID and text, `check` with task ID and done, or `remove` with task ID. Each week has up to 80 tasks of 140 characters each. |
| `emote` | `{kind, target?}` | Send `wave`, `heart`, `hug`, `cheer`, `dance`, `sleep`, `kiss`, `snuggle`, `blush`, `highfive`, `spin` or `giggle` with an optional room member ID. |
| `signal` | `{to, data}` | Relay within a room only when both players opted into voice and neither is in DND or on the silent floor. |
| `learning` | `{revision, action, ...}` | Update the sender’s own list. Actions include check, edit, remove, merge and replaceHistorical. |
| `goal` | `{minutes, day?}` | Set today's target in whole minutes, 1–1440. The server sends `goals` snapshots with time anchors and a `rewards` event for new gifts. |
| `cargo` | `{id, op, side?, delta?, snap?}` | Deliver, grab, assist, lift, rotate, release, place or reset. The `cargo` event carries the updated item. Entry includes `garden` with all items and goals. |

The server broadcasts `player` with a full member record on entry and on every change, placement, study start or stop. The latter four acknowledgements also include `player`. Study statistics count finished sessions. Add the elapsed time since `study.startedAt` to display a live timer, clipping daily and weekly totals to `todayStart` and `weekStart`.

`stats.total` sums lifetime study seconds. Each session earns one star per minute, rounding partial minutes up after discarding fractional seconds. For example, 61 seconds earns two stars. `stats.stars` reports all stars earned across rooms.

Both servers store each list in `extras` under `plan:<passport>:<week>`. Local lists follow the passport between rooms. While the owner is present, anyone in their room can read past, current and future weeks. The `planChanged {id,week,revision}` event prompts viewers of that week to fetch it again. Typing is ephemeral and carries no draft text.

Other server events are `left {id}`, `move {id,x,z,yaw}` for peers, `chat {id,name,text,at}`, `emote {id,kind,target?}` and `signal {from,data}`. Only the intended recipient receives a signal.
