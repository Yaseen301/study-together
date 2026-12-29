# Run Study Together

| How you want to play | Who needs setup | Does your host PC need to stay awake? |
| --- | --- | --- |
| [Play on this PC](#play-on-this-pc) | You, once | Yes |
| [Play on the same Wi-Fi](#play-on-the-same-wi-fi-without-cloudflare) | The host installs Node.js once | Yes |
| [Host from your PC without Cloudflare](#host-from-your-pc-without-cloudflare) | Both players install Tailscale once | Yes |
| [Host on Cloudflare](#host-on-cloudflare) | One person publishes once | No |

Get the Windows packages from the [latest release](https://github.com/Yaseen301/study-together/releases/latest). The Windows packages include an illustrated **Start here.html** guide. Keep the extracted folder intact so the launchers can find their files.

## Play on this PC

1. Download **Study-Together-Windows.zip**, then right-click it and choose **Extract All**.
2. In the extracted folder, double-click **Open AUC Library.cmd** to go straight to the library or **Start Study Together.cmd** to start at the café.
3. Keep the Study Together window open. If the browser does not open automatically, visit the [local AUC lounge](http://localhost:3001/?place=auc).
4. Click a chair, choose **Study**, enter a subject, and start your clock. Use the shirt button to personalize your avatar.

![The AUC Library with the location and study controls visible](auc.jpg)

## Host from your PC without Cloudflare

Tailscale Serve gives your game a private HTTPS address. The game and its study database stay on your PC. Both players connect to the same Tailscale network before opening the link in their browsers. The free Personal plan covers two players. [Tailscale pricing](https://tailscale.com/pricing)

1. On your Windows PC, follow **Play on this PC** and leave **Start Study Together.cmd** or **Open AUC Library.cmd** running.
2. Install Tailscale on your PC and sign in. In the Tailscale admin console, open **Users → Invite external users** and invite your study partner as a **Member**. They accept, install Tailscale on the device they want to study from, and connect to your network. [Tailscale downloads](https://tailscale.com/download) · [Invite instructions](https://tailscale.com/docs/features/sharing/how-to/invite-any-user)
3. On the host PC, open **PowerShell** and run this command. If Tailscale prompts for HTTPS setup, complete the prompt and rerun the command. [Tailscale Serve reference](https://tailscale.com/docs/reference/tailscale-cli/serve)

   ```powershell
   tailscale serve --bg http://127.0.0.1:3001
   ```

4. Copy the `https://…ts.net` address the command prints and open it on your PC. In the game, choose **Invite → Create a new room**. Choose **Invite → Copy invite** to get the complete address with its `?room=…` suffix.
5. Send the complete room address to your partner and both bookmark it. To meet again, run **Start Study Together.cmd** if the game is closed, connect both devices to Tailscale, and open the bookmark. Tailscale Serve resumes after a reboot with `--bg`. The host PC and game must be running. [Tailscale restart behavior](https://tailscale.com/docs/reference/tailscale-cli/serve#effects-of-rebooting-and-restarting)

Use the `.ts.net` address every time so each browser keeps its own passport. You can make another room from that same address and share its new room code. The **Create private link** button in the local `localhost` tab is for the separate Cloudflare Quick Tunnel option.

![Study Together running in a phone-sized browser](auc-phone.jpg)

## Host on Cloudflare

One person publishes the game. Both players can then use the same invite from a browser, even when the original PC is off. Workers Free includes limits for requests and database storage. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)

1. Download **Study-Together-Online-Setup.zip**, right-click it, and select **Extract All**.
2. Double-click **Set up our link.cmd** and keep the setup window open. Choose **Sign in to Cloudflare**. Finish the Cloudflare sign-in or account setup in the browser and allow access.
3. Return to the **Our private link** setup tab, select your Workers Free account, and click **Publish my room**. If Cloudflare asks you to register a `workers.dev` name, pick an available name in the Cloudflare dashboard, return to setup, and try **Publish my room** again.
4. When setup says **Your link is ready**, choose **Copy our private link** and share it privately. Both of you should bookmark the entire link, including the part after `#`. Anyone with the full link can join. The base web address opens a public page where visitors can paste an invitation.
5. Open the bookmark on future visits. Use the same browser to keep your passport and study history. Reopen **Set up our link.cmd** to retrieve the invitation or publish an update to the same address.

![Cloudflare setup wizard with the Sign in to Cloudflare button](setup.jpg)

If the wizard shows **Check again**, use it to verify the saved deployment. If the game’s **Create private link** button says the new address did not open, that was the temporary tunnel. Use **Set up our link.cmd** for a hosted room or the Tailscale steps above for PC hosting.

## Play on the same Wi-Fi without Cloudflare

1. Download or clone the [source repository](https://github.com/Yaseen301/study-together) and install [Node.js](https://nodejs.org/) 22.13 or later.
2. Open PowerShell in the repository folder and run:

   ```powershell
   npm.cmd ci
   npm.cmd run build
   npm.cmd start
   ```

3. On the host PC, open [localhost on port 3001](http://localhost:3001). Open **Invite → More room options → Copy invite** and send the Wi-Fi address to the other person on the same network. If needed, they can enter the six-character code through **Join a room**.
4. Keep the server running while you play. A home network that allows devices to communicate works for this setup. Voice requires localhost or HTTPS in most browsers.

## Keep your study history

| How you run the game | Where progress is stored |
| --- | --- |
| Windows launcher, including Tailscale | `%LOCALAPPDATA%\Study Together\study.sqlite` on the host PC |
| Manual server with `npm start` | `.data/study.sqlite` in the project folder by default |
| Cloudflare Workers | The room’s SQLite Durable Object |

Rooms and completed sessions survive server restarts. For each player, keep the same browser and site address to preserve access to their passport. Study time follows each person’s calendar, and studying on consecutive days builds a streak. A different address, a new browser profile, or a Cloudflare deployment starts a separate passport. Stop the PC server before copying the database for a private backup. For Cloudflare, keep `%LOCALAPPDATA%\Study Together\room-setup.json` private so you can retrieve and update the same room.

See [SERVER.md](../SERVER.md) for source setup, configuration, and packaging.
