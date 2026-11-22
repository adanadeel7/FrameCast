import type {Server as HttpServer} from "node:http"
import { Server } from "socket.io"

import type { 
    ClientToServerEvents, 
    ServerToClientEvents
} from "../types/protocol.js"


export function setupControlSocket(httpServer : HttpServer) { 
        const io = new Server<ClientToServerEvents,ServerToClientEvents>(httpServer, { 
            cors : {origin: "*"},
        })


        const broadcastPeers = () => {
                const uxpCount = io.sockets.adapter.rooms.get("uxp")?.size ?? 0;
                const viewerCount = io.sockets.adapter.rooms.get("viewers")?.size ?? 0;

                io.emit("peers", { uxpConnected: uxpCount > 0, viewerCount });
        };

        io.on("connection", (socket) => {
    console.log(`[control] connected: ${socket.id}`);
    socket.on("register", (role) => {

        if (role === "uxp") { 
                socket.join("uxp")
        } else { 
            socket.join("viewers")
        }
        console.log(`[control] registered ${socket.id} as ${role}`);
        broadcastPeers()
    });
    socket.on("command", (cmd) => {
      console.log(`[control] command from ${socket.id}:`, cmd);
      io.to("uxp").emit("command", cmd);
    });
    socket.on("status", (state) => {
      io.to("viewers").emit("status", state);
    });
    socket.on("disconnect", () => {
      console.log(`[control] disconnected: ${socket.id}`);
        broadcastPeers()
    });
  });
  return io;
}


