import crypto from "node:crypto";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 10;

export interface SessionAuth {
  buildPairingUrl: (lanIp: string, port: number) => string;
  verify: (candidate: string | null | undefined) => Promise<boolean>;
}

/**
 * Generates a private per-session pairing token and verifies incoming
 * clients against its bcrypt hash without ever exposing the raw token
 * to logs or other modules.
 */
export function createSessionAuth(): SessionAuth {
  const rawToken =
    process.env.FRAMECAST_TOKEN || crypto.randomBytes(16).toString("hex");
  const tokenHash = bcrypt.hashSync(rawToken, BCRYPT_ROUNDS);

  return {
    buildPairingUrl(lanIp: string, port: number): string {
      return `http://${lanIp}:${port}/?token=${rawToken}`;
    },

    async verify(candidate: string | null | undefined): Promise<boolean> {
      if (!candidate || typeof candidate !== "string") return false;
      return bcrypt.compare(candidate, tokenHash);
    },
  };
}
