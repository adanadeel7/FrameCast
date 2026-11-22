import { Router } from "express";
import { createHealthController } from "../controllers/health.controller.js";
import { createIngestController } from "../controllers/ingest.controller.js";
import { createQrController } from "../controllers/qr.controller.js";

interface RouterDeps {
  port: number;
  broadcastChunk: (chunk: Buffer) => void;
}

export function createRouter({ port, broadcastChunk }: RouterDeps) {
  const router = Router();

  router.get("/health", createHealthController(port));
  router.get("/qr", createQrController(port));
  router.post("/ingest", createIngestController(broadcastChunk));

  return router;
}
