import type { Request, Response, NextFunction } from "express";
import QRCode from "qrcode";
import getLanIp from "../utils/network.js";

export function createQrController(port: number, sessionToken: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lanIp = getLanIp();
      const url = `http://${lanIp}:${port}/?token=${sessionToken}`;
      const qrDataUrl = await QRCode.toDataURL(url, { width: 200, margin: 1 });

      // Only allow UXP / local file preview origin (never arbitrary web origins)
      const origin = req.headers.origin;
      if (origin === "null" || origin === `http://localhost:${port}` || origin === `http://127.0.0.1:${port}`) {
        res.setHeader("Access-Control-Allow-Origin", origin);
      }

      return res.json({ url, qrDataUrl });
    } catch (err) {
      next(err);
    }
  };
}
