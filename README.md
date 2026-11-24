# FrameCast

Stream your Adobe Premiere Pro timeline live to your phone over local Wi-Fi. Scan a QR code inside Premiere to watch live playback with audio, check social media safe zones, switch between long-form and vertical Shorts zoom modes, and control the timeline from your phone's browser.

## Features

- **Low-Latency Live Preview:** Streams Premiere Pro playback and stereo audio over local Wi-Fi via MPEG-TS + JSMpeg (works on iOS Safari and Android Chrome with no app install).
- **QR Code Pairing:** Premiere UXP panel displays a scannable QR code with an automatic per-session pairing token.
- **Social Media Safe Zones & Zoom Modes:** Live `16:9`, `9:16`, and `1:1` crop overlays, Fullscreen mode, and a 3-mode zoom toggle (`Fit` for long-form 16:9, `9:16` for vertical Shorts/Reels, and `Fill`).
- **Remote Timeline Controls & Live Timecode:** Control Premiere from your phone (`Play / Pause`, `-1 Frame`, `+1 Frame`, `+ Marker`) and see the active sequence name and live timecode HUD.
- **LAN Security Hardened:** Per-session 128-bit pairing token, loopback-only `/ingest`, `/qr`, and `"uxp"` control endpoints, runtime command validation, and slow-viewer backpressure protection.
- **Native App Ready:** Clean HTTP, raw WebSocket (`/stream`), and Socket.IO contract documented in [PROTOCOL.md](PROTOCOL.md).

## Architecture

FrameCast separates heavy binary video from lightweight control commands across two lanes:

```text
Premiere Pro (Adobe SRT / C++ Transmit) -> FFmpeg -> POST /ingest -> Node.js (ws /stream) -> Phone Browser (JSMpeg)
Premiere Pro UXP Panel <-------------------------------------------> Node.js (Socket.IO)  <-> Phone Remote Controls
```

## Project Structure

```text
FrameCast/
├── FrameCast.bat             # One-click Windows launcher (relay server + auto SRT bridge)
├── install-plugin.ps1        # Installs FrameCastTransmit.prm into Premiere MediaCore
├── PROTOCOL.md               # Wire protocol spec for future native iOS/Android clients
├── server/                   # Node.js + TypeScript + Express + Socket.IO + ws relay server
│   └── src/
│       ├── controllers/      # health, ingest, qr
│       ├── middlewares/      # logger, loopback, error
│       ├── routes/           # Express router
│       ├── sockets/          # Socket.IO control lane & raw ws media lane
│       ├── types/            # Shared TypeScript protocol contracts
│       └── utils/            # LAN IP detection & auto-reconnecting SRT bridge
├── web-client/               # Responsive mobile web player (HTML/CSS/JS + JSMpeg)
├── uxp-panel/                # Adobe Premiere Pro UXP panel (QR code + timeline DOM control)
└── transmit-plugin/          # Native C++ Premiere Pro Transmit SDK plugin (PrSDKTransmit.h)
```

## Prerequisites

- **Node.js 20+**
- **FFmpeg** in `PATH` (`winget install Gyan.FFmpeg`)
- **Adobe Premiere Pro 2025+** & **Adobe UXP Developer Tool**
- *(Optional, for native C++ Transmit plugin)* CMake + C++17 compiler + Adobe Premiere Pro C++ SDK

## Quick Start

### 1. Install Server Dependencies (First Time Only)
```powershell
cd server
npm install
```

### 2. Launch FrameCast
Double-click **`FrameCast.bat`** at the repo root. This clears any stale process on port `3000`, starts the local relay server, and launches the auto-reconnecting FFmpeg SRT listener on `127.0.0.1:9000`.

### 3. Connect Adobe Premiere Pro
1. **Load the UXP Panel:** Open **Adobe UXP Developer Tool** → **Add Plugin** → select `uxp-panel/manifest.json` → **Load**.
2. **Enable Adobe SRT Video + Audio:** In Premiere Pro, go to **Edit → Preferences → Playback** → check **Enable Mercury Transmit** → enable both **Video Stream** and **Audio Stream** on **Adobe SRT** → click **Settings** → set **Mode: Caller**, **Host: `127.0.0.1`**, **Port: `9000`**.
3. **Watch on Your Phone:** Scan the QR code inside Premiere's **FrameCast** panel, press **Spacebar**, and tap **Unmute**.

### 4. *(Optional)* Build the Native C++ Transmit Plugin
```powershell
cd transmit-plugin
cmake -B build -DPREMIERE_SDK_DIR="C:/path/to/Premiere_Pro_SDK"
cmake --build build --config Release
```
Run `.\install-plugin.ps1` in an Administrator PowerShell to copy `FrameCastTransmit.prm` into `C:\Program Files\Adobe\Common\Plug-ins\7.0\MediaCore\`.

## Troubleshooting

- **Phone can't reach `http://<LAN_IP>:3000`:** Allow inbound TCP port `3000` in Windows Firewall (Admin PowerShell):
  ```powershell
  New-NetFirewallRule -DisplayName "FrameCast" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
  ```
- **Premiere Pro not showing in UXP Developer Tool:** Make sure Developer Mode is enabled (`C:\Program Files\Common Files\Adobe\UXP\Developer\settings.json` contains `{"developer": true}`), both Premiere Pro and UDT are launched at the same privilege level (not Admin vs. non-Admin), and **Enable Developer Mode** is checked in Premiere's **Edit → Preferences → Plugins**.
- **"Unauthorized" on phone after restarting server:** Re-scan the fresh QR code in Premiere—FrameCast generates a new pairing token on every startup.
