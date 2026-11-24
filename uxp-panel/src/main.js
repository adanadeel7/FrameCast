const SERVER_URL = "http://localhost:3000";

const statusBadge = document.getElementById("server-status");
const qrImage = document.getElementById("qr-image");
const qrPlaceholder = document.getElementById("qr-placeholder");
const lanUrlEl = document.getElementById("lan-url");
const viewerCountEl = document.getElementById("viewer-count");
const commandLog = document.getElementById("command-log");
const reconnectBtn = document.getElementById("btn-reconnect");

function appendLog(msg) {
  commandLog.textContent =
    `${new Date().toLocaleTimeString()} ${msg}\n` + commandLog.textContent;
}

async function loadQrCode() {
  try {
    const res = await fetch(`${SERVER_URL}/qr`);
    const data = await res.json();

    lanUrlEl.textContent = data.url;
    qrImage.src = data.qrDataUrl;
    qrImage.style.display = "block";
    qrPlaceholder.style.display = "none";
  } catch (err) {
    appendLog(`QR fetch failed: ${err.message}`);
  }
}

const socket = io(SERVER_URL, { transports: ["websocket"] });

socket.on("connect", () => {
  statusBadge.textContent = "Connected";
  statusBadge.classList.add("connected");
  socket.emit("register", "uxp");
  loadQrCode();
  appendLog("Connected to FrameCast server");
});

socket.on("disconnect", () => {
  statusBadge.textContent = "Disconnected";
  statusBadge.classList.remove("connected");
  appendLog("Disconnected from server");
});

socket.on("peers", ({ viewerCount }) => {
  viewerCountEl.textContent = `Phones Connected: ${viewerCount}`;
});

socket.on("command", async (cmd) => {
  appendLog(`CMD -> ${JSON.stringify(cmd)}`);
  try {
    const result = await executePremiereCommand(cmd);
    appendLog(`PPRO -> ${result}`);
  } catch (err) {
    appendLog(`PPRO ERR -> ${err.message}`);
  }
});

reconnectBtn.addEventListener("click", () => {
  socket.connect();
  loadQrCode();
});

// Broadcast live active sequence name & timecode to connected phones
setInterval(async () => {
  if (!socket.connected) return;
  const state = await getTimelineStatus();
  if (state) {
    socket.emit("status", state);
  }
}, 500);
