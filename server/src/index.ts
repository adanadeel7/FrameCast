import { startFrameCastServer } from "./server.js";

startFrameCastServer().catch((err) => {
  console.error("[framecast] failed to start:", err);
  process.exit(1);
});
