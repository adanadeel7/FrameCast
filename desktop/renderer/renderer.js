const SERVER_URL = "http://localhost:3000";

const statusBadge = document.getElementById("status-badge");
const qrImg = document.getElementById("qr-img");
const qrLoading = document.getElementById("qr-loading");
const lanUrlEl = document.getElementById("lan-url");
const refreshBtn = document.getElementById("btn-refresh");

async function loadStatusAndQr() {
  try {
    const res = await fetch(`${SERVER_URL}/qr`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    statusBadge.textContent = "Server Live";
    statusBadge.classList.add("online");
    lanUrlEl.textContent = data.url;
    qrImg.src = data.qrDataUrl;
    qrImg.style.display = "block";
    qrLoading.style.display = "none";
  } catch {
    statusBadge.textContent = "Connecting...";
    statusBadge.classList.remove("online");
    setTimeout(loadStatusAndQr, 1000);
  }
}

refreshBtn.addEventListener("click", loadStatusAndQr);
loadStatusAndQr();
