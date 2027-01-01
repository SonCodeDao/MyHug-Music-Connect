# MyHug Music Connect

**Control YouTube Music on your PC remotely from your smartphone.**

MyHug Music Connect runs a dedicated YouTube Music window on the PC and serves a phone-friendly controller over the local network. The phone controls the real YouTube Music session in that desktop window.

Control your music without interrupting playback on your computer.

## Features

- **Remote Playback Control** — Play, pause, skip and navigate tracks.
- **Volume Control** — Adjust desktop playback volume remotely.
- **Playback Options** — Shuffle, repeat, and like controls are available from the phone.
- **Playback Synchronization** — View current track information and playback progress.
- **YouTube Music Search** — Search from the phone and play a result on the PC.
- **Queue and Playlists** — View the current queue, add search results to it, and open playlists from the signed-in YouTube Music library.
- **Real-time Communication** — Synchronize device states through WebSocket.
- **QR Code Pairing** — Connect your smartphone with your desktop.
- **Mobile Web Interface** — Access the controller through a mobile browser.
- **Local Network Communication** — Operate without cloud infrastructure.
- **Device Authentication** — Restrict control access to paired devices.
- **Responsive Interface** — Designed for desktop and mobile screens.

## Architecture

| Component | Technology |
|---|---|
| Desktop Integration | Dedicated Chrome session controlled by the local Node.js host |
| Local Service | Node.js |
| Communication | WebSocket |
| Mobile Controller | Progressive Web App |
| Playback Source | YouTube Music |

## Requirements

- Windows 10 or later.
- Node.js (LTS recommended).
- Google Chrome.
- Smartphone with a modern web browser.
- Desktop and smartphone connected to the same local network.

## Installation

1. Clone or download this repository.
2. Install Node.js 20 or newer and Google Chrome.
3. Run `SETUP.cmd`.
4. Run `START.cmd`. MyHug opens YouTube Music in a separate Chrome profile. Sign in to YouTube Music in that window once; MyHug keeps that session in its own profile.

## Usage

1. Keep the Chrome window opened by MyHug running and sign in to YouTube Music there.
2. Open the local dashboard and scan its QR code with your phone. The QR pairing skips the PIN; the dashboard PIN is only for manual address entry.
3. Search, play, adjust playback, open the queue, or choose a playlist from the phone web page.

For subsequent sessions, run `START.cmd` and reopen the controller on your smartphone.

## Network

MyHug Music Connect operates over a local network.

Both devices must be connected to the same Wi-Fi or accessible local network.

No cloud server or external tunneling service is required.

## Security

- Local network communication.
- Authenticated device pairing.
- Restricted control access.
- No Google account password collection.
- No independent audio hosting or redistribution.

## Limitations

- The desktop browser must remain running.
- YouTube Music must remain open.
- Personal playlists require signing in to YouTube Music in MyHug's Chrome window.
- The desktop must stay awake and connected to the network.
- Some features depend on YouTube Music's web interface and may require compatibility updates.
- Remote access outside the local network is not included.

## License

See [LICENSE](LICENSE) for licensing information.
