const canvas = document.getElementById("video-canvas");
const wsProtocol = location.protocol === "https:" ? "wss" : "ws";
const streamUrl = `${wsProtocol}://${location.host}/stream`;

const player = new JSMpeg.Player(streamUrl, { 
    canvas : canvas,
    autoplay : true, 
    audio : false
})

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

const socket = io();
const uxpStatus = document.getElementById("uxp-status");

socket.on("connect", () => {
  socket.emit("register", "viewer");
});

socket.on("peers", ({ uxpConnected, viewerCount }) => {
  uxpStatus.textContent = `UXP: ${uxpConnected ? "Connected" : "Disconnected"} | Viewers: ${viewerCount}`;
});

const commands = {
  "btn-play-pause": { action: "PLAY_PAUSE" },
  "btn-step-back": { action: "STEP_FRAME", direction: "backward" },
  "btn-step-fwd": { action: "STEP_FRAME", direction: "forward" },
  "btn-marker": { action: "ADD_MARKER" },
};

Object.entries(commands).forEach(([id, command]) => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("click", () => {
      socket.emit("command", command);
    });
  }
});

console.log("Connecting to stream:", streamUrl);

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
    // Fallback for iOS Safari where div.requestFullscreen is unsupported
    stage.classList.toggle("pseudo-fullscreen");
  }
  updateFsLabel();
});

document.addEventListener("fullscreenchange", updateFsLabel);