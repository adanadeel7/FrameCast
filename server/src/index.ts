import crypto from "node:crypto";
import http from "node:http";
import path from "node:path";
import express from "express";
import getLanIp from "./utils/network.js";
import { setupControlSocket } from "./sockets/control.js";
import { setupStreamSocket } from "./sockets/stream.js";
import { requestLogger } from "./middlewares/logger.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import { createRouter } from "./routes/index.js";
import { startSrtBridge } from "./utils/srtBridge.js";

const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT) || 3000;
const lanIp = getLanIp();

// Cryptographically random per-session pairing token (embedded in QR code URL)
const sessionToken =
  process.env.FRAMECAST_TOKEN || crypto.randomBytes(16).toString("hex");

const allowedOrigins = [
  `http://localhost:${port}`,
  `http://127.0.0.1:${port}`,
  `http://${lanIp}:${port}`,
];

setupControlSocket(server, sessionToken, allowedOrigins);
const { broadcastChunk } = setupStreamSocket(server, sessionToken);

app.use(requestLogger);
const webClientDir = path.resolve(import.meta.dirname, "../../web-client");
app.use(express.static(webClientDir));
app.use(createRouter({ port, sessionToken, broadcastChunk }));
app.use(errorHandler);

server.listen(port, "0.0.0.0", () => {
  console.log(`Local: http://localhost:${port}`);
  console.log(`LAN:   http://${lanIp}:${port}/?token=${sessionToken}`);
  if (process.env.DISABLE_SRT_BRIDGE !== "1") {
    startSrtBridge(port);
  }
});
