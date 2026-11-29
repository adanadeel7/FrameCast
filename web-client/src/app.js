const canvas = document.getElementById("video-canvas");
const urlToken = new URLSearchParams(location.search).get("token");
if (urlToken) {
  sessionStorage.setItem("framecast_token", urlToken);
  history.replaceState(null, "", location.pathname);
}
const token = urlToken || sessionStorage.getItem("framecast_token") || "";
const wsProtocol = location.protocol === "https:" ? "wss" : "ws";
const streamUrl = `${wsProtocol}://${location.host}/stream?token=${encodeURIComponent(token)}`;

let hasAudioStream = false;

const player = new JSMpeg.Player(streamUrl, {
  canvas,
  autoplay: true,
  audio: true,
  disableGl: false,
  disableWebAssembly: false,
  pauseWhenHidden: false,
  videoBufferSize: 1024 * 1024,
  audioBufferSize: 256 * 1024,
  onVideoDecode: () => {
    if (canvas.width && canvas.height) {
      document.documentElement.style.setProperty("--vid-w", String(canvas.width));
      document.documentElement.style.setProperty("--vid-h", String(canvas.height));
    }
  },
  onAudioDecode: () => {
    hasAudioStream = true;
  },
});
player.volume = 0;

// --- Toast feedback helper ---
const toastEl = document.getElementById("toast");
let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
}

// --- Audio Mute / Unmute (synchronous unlock + resume for mobile Chrome/Safari) ---
const audioBtn = document.getElementById("btn-audio");
let isMuted = true;

function unlockWebAudio() {
  if (!player.audioOut) return;
  if (typeof player.audioOut.unlock === "function") {
    player.audioOut.unlock(() => {});
  }
  if (player.audioOut.context && player.audioOut.context.state === "suspended") {
    player.audioOut.context.resume().catch(() => {});
  }
  player.audioOut.unlocked = true;
}

// Unlock WebAudio on the user's very first tap anywhere on the page
document.addEventListener("pointerdown", unlockWebAudio, { once: true });

audioBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  if (!isMuted) {
    unlockWebAudio();
  }
  const vol = isMuted ? 0 : 1;
  player.volume = vol;
  if (player.audioOut && player.audioOut.gain && player.audioOut.gain.gain) {
    player.audioOut.gain.gain.value = vol;
  }
  audioBtn.textContent = isMuted ? "Unmute" : "Mute";
  if (!isMuted && !hasAudioStream) {
    showToast("No audio in stream — check Audio Stream in Premiere SRT");
  } else {
    showToast(isMuted ? "Audio muted" : "Audio unmuted");
  }
});

// --- Safe-Zone Overlays (16:9, 9:16, 1:1, Off) ---
const safeZone = document.getElementById("safe-zone");
const ratioButtons = document.querySelectorAll("[data-ratio]");

ratioButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    ratioButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const ratio = btn.dataset.ratio;
    if (ratio === "off") {
      safeZone.classList.add("hidden");
    } else {
      safeZone.classList.remove("hidden");
      safeZone.style.aspectRatio = ratio;
    }
  });
});

// --- Socket.IO Control Lane ---
const socket = io({ auth: { token } });
const uxpStatus = document.getElementById("uxp-status");
const timecodeHud = document.getElementById("timecode-hud");
let isUxpConnected = false;
let isLocallyPaused = false;

socket.on("connect", () => {
  socket.emit("register", "viewer");
});

socket.on("connect_error", (err) => {
  uxpStatus.textContent = err.message || "Unauthorized — Scan QR code";
  showToast(err.message || "Scan the latest QR code in Premiere");
});

socket.on("peers", ({ uxpConnected, viewerCount }) => {
  isUxpConnected = uxpConnected;
  uxpStatus.textContent = `Premiere: ${uxpConnected ? "Connected" : "Disconnected"} | Viewers: ${viewerCount}`;
});

socket.on("status", ({ sequenceName, timecode }) => {
  timecodeHud.textContent = sequenceName
    ? `${sequenceName} • ${timecode}`
    : timecode;
});

const commands = {
  "btn-play-pause": { action: "PLAY_PAUSE" },
  "btn-step-back": { action: "STEP_FRAME", direction: "backward" },
  "btn-step-fwd": { action: "STEP_FRAME", direction: "forward" },
  "btn-marker": { action: "ADD_MARKER" },
};

Object.entries(commands).forEach(([id, command]) => {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener("click", () => {
    socket.emit("command", command);

    // Local preview fallback: freeze/resume JSMpeg when Premiere isn't connected
    if (command.action === "PLAY_PAUSE" && !isUxpConnected) {
      isLocallyPaused = !isLocallyPaused;
      if (isLocallyPaused) {
        player.pause();
        showToast("Paused (local preview)");
      } else {
        player.play();
        showToast("Resumed (local preview)");
      }
      return;
    }

    showToast(`Sent: ${command.action}`);
  });
});

// --- 3-Mode Zoom Cycle: Fit (Long-Form 16:9) -> Shorts 9:16 -> Fill (Cover) ---
const stage = document.getElementById("stage");
const fillBtn = document.getElementById("btn-fill");
const fsBtn = document.getElementById("btn-fullscreen");

const zoomModes = [
  { key: "fit", label: "Zoom: Fit", toast: "Long-Form (16:9 Fit)" },
  { key: "shorts", label: "Zoom: 9:16", toast: "Shorts / Reels (9:16 Zoom)" },
  { key: "fill", label: "Zoom: Fill", toast: "Fill Screen (Cover)" },
];
let zoomIndex = 0;

fillBtn.addEventListener("click", () => {
  zoomIndex = (zoomIndex + 1) % zoomModes.length;
  const mode = zoomModes[zoomIndex];

  stage.classList.remove("mode-shorts", "mode-fill");
  if (mode.key === "shorts") stage.classList.add("mode-shorts");
  if (mode.key === "fill") stage.classList.add("mode-fill");

  fillBtn.textContent = mode.label;
  showToast(mode.toast);
});

function isInFullscreen() {
  return Boolean(
    document.fullscreenElement === stage ||
    document.webkitFullscreenElement === stage ||
    stage.classList.contains("pseudo-fullscreen")
  );
}

function updateFsState() {
  const active = isInFullscreen();
  document.body.classList.toggle("is-fullscreen", active);
  fsBtn.textContent = active ? "Exit" : "Fullscreen";
}

fsBtn.addEventListener("click", async () => {
  if (isInFullscreen()) {
    stage.classList.remove("pseudo-fullscreen");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
    } catch {}
    updateFsState();
    return;
  }

  try {
    if (stage.requestFullscreen) {
      await stage.requestFullscreen();
    } else if (stage.webkitRequestFullscreen) {
      stage.webkitRequestFullscreen();
    } else {
      stage.classList.add("pseudo-fullscreen");
    }
  } catch {
    stage.classList.add("pseudo-fullscreen");
  }
  updateFsState();
});

document.addEventListener("fullscreenchange", updateFsState);
document.addEventListener("webkitfullscreenchange", updateFsState);

console.log("Connecting to stream:", streamUrl);
