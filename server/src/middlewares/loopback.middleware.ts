import type { Request, Response, NextFunction } from "express";

export function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  return addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
}

export function requireLoopback(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!isLoopbackAddress(req.socket.remoteAddress)) {
    res.status(403).json({ status: "forbidden", message: "Loopback access only" });
    return;
  }
  next();
}
