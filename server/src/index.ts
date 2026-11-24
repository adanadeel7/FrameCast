import http from "node:http";
import getLanIp from "./utils/network.js";
import { createSessionAuth } from "./utils/sessionToken.js";
import { setupControlSocket } from "./sockets/control.js";
import { setupStreamSocket } from "./sockets/stream.js";
import { startSrtBridge } from "./utils/srtBridge.js";
import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 3000;
const sessionAuth = createSessionAuth();

const getAllowedOrigins = () => [
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`,
  `http://${getLanIp()}:${port}`,
];

let broadcastChunk = (_chunk: Buffer) => {};

const app = createApp({
  port,
  sessionAuth,
  broadcastChunk: (chunk) => broadcastChunk(chunk),
});

// Express MUST be attached before Socket.IO so Socket.IO wraps /socket.io/ cleanly
const server = http.createServer(app);
setupControlSocket(server, sessionAuth.verify, getAllowedOrigins);
({ broadcastChunk } = setupStreamSocket(server, sessionAuth.verify));

server.listen(port, "0.0.0.0", () => {
  const lanIp = getLanIp();
  console.log(`Local: http://localhost:${port}`);
  console.log(`LAN:   http://${lanIp}:${port} (token hidden — scan QR in Premiere)`);
  if (process.env.DISABLE_SRT_BRIDGE !== "1") {
    startSrtBridge(port);
  }
});
