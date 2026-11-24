# FrameCast

Stream your Adobe Premiere Pro timeline live to your phone over local Wi-Fi—just scan a QR code inside Premiere to preview playback, hear audio, check social media safe zones, and control the timeline from your browser.

## How It Works

FrameCast splits live video and remote controls into two lanes routed through a local Node.js server on your machine:

```text
Premiere Pro (Adobe SRT / C++ Transmit) -> FFmpeg -> POST /ingest -> Node.js (ws /stream) -> Phone Browser (JSMpeg)
Premiere Pro UXP Panel <-------------------------------------------> Node.js (Socket.IO)  <-> Phone Remote Controls
```

- **Media Lane (`ws` + FFmpeg + JSMpeg):** Streams low-latency MPEG-TS (`mpeg1video` `yuv420p` + `mp2` audio) over `/stream`, supporting both Premiere Pro's built-in **Adobe SRT** output (via the auto-reconnecting SRT bridge) and the native C++ **Mercury Transmit** plugin (`PrSDKTransmit.h`).
- **Control Lane (`Socket.IO`):** Handles pairing, live timecode HUD, peer status, and remote commands (`PLAY_PAUSE`, `STEP_FRAME`, `ADD_MARKER`) between the phone and Premiere's UXP panel.
- **Built-In LAN Security:** Generates a random per-session pairing token embedded in the QR code, restricts `/ingest`, `/qr`, and `"uxp"` control registration strictly to loopback (`127.0.0.1`), validates incoming commands at runtime, and enforces WebSocket backpressure limits.
- **Native App Ready:** See [PROTOCOL.md](PROTOCOL.md) for the exact HTTP, WebSocket, and Socket.IO contract.

## Project Structure

```text
FrameCast/
├── FrameCast.bat             # One-click Windows launcher (relay server + auto SRT bridge)
├── install-plugin.ps1        # Installs FrameCastTransmit.prm into Premiere MediaCore
├── PROTOCOL.md               # Wire protocol spec for future native iOS/Android clients
├── server/                   # Node.js + TypeScript + Express + Socket.IO + ws relay server
├── web-client/               # Responsive mobile web player (JSMpeg, 9:16/16:9/1:1 overlays, 3-mode zoom, fullscreen, audio)
├── uxp-panel/                # Adobe Premiere Pro UXP panel (QR code + timeline DOM control + timecode)
└── transmit-plugin/          # Native C++ Premiere Pro Transmit SDK plugin (PrSDKTransmit.h) + CMake
```

## Quick Start

### 1. Install Server Dependencies (First Time Only)
```powershell
cd server
npm install
```

### 2. Run FrameCast (One Click)
Double-click **`FrameCast.bat`** at the repo root (starts the local relay server + auto-reconnecting Premiere Adobe SRT bridge on `127.0.0.1:9000`).

### 3. Connect Adobe Premiere Pro 2025
- **UXP Panel:** Open Adobe **UXP Developer Tool** → **Add Plugin** → select `uxp-panel/manifest.json` → **Load**.
- **Video + Audio Feed (Adobe SRT):** In Premiere, go to **Edit → Preferences → Playback** → enable **Mercury Transmit** → enable **Adobe SRT** (`Video Stream` + `Audio Stream`, Mode: **Caller**, Host: `127.0.0.1`, Port: `9000`).
- **Phone Player:** Scan the QR code inside Premiere's **FrameCast** panel, press **Spacebar**, and tap **Unmute**.

### 4. *(Optional)* Build the Native C++ Transmit Plugin
```powershell
cd transmit-plugin
cmake -B build -DPREMIERE_SDK_DIR="C:/path/to/Premiere_Pro_SDK"
cmake --build build --config Release
```
Run `.\install-plugin.ps1` in an Administrator PowerShell to copy `FrameCastTransmit.prm` into `C:\Program Files\Adobe\Common\Plug-ins\7.0\MediaCore\`.
