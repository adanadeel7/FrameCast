import { Router } from "express";
import { createHealthController } from "../controllers/health.controller.js";
import { createIngestController } from "../controllers/ingest.controller.js";
import { createQrController } from "../controllers/qr.controller.js";
import { requireLoopback } from "../middlewares/loopback.middleware.js";

interface RouterDeps {
  port: number;
  sessionToken: string;
  broadcastChunk: (chunk: Buffer) => void;
}

export function createRouter({ port, sessionToken, broadcastChunk }: RouterDeps) {
  const router = Router();

  router.get("/health", createHealthController(port));
  router.get("/qr", requireLoopback, createQrController(port, sessionToken));
  router.post("/ingest", requireLoopback, createIngestController(broadcastChunk));

  return router;
}
