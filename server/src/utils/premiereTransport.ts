import { spawn } from "node:child_process";

/**
 * Toggles Premiere Pro playback on Windows by focusing the Premiere Pro window
 * and sending Spacebar via WScript.Shell (works on Premiere 25.x builds where
 * UXP does not yet expose a direct play/pause DOM method).
 */
export function togglePremierePlayback() {
  if (process.platform !== "win32") return;

  const psScript = [
    "$ws = New-Object -ComObject WScript.Shell",
    "if ($ws.AppActivate('Adobe Premiere Pro')) {",
    "  Start-Sleep -Milliseconds 40",
    "  $ws.SendKeys(' ')",
    "}",
  ].join("; ");

  const child = spawn(
    "powershell.exe",
    ["-NoProfile", "-WindowStyle", "Hidden", "-Command", psScript],
    { stdio: "ignore", windowsHide: true },
  );

  child.on("error", (err) => {
    console.warn(`[transport] Failed to toggle Premiere playback: ${err.message}`);
  });
}
