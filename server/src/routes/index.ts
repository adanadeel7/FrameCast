import { Router } from "express";
import { createHealthController } from "../controllers/health.controller.js";
import { createIngestController } from "../controllers/ingest.controller.js";
import { createQrController } from "../controllers/qr.controller.js";
import { requireLoopback } from "../middlewares/loopback.middleware.js";
import type { SessionAuth } from "../utils/sessionToken.js";

interface RouterDeps {
  port: number;
  sessionAuth: SessionAuth;
  broadcastChunk: (chunk: Buffer) => void;
}

export function createRouter({ port, sessionAuth, broadcastChunk }: RouterDeps) {
  const router = Router();

  router.get("/health", createHealthController(port));
  router.get("/qr", requireLoopback, createQrController(port, sessionAuth));
  router.post("/ingest", requireLoopback, createIngestController(broadcastChunk));

  return router;
}
