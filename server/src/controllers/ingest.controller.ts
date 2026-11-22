import type { Request, Response } from "express";

export function createIngestController(
  broadcastChunk: (chunk: Buffer) => void,
) {
  return (req: Request, res: Response) => {
    console.log("[ingest] FFmpeg stream started");

    req.on("data", (chunk: Buffer) => {
      broadcastChunk(chunk);
    });

    req.on("end", () => {
      console.log("[ingest] FFmpeg stream ended");
      res.end();
    });

    req.on("error", (err) => {
      console.error("[ingest] stream error:", err.message);
      res.status(500).end();
    });
  };
}
