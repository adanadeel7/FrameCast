import { Router } from "express";
import { createHealthController } from "../controllers/health.controller.js";
import { createIngestController } from "../controllers/ingest.controller.js";

interface RouterDeps {
  port: number;
  broadcastChunk: (chunk: Buffer) => void;
}

export function createRouter({ port, broadcastChunk }: RouterDeps) {
  const router = Router();

  router.get("/health", createHealthController(port));
  router.post("/ingest", createIngestController(broadcastChunk));

  return router;
}
