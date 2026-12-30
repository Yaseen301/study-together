# Study Together

A cozy 3D world where up to eight friends can sit side by side, study, chat and take a break. You can start without an app account. All the animals, outfits and study tools are included.

![Two bears studying on the blue sofa](docs/auc-together.jpg)

**On Windows**, download the package for your setup. Right-click the ZIP and choose **Extract All** before running it. Each package includes an illustrated **Start here.html** guide and runs on 64-bit Windows without a separate Node.js install.

[Download the Windows game](https://github.com/Yaseen301/study-together/releases/latest/download/Study-Together-Windows.zip) · [Download the Cloudflare setup](https://github.com/Yaseen301/study-together/releases/latest/download/Study-Together-Online-Setup.zip)

| I want to… | What to open |
| --- | --- |
| [Play on this PC](docs/HOSTING.md#play-on-this-pc) | Double-click **Open AUC Library.cmd** for the library or **Start Study Together.cmd** for the café. |
| [Study together from different cities without Cloudflare](docs/HOSTING.md#host-from-your-pc-without-cloudflare) | Run **Start Study Together.cmd** and share it through Tailscale Serve. Both people use Tailscale and the host PC stays awake. |
| [Keep a link that works while my PC is off](docs/HOSTING.md#host-on-cloudflare) | Double-click **Set up our link.cmd**. One person publishes to Cloudflare Workers and both people bookmark the invitation. |
| [Send a temporary invitation](#temporary-invitations-with-cloudflare) | Choose **Invite → Create private link** inside the game. This uses a Cloudflare Quick Tunnel while the host PC stays awake. |

## What you can do

- Share a room with up to eight friends, find each other with **Meet**, and save a favorite pair of library seats.
- Take notes or work on a laptop with a stopwatch, countdown, or Pomodoro. See study status and elapsed time above each avatar.
- Check off [Grade 12 learning outcomes](docs/LEARNING.md) and compare progress. The 54 starter outcomes are provisional, based on older Egyptian STEM documents. Add language units and required Inventory separately.
- Set a [shared daily goal](docs/GARDEN.md), earn plants and furniture, and carry the pieces together in **Map → Our Garden**. Your room remembers the layout.
- Track subjects, daily and weekly study time, streaks, and focus stars in a passport.
- Plan daily and weekly tasks in **Passport → To-do lists**. Pick a date or move between weeks. Your friends can see your plans update live in the room. Only you can change them.
- Customize bears, cats, a panda, or a bunny with hats, glasses, outfits, scarves, and colors. Take a passport photo in the studio.
- Talk over text or optional voice, send hearts and hugs, or use **Do Not Disturb** to study quietly.

| Studying together | Wardrobe |
| --- | --- |
| ![Two animals at a table with study timers](docs/studying.jpg) | ![Ten animal choices and tabs for hats, glasses, outfits and scarves](docs/wardrobe.jpg) |

| [Study goals and shared building](docs/GARDEN.md) | [The provisional LO checklist](docs/LEARNING.md) |
| --- | --- |
| ![Two friends carrying a potted tree together](docs/carry.png) | ![Two players comparing independently saved progress](docs/learning.png) |

| Daily and weekly to-do lists | A kiss in Honey Café |
| --- | --- |
| ![A passport planner with a date picker, daily checklist and weekly tasks](docs/planner.png) | ![Two bears sharing a kiss under a shower of hearts](docs/kiss.png) |

## Your study date at AUC

Open **Map → AUC Library** or, while the Windows launcher is running, visit [the local AUC lounge](http://localhost:3001/?place=auc). This local address works on the host computer only.

1. **Find each other.** Tap the building in the upper left or press **L**. The live floor guide shows people on that floor. Choose **Meet** beside a name to go there. If your partner is seated and the adjacent chair is available, you’ll sit beside them.
2. **Explore.** Choose a floor, then a numbered destination. On the current floor you can switch **Jump there** to **Walk there**. Tap the ground to walk, a chair to sit and the stand button to get up. Try the lift, express lift, stairwell and exit doors. Tap an object or press **F** when its label appears.
3. **Keep a favorite.** Sit at a library table, open the floor guide and choose **Save our spot**. A heart marks the pair of seats. Anyone in this room can choose **Map → Our spot** on a later visit. Other friends can still use those seats. Sit there and choose **Unsave** to clear the bookmark.
4. **Study.** Press **Study**, choose your subject and clock, then start. Each person can choose a separate timer and study tool. The name tags show how long each person has been working.

| Level | Places to visit | Seats |
| --- | --- | ---: |
| G · Garden | Colorful window chairs, media booths, Accessibility Hub, palm terrace and lotus pool | 46 |
| P · Plaza | Blue lounge, Cairo gallery, campus model, glass study rooms, help desk and printer | 42 |
| 1 · Quiet | Reading hall, Writing Center, book stacks, study rooms and window desks | 40 |
| 2 · Silent | Blue dividers, study carrels, balcony and shared tables. Voice turns off here. Text chat still works. | 40 |
| 3 · Rare Books | Gerhart Reading Room, Creswell bookcases, manuscript displays, archives and reading alcoves | 28 |

| Plaza floor guide | Glimpses of Cairo |
| --- | --- |
| ![Floor guide and numbered stops](docs/guide.jpg) | ![The illustrated exhibition wall](docs/gallery.jpg) |
| **Lotus pool** | **Rare Books** |
| ![The terrace and lotus pool](docs/terrace.jpg) | ![The Gerhart reading room](docs/rare-books.jpg) |

See [the phone view](docs/auc-phone.jpg) and [a saved table on the mobile floor guide](docs/spot-phone.jpg).

Try the printer next to the help desk for a downloadable study card. The exhibition opens a set of original illustrations. A message written in the guest book or a wish made at the pool goes to your room’s temporary chat.

The library is an illustrated interpretation for studying together. Rooms, routes and seat counts are game design choices. The tour and photos guided the architecture and furniture. AUC’s descriptions of the [Learning Commons](https://www.aucegypt.edu/news/auc-library-debuts-newly-renovated-learning-commons) and [Rare Books and Special Collections Library](https://library.aucegypt.edu/ar/node/1026) informed the spaces. This is an independent project. It is unsuitable for navigating the real building.

## Temporary invitations with Cloudflare

**On your Windows computer**

1. Right-click **Study-Together-Windows.zip** and choose **Extract All**. Open the extracted folder and double-click **Start Study Together.cmd**. If you already have the Study Together desktop shortcut, double-click the bear. The café opens in your browser. **Open AUC Library.cmd** goes straight to the library.
2. Choose **Invite → Create private link**. Wait for the app to check the connection, then choose **Copy link**.
3. Paste the link into a private chat with your study partner. Leave the browser tab and the Study Together window open, and keep your computer awake.

**On your partner’s phone or computer**

Tap the whole link in your message. It opens the same room and takes your partner to your location. There’s no sign-up, code or install. If a messaging app’s browser has trouble, open the full link in Safari, Chrome or Edge. Both of you can choose **Study**. The app suggests the empty seat next to your partner when one is available.

![Invite a friend](docs/invite.jpg)

**When you finish**, choose **Sharing → End sharing**. This closes all guest links. Next time, open **Invite**, select your partner’s saved name and make a new link. That restores their outfit, goal, picture and study history. Use **Someone new** for a different person. Up to seven guests can join you with separate links using **Sharing → Invite another friend**.

- Keep each link private. Whoever has it can use that guest’s passport while sharing is on. Send the copied invitation. The address at the top of your own browser only opens on your computer.
- The Windows package includes the tools for 64-bit Windows. Sharing uses free, temporary [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), intended for testing. Availability isn’t guaranteed. If an address expires, make a new link. There’s no router setup or Cloudflare account.
- If the invitation says it’s already open, close the first copy of the page and wait a moment. If your partner gets disconnected, reopen the link while sharing is active. If your computer went to sleep or sharing ended, send a fresh link.
- If you see a brown bear named Maple while you’re alone, that’s the built-in study buddy. Your guest replaces Maple when they join.

## Run from source

The Windows ZIP above already includes everything. For a source checkout, use [Node.js](https://nodejs.org/) version 22.13 or newer and a current browser with WebGL 2. On Windows x64, double-click **Start Study Together.cmd**. It downloads a version-checked sharing helper, installs dependencies and builds the app on first use. The launcher opens [Study Together](http://localhost:3001/) on this computer.

For manual setup on Windows, macOS or Linux, run these commands in the project folder.

```sh
npm ci
npm run build
npm start
```

On Windows PowerShell use `npm.cmd` if needed. Visit [localhost on port 3001](http://localhost:3001/). To enable different-city sharing on a manual install, put [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/) on your PATH or set the `CLOUDFLARED_PATH` environment variable to the executable. On Windows x64, the launcher handles this for you. Press Ctrl+C in the terminal to stop the manual server.

**On the same Wi-Fi**, use the [manual server and room code](docs/HOSTING.md#play-on-the-same-wi-fi-without-cloudflare). For a reusable private link from different cities, use the [Windows launcher with Tailscale Serve](docs/HOSTING.md#host-from-your-pc-without-cloudflare).

**Voice is opt-in.** Open the mic on both devices, tap **Join voice**, allow access, and speak to check each input meter. Use HTTPS or localhost. See [voice troubleshooting and optional TURN](docs/VOICE.md) for device selection, reconnects and networks that block direct audio. Bring your own relay credentials if needed.

## Make yourself at home

| Action | How |
| --- | --- |
| Create your passport | Click the shirt or press **C**. Choose an animal, name it, add an optional goal, then choose **Save to passport**. |
| Change your look | Mix 10 animals, 18 hats, 10 glasses styles, 22 outfits and 12 scarves. Choose colors for fur, hats, clothes and scarves. The circular arrow in the swatches restores the original color. |
| Take a photo | Use the camera, choose one of seven poses and take your passport picture. It uses your avatar, so a webcam is never needed. |
| Walk and explore | Click or tap a floor tile, or use WASD or the arrow keys. Drag to pan, right-drag to turn and scroll to zoom. Use the center camera button to reset. |
| Travel | Press **M** or click **Map**. The library, café, garden, personal room, plaza, classroom and street are all shared within the current room. |
| Sit together | Click a chair or plaza bench, use the chair button, or press **E**. The study menu lists named seats and says who is sitting beside each one. The friends button shows everyone's locations and seats. |
| Focus | Press **Space** or **Study**. Add a subject, choose notebook or laptop and pick a stopwatch, countdown timer or Pomodoro. Select Focus for normal chat, or Do Not Disturb to leave voice and suppress interruptions. Settings also lets you change availability. |
| Finish | Click the live clock or **Finish** and end the session. Take the suggested break, start another round or walk around. Pomodoro lets you choose separate focus and break lengths. The next round starts when you are ready. |
| Plan together | Open your passport and tap **To-do lists**. Select a day for daily tasks or use **All week** for flexible tasks. Use the arrows, date picker or **Today**. Tap a friend's name to view their lists. Weeks start on Monday in the owner's local calendar. Each week holds up to 80 tasks. |
| Chat | Press **Enter**. Animated dots appear above your character as you type. Draft text stays on your device. Do Not Disturb hides others’ typing indicators and alerts. You can still open chat. |
| Emote | Press **G** or tap the hearts. Try a kiss, snuggle, blush, high five, twirl or giggle. Pick a nearby friend for paired gestures. Sit down or stand farther apart to blow a kiss. |
| View progress | Click a character or a name to see their goal, daily and weekly totals, streak, current activity and recent subjects. Flip the passport for the weekly chart, join date, stars and level. |
| Study solo | Maple, a virtual study buddy, writes in a notebook in the café until someone joins. Toggle visits in Settings. |

### Explore the map

| Bloom Garden | My Room |
| --- | --- |
| ![Pond with ducks, flowering trees and picnic tables](docs/garden.jpg) | ![Bedroom with a study desk, reading chair and sleeping cat](docs/room.jpg) |
| **Clover Plaza** | **Biscuit Street** |
| ![Bakery, fountain and study benches](docs/plaza.jpg) | ![Café terrace and double-decker bus](docs/street.jpg) |

| Honey Café | Classroom |
| --- | --- |
| ![Café tables and bakery counter](docs/cafe.jpg) | ![Classroom with twelve study chairs](docs/classroom.jpg) |

## Progress and privacy

In the Windows version the host browser stores a random profile key, appearance and preferences. Keep using the same browser and address. Clearing site data can lose access to your previous history and guest list. Guest passports are saved by the host so a new link can restore them on another device. Anyone in the room can see recent study history. Use the app with trusted friends and avoid sensitive subjects.

The Windows launcher keeps sessions, guest passports and room codes in `%LOCALAPPDATA%\Study Together`. The manual server uses `.data/` by default. Keep these folders private. Times use each person's local calendar and weeks start on Monday. Each finished session of at least one second counts toward your streak. You earn one star per started minute, and one level per full hour. Disconnecting saves the active session and releases your seat. The Windows server saves progress every 30 seconds. The online room saves active progress about once a minute. The latest 50 messages are available during the visit and are cleared when everyone leaves. The room’s optional favorite pair stays saved.

See [SERVER.md](SERVER.md) for the protocol, data lifecycle and configuration.

## Development and GitHub

```sh
npm ci
npm run dev
```

Vite prints the development address and proxies Socket.IO to port 3001. Stop a running production server on that port before starting development. For production, build the client again after edits. The server serves only `dist/` and the Socket.IO endpoint.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

To check the hosting option locally, use Node.js 22.19+ and run the following from the project folder. These checks simulate Cloudflare and use a dry run without signing in or publishing.

```sh
npm ci --prefix online --ignore-scripts
npm run build:online
npm run test:online
node online/setup.mjs --check
```

The browser tests can also use Microsoft Edge on Windows. They use a temporary database, isolated browser clients and simulated microphones. The invitation test uses a local gateway and a phone-sized browser. Automated tests never open a public tunnel.

To build the portable Windows ZIP, use Node.js 26.15.1 x64 on Windows and run `npm run build`, then `.\scripts\build-windows.ps1` in PowerShell. This bundles the verified sharing helper, Node runtime, licenses, app and server dependencies. For the separate online setup ZIP, run `.\scripts\build-online.ps1`. Both build scripts exclude saved data and check the archive. See [SERVER.md](SERVER.md) for more detail.

- `src/world.js` and `src/background.js` manage the camera, movement, animation and cached scenery. The animals and furniture use 3D geometry. `src/paint.js` gives the scenery irregular ink outlines and layered pastel washes.
- `src/avatars.js` contains the character catalog, materials and poses. `src/station.js` animates the study tools.
- `library.js` is the shared plan for all five levels. `src/library/` builds and draws the scenery, exhibition, guide and printer. `src/walk.js` routes around the furniture.
- `engine.js` shares study logic between `server.mjs` and `online/worker.js`. `online/setup.mjs` runs the Windows setup page.
- `src/main.js` manages the interface, passport and shared room state. `server.mjs` runs the room server and study log. `src/voice.js` manages audio.
- `.gitignore` excludes the local database, secrets, build output and installed packages. Review the staged files before publishing. The dependency lockfile and [third-party notices](public/THIRD-PARTY-NOTICES.txt) are included. Choose a license for your original code before distributing it for reuse.
- GitHub can host the source. Multiplayer requires the Worker or a Node process with WebSockets and a writable, persistent data directory. GitHub Pages alone cannot run the backend. Use one Node instance per database and HTTPS for remote play.

The interface takes inspiration from [PeanutStudy](https://www.peanutstudy.com/peanutstudy/). The animal models, illustrations and locations in this project were built separately.

