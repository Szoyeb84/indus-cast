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
const unmuteBtn = document.getElementById("unmute-btn");
const fsBtn = document.getElementById("fs-btn");
const disconnectBtn = document.getElementById("disconnect-btn");

let channel = null;
let pc = null;
let currentCode = null;

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function showPairing(statusMsg) {
  streamScreen.classList.add("hidden");
  pairingScreen.classList.remove("hidden");
  statusTextEl.textContent = statusMsg;
}

function showStream() {
  pairingScreen.classList.add("hidden");
  streamScreen.classList.remove("hidden");
}

function createPeerConnection() {
  if (pc) {
    pc.close();
    pc = null;
  }

  pc = new RTCPeerConnection(RTC_CONFIG);

  pc.ontrack = (event) => {
    const [stream] = event.streams;
    if (stream && remoteVideo.srcObject !== stream) {
      remoteVideo.srcObject = stream;
      showStream();
      remoteVideo.muted = false;
      remoteVideo.play().catch(() => {
        remoteVideo.muted = true;
        remoteVideo.play().catch(() => {});
      });
    }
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
    if (pc && (pc.connectionState === "disconnected" || pc.connectionState === "failed" || pc.connectionState === "closed")) {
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

if (unmuteBtn) {
  unmuteBtn.addEventListener("click", () => {
    remoteVideo.muted = false;
    remoteVideo.play().catch(() => {});
  });
}

if (fsBtn) {
  fsBtn.addEventListener("click", () => {
    const target = streamScreen || remoteVideo;
    if (!document.fullscreenElement && target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  });
}

if (disconnectBtn) {
  disconnectBtn.addEventListener("click", async () => {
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
