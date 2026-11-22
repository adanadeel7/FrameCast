const canvas = document.getElementById("video-canvas");
const wsProtocol = location.protocol === "https:" ? "wss" : "ws";
const streamUrl = `${wsProtocol}://${location.host}/stream`;

const player = new JSMpeg.Player(streamUrl, { 
    canvas : canvas,
    autoplay : true, 
    audio : false
})

console.log("Connecting to stream:", streamUrl); AbortSignal