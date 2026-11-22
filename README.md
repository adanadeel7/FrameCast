# FrameCast

Stream your Adobe Premiere Pro timeline live to your phone over local Wi-Fi—just scan a QR code inside Premiere to preview playback, hear audio, check social media safe zones, and control the timeline from your browser.

## How It Works

FrameCast splits live video and remote controls into two lanes routed through a local Node.js server on your machine:

```text
Premiere C++ Transmit Plugin -> FFmpeg -> POST /ingest -> Node.js (ws /stream) -> Phone Browser (JSMpeg)
Premiere UXP Panel <-----------------------------------> Node.js (Socket.IO)  <-> Phone Remote Controls
```

- **Media Lane (`ws` + FFmpeg + JSMpeg):** Captures live playback frames via Premiere's Mercury Transmit API (`PrSDKTransmit.h`), encodes to low-latency MPEG-TS (`mpeg1video` `yuv420p` + `mp2`) with FFmpeg, and broadcasts raw binary chunks over `/stream`.
- **Control Lane (`Socket.IO`):** Handles pairing, live peer status, and remote commands (`PLAY_PAUSE`, `STEP_FRAME`, `ADD_MARKER`) between the phone and Premiere's UXP panel.
- **Native App Ready:** See [PROTOCOL.md](PROTOCOL.md) for the exact HTTP, WebSocket, and Socket.IO contract.

## Project Structure

```text
FrameCast/
├── server/           # Node.js + TypeScript + Express + Socket.IO + ws relay server
├── web-client/       # Responsive mobile web player (JSMpeg, 9:16/16:9/1:1 overlays, fullscreen, audio)
├── uxp-panel/        # Adobe Premiere Pro UXP panel (QR code + timeline DOM control)
├── transmit-plugin/  # Native C++ Premiere Pro Transmit SDK plugin (PrSDKTransmit.h) + CMake
└── PROTOCOL.md       # Wire protocol spec for future native iOS/Android clients
```

## Quick Start

### 1. Start the Local Relay Server
```powershell
cd server
npm install
npm run dev
```

### 2. Test Live Streaming with FFmpeg (No Premiere Required)
```powershell
ffmpeg -re -f lavfi -i testsrc=size=1280x720:rate=30 -f lavfi -i sine=frequency=440:sample_rate=44100 -f mpegts -codec:v mpeg1video -pix_fmt yuv420p -s 1280x720 -b:v 2000k -bf 0 -g 15 -codec:a mp2 -ar 44100 -ac 2 -b:a 128k http://localhost:3000/ingest
```
Open `http://<your-lan-ip>:3000` on your phone (or scan the QR code in `uxp-panel/index.html`).

### 3. Load the Premiere Pro UXP Panel
Open Adobe **UXP Developer Tool** → **Add Plugin** → select `uxp-panel/manifest.json` → **Load**.

### 4. Build the C++ Transmit Plugin
```powershell
cd transmit-plugin
cmake -B build -DPREMIERE_SDK_DIR="C:/path/to/Premiere_Pro_SDK"
cmake --build build --config Release
```
Copy `build\Release\FrameCastTransmit.prm` to `C:\Program Files\Adobe\Common\Plug-ins\7.0\MediaCore\` and enable **FrameCast** in Premiere Pro under *Preferences → Playback → Video Device*.

## Roadmap

- [x] Project structure & TypeScript server setup
- [x] **Milestone 1:** Local relay server (Socket.IO control lane, `ws` binary lane, LAN IP detection)
- [x] **Milestone 2:** Mobile web player & FFmpeg test stream over Wi-Fi + safe-zone overlays + fullscreen
- [x] **Milestone 3:** Premiere Pro UXP panel (QR code + remote timeline controls)
- [x] **Milestone 4:** Native C++ Transmit plugin + live FFmpeg capture pipeline
- [x] **Milestone 5:** Latency tuning, mobile audio unlock, and `PROTOCOL.md` for future native mobile apps
