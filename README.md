# MyHug Music Connect

**Control YouTube Music on your PC remotely from your smartphone.**

MyHug Music Connect is a lightweight remote music control system that connects YouTube Music running on a desktop browser with a smartphone over a local network.

Control your music without interrupting playback on your computer.

## Features

- **Remote Playback Control** — Play, pause, skip and navigate tracks.
- **Volume Control** — Adjust desktop playback volume remotely.
- **Playback Synchronization** — View current track information and playback progress.
- **Real-time Communication** — Synchronize device states through WebSocket.
- **QR Code Pairing** — Connect your smartphone with your desktop.
- **Mobile Web Interface** — Access the controller through a mobile browser.
- **Local Network Communication** — Operate without cloud infrastructure.
- **Device Authentication** — Restrict control access to paired devices.
- **Responsive Interface** — Designed for desktop and mobile screens.

## Architecture

| Component | Technology |
|---|---|
| Desktop Integration | Browser Extension |
| Extension Platform | Chrome Manifest V3 |
| Local Service | Node.js |
| Communication | WebSocket |
| Mobile Controller | Progressive Web App |
| Playback Source | YouTube Music |

## Requirements

- Windows 10 or later.
- Node.js (LTS recommended).
- Google Chrome or Microsoft Edge.
- Smartphone with a modern web browser.
- Desktop and smartphone connected to the same local network.

## Installation

1. Clone or download this repository.
2. Run `SETUP.cmd`.
3. Open Chrome or Edge.
4. Navigate to `chrome://extensions` or `edge://extensions`.
5. Enable Developer Mode.
6. Select **Load unpacked**.
7. Select the extension build directory.

## Usage

1. Open YouTube Music on your desktop browser.
2. Run `START.cmd`.
3. Open the MyHug Music Connect dashboard.
4. Scan the displayed QR code using your smartphone.
5. Complete device pairing.
6. Start controlling YouTube Music remotely.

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
- The desktop must stay awake and connected to the network.
- Some features depend on YouTube Music's web interface and may require compatibility updates.
- Remote access outside the local network is not included.

## License

See [LICENSE](LICENSE) for licensing information.
