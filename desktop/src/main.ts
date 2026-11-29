import path from "node:path";
import { pathToFileURL } from "node:url";
import { app, BrowserWindow, Menu, Tray, nativeImage } from "electron";
import ffmpegPath from "ffmpeg-static";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let stopServer: (() => Promise<void>) | null = null;
let isQuitting = false;

const dynamicImport = new Function("url", "return import(url);") as (
  url: string,
) => Promise<any>;

async function bootFrameCastServer() {
  const serverPath = path.resolve(__dirname, "../../server/dist/server.js");
  const webClientDir = path.resolve(__dirname, "../../web-client");

  // TODO 1: Load the ESM server module using `await dynamicImport(pathToFileURL(serverPath).href)`
  // Call `startFrameCastServer({ port: 3000, webClientDir, ffmpegBin: ffmpegPath || undefined })`
  // Store `handle.stop` in `stopServer` and return `handle`
}

function createWindow() {
  const win = new BrowserWindow({
    width: 380,
    height: 560,
    resizable: false,
    title: "FrameCast",
    backgroundColor: "#121212",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.resolve(__dirname, "../renderer/index.html"));

  // TODO 2: Listen for `win.on("close", (e) => { ... })`
  // If `!isQuitting`, call `e.preventDefault()` and `win.hide()` so it stays in the tray!

  return win;
}

function createTray(lanUrl: string) {
  // Simple 16x16 built-in icon (we'll swap in a custom .ico before packaging)
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip(`FrameCast — ${lanUrl}`);

  const menu = Menu.buildFromTemplate([
    { label: `Running: ${lanUrl}`, enabled: false },
    { type: "separator" },
    {
      label: "Open FrameCast",
      click: () => {
        // TODO 3: Show & focus `mainWindow` (`mainWindow?.show(); mainWindow?.focus();`)
      },
    },
    {
      label: "Quit FrameCast",
      click: async () => {
        // TODO 4: Set `isQuitting = true`, await `stopServer?.()`, and call `app.quit()`
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on("click", () => mainWindow?.show());
}

app.whenReady().then(async () => {
  const handle = await bootFrameCastServer();
  mainWindow = createWindow();
  createTray(`http://${handle.lanIp}:${handle.port}`);
});

// Keep running in the tray even when all windows are hidden
app.on("window-all-closed", () => {});