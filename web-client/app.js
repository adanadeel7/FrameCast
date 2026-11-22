const canvas = document.getElementById("video-canvas");
const wsProtocol = location.protocol === "https:" ? "wss" : "ws";
const streamUrl = `${wsProtocol}://${location.host}/stream`;

const player = new JSMpeg.Player(streamUrl, {
  canvas,
  autoplay: true,
  audio: true,
  disableGl: false,
});
// Start muted so mobile browsers allow instant video autoplay
player.volume = 0;

// --- Toast feedback helper ---
const toastEl = document.getElementById("toast");
let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1200);
}

// --- Audio Mute / Unmute (unlocks mobile Web Audio on user tap) ---
const audioBtn = document.getElementById("btn-audio");
let isMuted = true;
audioBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  if (!isMuted && player.audioOut && typeof player.audioOut.unlock === "function") {
    player.audioOut.unlock(() => {});
  }
  player.volume = isMuted ? 0 : 1;
  audioBtn.textContent = isMuted ? "Unmute" : "Mute";
  showToast(isMuted ? "Audio muted" : "Audio unmuted");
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
const socket = io();
const uxpStatus = document.getElementById("uxp-status");
let isUxpConnected = false;
let isLocallyPaused = false;

socket.on("connect", () => {
  socket.emit("register", "viewer");
});

socket.on("peers", ({ uxpConnected, viewerCount }) => {
  isUxpConnected = uxpConnected;
  uxpStatus.textContent = `Premiere: ${uxpConnected ? "Connected" : "Disconnected"} | Viewers: ${viewerCount}`;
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

// --- Fullscreen Toggle (with iOS Safari fallback) ---
const stage = document.getElementById("stage");
const fsBtn = document.getElementById("btn-fullscreen");

function updateFsLabel() {
  const isFs =
    document.fullscreenElement === stage ||
    stage.classList.contains("pseudo-fullscreen");
  fsBtn.textContent = isFs ? "Exit" : "Fullscreen";
}

fsBtn.addEventListener("click", async () => {
  if (document.fullscreenElement === stage) {
    await document.exitFullscreen();
  } else if (stage.requestFullscreen) {
    await stage.requestFullscreen();
  } else {
    stage.classList.toggle("pseudo-fullscreen");
  }
  updateFsLabel();
});

document.addEventListener("fullscreenchange", updateFsLabel);

console.log("Connecting to stream:", streamUrl);
