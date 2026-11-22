# FrameCast Wire Protocol

This document defines the exact HTTP, WebSocket, and Socket.IO contract exposed by `server/`. Any future native mobile client (Swift, Kotlin, React Native, Flutter) can connect using this spec without modifying the server or Premiere plugins.

---

## 1. HTTP Endpoints

Base URL on local Wi-Fi: `http://<LAN_IP>:3000`

### `GET /health`
Returns server health and detected LAN URL.
```json
{
  "status": "ok",
  "lanIp": "192.168.1.12",
  "url": "http://192.168.1.12:3000"
}
```

### `GET /qr`
Returns the LAN URL plus a PNG data URL of its scannable QR code (used by the Premiere UXP panel).
```json
{
  "url": "http://192.168.1.12:3000",
  "qrDataUrl": "data:image/png;base64,..."
}
```

### `POST /ingest`
Continuous raw binary MPEG-TS stream ingest (sent by FFmpeg / C++ Transmit plugin).
- **Content:** Raw MPEG-TS bytes (`mpeg1video` `yuv420p` + optional `mp2` audio).
- **Behavior:** Every incoming chunk is immediately broadcast to all connected `/stream` WebSocket clients as a binary frame.

---

## 2. Media Lane — Raw WebSocket (`/stream`)

- **URL:** `ws://<LAN_IP>:3000/stream`
- **Direction:** Server → Viewer (one-way)
- **Frame Type:** Raw Binary (`Buffer` / `Uint8Array`)
- **Payload:** Unframed MPEG-TS byte chunks (`mpeg1video` + `mp2`), compatible directly with JSMpeg or a native MPEG-TS decoder.

---

## 3. Control Lane — Socket.IO (`/socket.io/`)

- **URL:** `http://<LAN_IP>:3000` (Socket.IO v4, recommend `transports: ["websocket"]` on native/UXP clients)

### Client → Server Events

| Event | Payload | Sender |
| :--- | :--- | :--- |
| `register` | `"viewer" \| "uxp"` | Both (must emit immediately on `connect`) |
| `command` | `RemoteCommand` (see below) | `viewer` (routed to `uxp` room) |
| `status` | `TimelineStatus` (see below) | `uxp` (routed to `viewers` room) |

### Server → Client Events

| Event | Payload | Recipient |
| :--- | :--- | :--- |
| `peers` | `{ "uxpConnected": boolean, "viewerCount": number }` | All clients |
| `command` | `RemoteCommand` | `uxp` room |
| `status` | `TimelineStatus` | `viewers` room |

### Shared Payload Schemas

#### `RemoteCommand`
```ts
type RemoteCommand =
  | { action: "PLAY_PAUSE" }
  | { action: "STEP_FRAME"; direction: "forward" | "backward" }
  | { action: "ADD_MARKER"; comment?: string };
```

#### `TimelineStatus`
```ts
interface TimelineStatus {
  playing: boolean;
  sequenceName: string | null;
  timecode: string;
}
```
