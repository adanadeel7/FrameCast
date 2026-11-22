import type { Request, Response, NextFunction } from "express";
import QRCode from "qrcode";
import getLanIp from "../utils/network.js";

export function createQrController(port: number) {
  return async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const lanIp = getLanIp();
      const url = `http://${lanIp}:${port}`;


      const qrDataUrl = await QRCode.toDataURL(url, { width: 200, margin: 1 });
      res.setHeader("Access-Control-Allow-Origin", "*");
      return res.json({ url, qrDataUrl });
    } catch (err) {
      next(err);
    }
  };
}

