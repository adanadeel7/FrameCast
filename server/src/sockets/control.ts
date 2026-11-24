import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type {
  ClientToServerEvents,
  RemoteCommand,
  ServerToClientEvents,
} from "../types/protocol.js";
import { isLoopbackAddress } from "../middlewares/loopback.middleware.js";
import { togglePremierePlayback } from "../utils/premiereTransport.js";

function sanitizeCommand(raw: unknown): RemoteCommand | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  if (obj.action === "PLAY_PAUSE") {
    return { action: "PLAY_PAUSE" };
  }

  if (
    obj.action === "STEP_FRAME" &&
    (obj.direction === "forward" || obj.direction === "backward")
  ) {
    return { action: "STEP_FRAME", direction: obj.direction };
  }

  if (obj.action === "ADD_MARKER") {
    if (typeof obj.comment === "string") {
      const trimmed = obj.comment.trim().slice(0, 200);
      return trimmed ? { action: "ADD_MARKER", comment: trimmed } : { action: "ADD_MARKER" };
    }
    return { action: "ADD_MARKER" };
  }

  return null;
}

export function setupControlSocket(
  httpServer: HttpServer,
  verifyToken: (token: string | null | undefined) => Promise<boolean>,
  getAllowedOrigins: () => string[],
) {
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const allowed = getAllowedOrigins();
        const isLanOrigin =
          typeof origin === "string" &&
          /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):\d+$/.test(
            origin,
          );
        if (
          !origin ||
          origin === "null" ||
          !origin.startsWith("http") ||
          isLanOrigin ||
          allowed.includes(origin)
        ) {
          callback(null, true);
        } else {
          console.warn(`[control] blocked CORS origin: ${origin}`);
          callback(new Error("Origin not allowed"));
        }
      },
    },
  });

  // Require valid pairing token (verified against bcrypt hash) for all non-loopback clients
  io.use(async (socket, next) => {
    const isLocal = isLoopbackAddress(socket.handshake.address);
    const token =
      typeof socket.handshake.auth?.token === "string"
        ? socket.handshake.auth.token
        : null;

    if (isLocal || (await verifyToken(token))) {
      next();
    } else {
      console.warn(
        `[control] rejected ${socket.handshake.address} (token ${token ? "mismatch" : "missing"})`,
      );
      next(new Error("Unauthorized: scan the latest QR code"));
    }
  });

  const broadcastPeers = () => {
    const uxpCount = io.sockets.adapter.rooms.get("uxp")?.size ?? 0;
    const viewerCount = io.sockets.adapter.rooms.get("viewers")?.size ?? 0;
    io.emit("peers", { uxpConnected: uxpCount > 0, viewerCount });
  };

  io.on("connection", (socket) => {
    const isLocal = isLoopbackAddress(socket.handshake.address);
    console.log(`[control] connected: ${socket.id}`);

    socket.on("register", (role) => {
      // Only loopback clients (local Premiere Pro UXP panel) may join the "uxp" room
      if (role === "uxp" && isLocal) {
        socket.join("uxp");
        console.log(`[control] registered ${socket.id} as uxp`);
      } else {
        socket.join("viewers");
        console.log(`[control] registered ${socket.id} as viewer`);
      }
      broadcastPeers();
    });

    socket.on("command", (cmd) => {
      const safeCmd = sanitizeCommand(cmd);
      if (!safeCmd) {
        console.warn(`[control] dropped invalid command from ${socket.id}`);
        return;
      }
      console.log(`[control] command from ${socket.id}:`, safeCmd);
      if (safeCmd.action === "PLAY_PAUSE") {
        togglePremierePlayback();
      }
      io.to("uxp").emit("command", safeCmd);
    });

    socket.on("status", (state) => {
      if (!isLocal) return;
      io.to("viewers").emit("status", state);
    });

    socket.on("disconnect", () => {
      console.log(`[control] disconnected: ${socket.id}`);
      broadcastPeers();
    });
  });

  return io;
}
