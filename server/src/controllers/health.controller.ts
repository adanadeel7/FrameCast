import type { Request, Response } from "express";
import getLanIp from "../utils/network.js";

export function createHealthController(port: number) {
  return (_req: Request, res: Response) => {
    const lanIp = getLanIp();
    res.json({
      status: "ok",
      lanIp,
      url: `http://${lanIp}:${port}`,
    });
  };
}
