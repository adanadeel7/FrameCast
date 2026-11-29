import { spawn } from "node:child_process";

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
