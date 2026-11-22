import type { Server as HttpServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";

export function setupStreamSocket(httpServer: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    if (req.url === "/stream") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    }
  });

  wss.on("connection", (ws) => {
    console.log(`[stream] viewer connected (total: ${wss.clients.size})`);

    ws.on("close", () => {
      console.log(`[stream] viewer disconnected (total: ${wss.clients.size})`);
    });
  });

  const broadcastChunk = (chunk: Buffer) => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(chunk, { binary: true });
      }
    }
  };

  return { wss, broadcastChunk };
}
