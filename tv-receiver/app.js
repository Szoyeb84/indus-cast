const SUPABASE_URL = "https://nefkwzxddgeqscyspctk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_YqZr2ogZVZ2HEnOluCZjxg_Jd90PVij";

const pairingCodeEl = document.getElementById("pairing-code");
const statusTextEl = document.getElementById("status-text");
const regenBtn = document.getElementById("regen-btn");

function initTest() {
  try {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      statusTextEl.textContent = "Error: Supabase SDK load nahi hua";
      return;
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    pairingCodeEl.textContent = code;
    statusTextEl.textContent = "Client bana raha hoon...";

    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    statusTextEl.textContent = "Client ready hai. Channel connect kar raha hoon...";

    const ch = client.channel("mirror-room-" + code);
    ch.subscribe((status) => {
      statusTextEl.textContent = "Channel status: " + status;
    });
  } catch (err) {
    statusTextEl.textContent = "JS Error: " + (err && err.message ? err.message : String(err));
  }
}

regenBtn.addEventListener("click", initTest);
initTest();
