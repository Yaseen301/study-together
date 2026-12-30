# Voice chat

## Check both ends of the call

1. Both players should open the same room in their regular browser. Use the **HTTPS** invite for anyone on another device. The host can also use `http://localhost:3001` on the computer running the game. Plain HTTP on a Wi-Fi address can load the world while the browser blocks your microphone. [Browser microphone requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
2. Leave the AUC **Silent floor** and turn off **Do Not Disturb**. Regular **Focus** allows voice. Tap the microphone near **Invite**. Opening the panel doesn't start recording.
3. Each player taps **Join voice** and chooses **Allow** in the browser. Look under **Microphone** for your headset or built-in input. The list may show only **System default** until you grant permission.
4. Speak and check **Input level** on each device. A moving bar confirms that browser is receiving audio. The list shows whether your partner joined, muted their microphone or is still connecting.
5. Once both names show **Connected**, take turns saying something and confirming the other person can hear it. If prompted, tap **Tap to hear**. Headphones help prevent echo.

You can close the panel and keep talking. **Mute** silences your outgoing track while you listen. **Leave voice** releases your microphone. Entering the silent floor or Do Not Disturb ends voice. Rejoin manually when ready. A brief connection loss releases the microphone and tries to resume your previous voice and mute choices in the same room within 45 seconds. A reload requires fresh opt-in.

## What the status means

| What you see | What to try |
| --- | --- |
| Access blocked | Open site settings next to the address, allow microphone access for this site and reload. On Windows, also check **Settings → Privacy & security → Microphone**, including desktop app access. Each new invite domain may need permission. |
| No input or a flat meter | Check the headset mute switch, choose another **Microphone** and speak again. Check the operating system's own input test. If it also fails, reconnect the device or switch inputs there. |
| Waiting for someone | Your partner must tap **Join voice** too. Look for their name in your room. A solo study buddy cannot join voice. |
| Connected but silent | Check both input meters, mute indicators, browser tab sound and speaker selection. Tap **Tap to hear** if shown. A connection alone doesn't confirm the other microphone works. |
| Reconnecting or no audio route | Wait for the automatic retries. Try **Reconnect audio** on one device. If possible, try another network. If the meters work but two networks can't connect directly, see the relay steps below. |

## When a TURN relay is needed

The room server exchanges connection details. Google and Cloudflare STUN services help establish a direct route. Network addresses may be visible to these services and other participants. Some routers or firewalls still prevent a direct path. A [TURN relay](https://webrtc.org/getting-started/turn-server) forwards WebRTC traffic in that case. Hosting the room on a Worker or opening an HTTPS tunnel doesn't provision a voice relay.

1. Obtain access to a reachable TURN service, such as an administrator's coturn server or a managed provider. Check its fees and limits first. The game ships without a relay account.
2. Ask for **short-lived browser credentials for each participant** covering the expected call. The provider needs to supply a `turn:` or `turns:` URL, a username and a credential. Request TURN over TLS on TCP 443 as an option on networks that restrict UDP. For Cloudflare, the operator can follow [Generate credentials](https://developers.cloudflare.com/realtime/turn/generate-credentials/) and [supported ports](https://developers.cloudflare.com/realtime/turn/). Only the operator's backend should hold the long-lived key.
3. In each browser open **Voice chat → Optional TURN relay**. Paste the temporary JSON into **TURN JSON**, then tap **Use relay**. A provider's `iceServers` response, an array of TURN entries or one entry works. The following example uses placeholders.

   ```json
   {
     "urls": ["turn:relay.example:3478?transport=udp", "turns:relay.example:443?transport=tcp"],
     "username": "temporary-user",
     "credential": "temporary-password"
   }
   ```

4. Join voice if needed. **TURN configured** means the browser accepted the format. **Connected · TURN** indicates the selected route uses a relay. **Connected · direct** means the browser found a direct route. Browsers that omit route details may show only **Connected**.

Never paste a provider API key into the game or send credentials in chat. The game keeps these settings in the current tab's memory. **Remove relay**, switching rooms or refreshing clears them. If credentials expire, obtain new temporary credentials.

## Local verification

Run `node --test tests/voice.browser.mjs` after installing the project dependencies and Playwright Chromium or Microsoft Edge. Two isolated browser clients use synthetic microphone tracks and the real local signaling server. The test checks input level, nonzero inbound audio energy, playback state, switching devices, mute, reconnect, privacy modes and a simulated permission denial. It disables external ICE services. A real headset, internet route and TURN provider still need the two-device check above.
