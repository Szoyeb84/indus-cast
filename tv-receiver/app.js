const SUPABASE_URL = "https://nefkwzxddgeqscyspctk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_YqZr2ogZVZ2HEnOluCZjxg_Jd90PVij";

const RTC_CONFIG = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const pairingScreen = document.getElementById("pairing-screen");
const streamScreen = document.getElementById("stream-screen");
const pairingCodeEl = document.getElementById("pairing-code");
const statusTextEl = document.getElementById("status-text");
const regenBtn = document.getElementById("regen-btn");
const remoteVideo = document.getElementById("remote-video");
const hudEl = document.getElementById("hud");
const unmuteBtn = document.getElementById("unmute-btn");
const fsBtn = document.getElementById("fs-btn");
const disconnectBtn = document.getElementById("disconnect-btn");

let channel = null;
let pc = null;
let currentCode = null;
let hudTimer = null;
let statsTimer = null;
let inboundStream = null;

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function showHudTemporarily() {
  if (!hudEl) return;
  hudEl.classList.remove("hud-hidden");
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    if (!streamScreen.classList.contains("hidden")) {
      hudEl.classList.add("hud-hidden");
    }
  }, 3500);
}

async function enterFullscreenSafely() {
  const target = streamScreen || remoteVideo;
  if (!target || document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    if (target.requestFullscreen) {
      await target.requestFullscreen();
    } else if (target.webkitRequestFullscreen) {
      await target.webkitRequestFullscreen();
    }
  } catch (_) {}
}

async function exitFullscreenSafely() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      await document.webkitExitFullscreen();
    }
  } catch (_) {}
}

function stopStatsMonitor() {
  if (statsTimer) {
    clearInterval(statsTimer);
    statsTimer = null;
  }
}

function startStatsMonitor(peer) {
  stopStatsMonitor();
  statsTimer = setInterval(async () => {
    if (!peer || peer.connectionState === "closed") {
      stopStatsMonitor();
      return;
    }
    try {
      const stats = await peer.getStats();
      let framesDecoded = 0;
      let bytesReceived = 0;
      stats.forEach((report) => {
        if (report.type === "inbound-rtp" && report.kind === "video") {
          framesDecoded = report.framesDecoded || 0;
          bytesReceived = report.bytesReceived || 0;
        }
      });
      if (unmuteBtn && unmuteBtn.parentElement) {
        let infoEl = document.getElementById("rtc-stats-info");
        if (!infoEl) {
          infoEl = document.createElement("span");
          infoEl.id = "rtc-stats-info";
          infoEl.style.fontSize = "12px";
          infoEl.style.color = "#cbd3e6";
          hudEl.appendChild(infoEl);
        }
        infoEl.textContent = `Frames: ${framesDecoded} | ${(bytesReceived / 1024).toFixed(0)} KB`;
      }
    } catch (_) {}
  }, 1500);
}

function showPairing(statusMsg) {
  stopStatsMonitor();
  clearTimeout(hudTimer);
  if (hudEl) hudEl.classList.remove("hud-hidden");
  streamScreen.classList.add("hidden");
  pairingScreen.classList.remove("hidden");
  statusTextEl.textContent = statusMsg;
  exitFullscreenSafely();
}

function showStream() {
  pairingScreen.classList.add("hidden");
  streamScreen.classList.remove("hidden");
  enterFullscreenSafely();
  showHudTemporarily();
}

function startVideoPlayback() {
  remoteVideo.playsInline = true;
  remoteVideo.muted = true;
  remoteVideo.play().then(() => {
    setTimeout(() => {
      remoteVideo.muted = false;
      remoteVideo.play().catch(() => {
        remoteVideo.muted = true;
      });
    }, 300);
  }).catch(() => {});
}

function createPeerConnection() {
  if (pc) {
    pc.close();
    pc = null;
  }
  stopStatsMonitor();
  inboundStream = new MediaStream();
  remoteVideo.srcObject = inboundStream;

  pc = new RTCPeerConnection(RTC_CONFIG);

  pc.ontrack = (event) => {
    if (event.track && inboundStream) {
      const alreadyAdded = inboundStream.getTracks().some((t) => t.id === event.track.id);
      if (!alreadyAdded) {
        inboundStream.addTrack(event.track);
      }
    }
    showStream();
    startVideoPlayback();
    startStatsMonitor(pc);
  };

  remoteVideo.onloadedmetadata = () => {
    startVideoPlayback();
  };

  pc.onicecandidate = async (event) => {
    if (event.candidate && channel) {
      await channel.send({
        type: "broadcast",
        event: "signal",
        payload: {
          from: "tv",
          type: "ice",
          candidate: event.candidate
        }
      });
    }
  };

  pc.onconnectionstatechange = () => {
    if (!pc) return;
    if (pc.connectionState === "disconnected" || pc.connectionState === "failed" || pc.connectionState === "closed") {
      showPairing("Stream ended. Waiting for phone...");
    }
  };

  return pc;
}

async function startRoom() {
  if (channel) {
    await supabaseClient.removeChannel(channel);
    channel = null;
  }

  currentCode = generateCode();
  pairingCodeEl.textContent = currentCode;
  showPairing("Enter this code on your Android app...");

  channel = supabaseClient.channel(`mirror-room-${currentCode}`, {
    config: { broadcast: { self: false } }
  });

  channel.on("broadcast", { event: "signal" }, async ({ payload }) => {
    if (!payload || payload.from !== "phone") return;

    try {
      if (payload.type === "offer") {
        const peer = createPeerConnection();
        await peer.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);

        await channel.send({
          type: "broadcast",
          event: "signal",
          payload: {
            from: "tv",
            type: "answer",
            sdp: peer.localDescription
          }
        });
      } else if (payload.type === "ice" && payload.candidate && pc) {
        await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
      } else if (payload.type === "bye") {
        if (pc) {
          pc.close();
          pc = null;
        }
        remoteVideo.srcObject = null;
        showPairing("Phone disconnected.");
      }
    } catch (err) {
      statusTextEl.textContent = err?.message || "Connection error. Try again.";
    }
  });

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      statusTextEl.textContent = "Ready. Enter code on your Android app.";
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      statusTextEl.textContent = "Channel error: " + status;
    }
  });
}

["mousemove", "click", "keydown", "touchstart"].forEach((evtName) => {
  streamScreen.addEventListener(evtName, (e) => {
    showHudTemporarily();
    if (e.target === remoteVideo || e.target === streamScreen) {
      enterFullscreenSafely();
      remoteVideo.play().catch(() => {});
    }
  });
});

if (unmuteBtn) {
  unmuteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    remoteVideo.muted = false;
    remoteVideo.play().catch(() => {});
    showHudTemporarily();
  });
}

if (fsBtn) {
  fsBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      await enterFullscreenSafely();
    } else {
      await exitFullscreenSafely();
    }
    showHudTemporarily();
  });
}

if (disconnectBtn) {
  disconnectBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (channel) {
      await channel.send({
        type: "broadcast",
        event: "signal",
        payload: { from: "tv", type: "bye" }
      });
    }
    if (pc) {
      pc.close();
      pc = null;
    }
    remoteVideo.srcObject = null;
    showPairing("Disconnected.");
  });
}

if (regenBtn) {
  regenBtn.addEventListener("click", startRoom);
}

startRoom();
