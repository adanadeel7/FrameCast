import { spawn } from "node:child_process";

/**
 * Spawns an auto-reconnecting FFmpeg SRT listener that bridges
 * Premiere Pro's built-in "Adobe SRT" output (127.0.0.1:9000)
 * straight into our local `/ingest` endpoint.
 */
export function startSrtBridge(
  port: number,
  srtPort = 9000,
  ffmpegBin = process.env.FFMPEG_PATH || "ffmpeg",
) {
  let stopped = false;
  let activeChild: ReturnType<typeof spawn> | null = null;

  const launch = () => {
    if (stopped) return;

    const args = [
      "-hide_banner",
      "-loglevel", "warning",
      "-fflags", "nobuffer",
      "-flags", "low_delay",
      "-i", `srt://127.0.0.1:${srtPort}?mode=listener`,
      "-map", "0:v:0",
      "-map", "0:a:0?",
      "-f", "mpegts",
      "-codec:v", "mpeg1video",
      "-pix_fmt", "yuv420p",
      "-vf", "scale=w=960:h=960:force_original_aspect_ratio=decrease,scale=trunc(iw/16)*16:trunc(ih/16)*16",
      "-r", "30",
      "-q:v", "4",
      "-bf", "0",
      "-g", "30",
      "-threads", "4",
      "-codec:a", "mp2",
      "-ar", "44100",
      "-ac", "2",
      "-b:a", "128k",
      "-muxdelay", "0",
      `http://127.0.0.1:${port}/ingest`,
    ];

    const child = spawn(ffmpegBin, args, {
      stdio: ["ignore", "ignore", "pipe"],
      windowsHide: true,
    });
    activeChild = child;

    child.stderr.on("data", (data: Buffer) => {
      const msg = data.toString().trim();
      if (msg) console.log(`[srt-bridge] ${msg}`);
    });

    child.on("error", (err) => {
      console.error(`[srt-bridge] Failed to start ffmpeg (${ffmpegBin}): ${err.message}`);
    });

    child.on("close", () => {
      activeChild = null;
      if (!stopped) {
        setTimeout(launch, 1500);
      }
    });
  };

  console.log(`[srt-bridge] Listening for Premiere Adobe SRT on 127.0.0.1:${srtPort}`);
  launch();

  return () => {
    stopped = true;
    if (activeChild && !activeChild.killed) {
      activeChild.kill();
    }
  };
}
