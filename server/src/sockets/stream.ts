import type { Server as HttpServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { isLoopbackAddress } from "../middlewares/loopback.middleware.js";

const MAX_BUFFERED_BYTES = 2 * 1024 * 1024; // 2 MB backpressure limit per viewer

export function setupStreamSocket(
  httpServer: HttpServer,
  verifyToken: (token: string | null | undefined) => Promise<boolean>,
) {
  const wss = new WebSocketServer({ noServer: true });

  // Only intercept "/stream" upgrades so Socket.IO's "/socket.io" path is untouched
  httpServer.on("upgrade", (req, socket, head) => {
    const parsedUrl = new URL(req.url ?? "", "http://localhost");
    if (parsedUrl.pathname !== "/stream") return;

    const token = parsedUrl.searchParams.get("token");
    const isLocal = isLoopbackAddress(req.socket.remoteAddress);

    void (async () => {
      const authorized = isLocal || (await verifyToken(token));
      if (!authorized) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    })();
  });

  wss.on("connection", (ws) => {
    console.log(`[stream] viewer connected (total: ${wss.clients.size})`);

    ws.on("close", () => {
      console.log(`[stream] viewer disconnected (total: ${wss.clients.size})`);
    });
  });

  const broadcastChunk = (chunk: Buffer) => {
    for (const client of wss.clients) {
      if (
        client.readyState === WebSocket.OPEN &&
        client.bufferedAmount < MAX_BUFFERED_BYTES
      ) {
        client.send(chunk, { binary: true });
      }
    }
  };

  return { wss, broadcastChunk };
}
