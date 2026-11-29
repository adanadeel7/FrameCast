import path from "node:path";
import express from "express";
import { requestLogger } from "./middlewares/logger.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import { createRouter } from "./routes/index.js";
import type { SessionAuth } from "./utils/sessionToken.js";

interface AppDeps {
  port: number;
  sessionAuth: SessionAuth;
  broadcastChunk: (chunk: Buffer) => void;
  webClientDir?: string;
}

export function createApp({
  port,
  sessionAuth,
  broadcastChunk,
  webClientDir,
}: AppDeps) {
  const app = express();
  const staticDir =
    webClientDir || path.resolve(import.meta.dirname, "../../web-client");

  app.use(requestLogger);
  app.use(express.static(staticDir));
  app.use(createRouter({ port, sessionAuth, broadcastChunk }));
  app.use(errorHandler);

  return app;
}
