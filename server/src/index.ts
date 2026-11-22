import http from "node:http";
import express from "express";
import getLanIp from "./utils/network.js";
import { setupControlSocket } from "./sockets/control.js";
import { setupStreamSocket } from "./sockets/stream.js";
import { requestLogger } from "./middlewares/logger.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import { createRouter } from "./routes/index.js";
import path from "node:path";
import qrRoute from "./routes/qr.routes.js";
const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT) || 3000;

setupControlSocket(server);
const { broadcastChunk } = setupStreamSocket(server);

app.use(requestLogger);
const webClientDir = path.resolve(import.meta.dirname, "../../web-client");
app.use(express.static(webClientDir));
app.use(createRouter({ port, broadcastChunk }));
app.use(errorHandler);

server.listen(port, "0.0.0.0", () => {
  const lanIp = getLanIp();
  console.log(`Local: http://localhost:${port}`);
  console.log(`LAN:   http://${lanIp}:${port}`);
});
