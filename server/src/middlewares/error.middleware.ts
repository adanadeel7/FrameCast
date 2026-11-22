import type { Request, Response, NextFunction } from "express";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  console.error("[http] error:", err.message);
  res.status(500).json({ status: "error", message: err.message });
}
