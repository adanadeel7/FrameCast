import http from "node:http";
import getLanIp from "./utils/network.js";
import { createSessionAuth } from "./utils/sessionToken.js";
import { setupControlSocket } from "./sockets/control.js";
import { setupStreamSocket } from "./sockets/stream.js";
import { startSrtBridge } from "./utils/srtBridge.js";
import { createApp } from "./app.js";

export interface FrameCastServerOptions {
  port?: number;
  webClientDir?: string;
  ffmpegBin?: string;
  enableSrtBridge?: boolean;
}

export interface FrameCastServerHandle {
  port: number;
  lanIp: string;
  stop: () => Promise<void>;
}

export function startFrameCastServer(
  options: FrameCastServerOptions = {},
): Promise<FrameCastServerHandle> {
  const port = options.port ?? (Number(process.env.PORT) || 3000);
  const enableSrtBridge =
    options.enableSrtBridge ?? process.env.DISABLE_SRT_BRIDGE !== "1";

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
    ...(options.webClientDir ? { webClientDir: options.webClientDir } : {}),
  });

  // Express MUST be attached before Socket.IO so Socket.IO wraps /socket.io/ cleanly
  const server = http.createServer(app);
  const io = setupControlSocket(server, sessionAuth.verify, getAllowedOrigins);
  const stream = setupStreamSocket(server, sessionAuth.verify);
  broadcastChunk = stream.broadcastChunk;

  let stopSrt: (() => void) | null = null;

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", () => {
      const lanIp = getLanIp();
      console.log(`Local: http://localhost:${port}`);
      console.log(`LAN:   http://${lanIp}:${port} (token hidden — scan QR in Premiere)`);

      if (enableSrtBridge) {
        stopSrt = startSrtBridge(port, 9000, options.ffmpegBin);
      }

      resolve({
        port,
        lanIp,
        stop: async () => {
          stopSrt?.();
          stream.wss.close();
          await io.close();
          await new Promise<void>((res) => server.close(() => res()));
        },
      });
    });
  });
}
