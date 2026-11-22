import http from "node:http";
import express from "express";
import type { Request, Response } from "express";
import getLanIp from "./utils/network.js";
import { setupControlSocket } from "./sockets/control.js";

const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT) || 3000;

setupControlSocket(server);

app.get("/health", (_req: Request, res: Response) => {
  try {
    const lanIp = getLanIp();
    return res.json({
      status: "ok",
      lanIp,
      url: `http://${lanIp}:${port}`,
    });
  } catch {
    return res.status(500).json({
      status: "error",
    });
  }
});

server.listen(port, "0.0.0.0", () => {
  const lanIp = getLanIp();
  console.log(`Local: http://localhost:${port}`);
  console.log(`LAN:   http://${lanIp}:${port}`);
});
