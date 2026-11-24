import type { Request, Response, NextFunction } from "express";
import QRCode from "qrcode";
import getLanIp from "../utils/network.js";
import type { SessionAuth } from "../utils/sessionToken.js";

function isAllowedQrOrigin(origin: string | undefined, port: number): boolean {
  if (!origin) return false;
  return (
    origin === "null" ||
    !origin.startsWith("http") ||
    origin === `http://localhost:${port}` ||
    origin === `http://127.0.0.1:${port}`
  );
}

export function createQrController(port: number, sessionAuth: SessionAuth) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lanIp = getLanIp();
      const displayUrl = `http://${lanIp}:${port}`;
      const pairingUrl = sessionAuth.buildPairingUrl(lanIp, port);
      const qrDataUrl = await QRCode.toDataURL(pairingUrl, { width: 200, margin: 1 });

      const origin = req.headers.origin;
      if (isAllowedQrOrigin(origin, port)) {
        res.setHeader("Access-Control-Allow-Origin", origin!);
      }

      // Return the clean display URL (token stays hidden inside the QR image)
      return res.json({ url: displayUrl, qrDataUrl });
    } catch (err) {
      next(err);
    }
  };
}
