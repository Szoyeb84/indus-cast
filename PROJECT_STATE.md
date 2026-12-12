# Indus-Cast — Project Handover & System Architecture

## 1. Project Overview
- **Project Name:** Indus-Cast (P2P Screen Mirroring)
- **Goal:** Android phone screen ko Web-based Smart TV receiver par real-time mirror karna.
- **Tech Stack:**
  - **TV Receiver:** HTML, CSS, JavaScript (`RTCPeerConnection` + Supabase JS v2) hosted on GitHub Pages.
  - **Signaling / Pairing:** Supabase Realtime Broadcast (`mirror-room-<code>` channel).
  - **Android Sender:** Kotlin in AndroidIDE (`MediaProjection` + Foreground Service + WebRTC + Supabase Realtime signaling).
  - **STUN Config:** `stun:stun.l.google.com:19302` (TURN server baad mein alag networks ke liye add karna hai).

---

## 2. Infrastructure & Live URLs
- **GitHub Repository:** `szoyeb84/indus-cast`
- **TV Receiver Live URL:** `https://szoyeb84.github.io/indus-cast/tv-receiver/`
- **Receiver Files:** `tv-receiver/index.html`, `tv-receiver/style.css`, `tv-receiver/app.js`
- **Supabase Project Name:** `Indus-cast`
- **Supabase Project ID:** `nefkwzxddgeqscyspctk`
- **Supabase Project URL:** `https://nefkwzxddgeqscyspctk.supabase.co`
- **Supabase Publishable Key (Client-safe):** `sb_publishable_YqZr2ogZVZ2HEnOluCZjxg_Jd90PVij`
- **Rule:** `secret` / `service_role` key kabhi client code ya public repo mein use nahi karni.

---

## 3. Kaise Kaam Karta Hai (End-to-End System Flow)

### A. Pairing & Channel Setup (TV Side)
1. User `https://szoyeb84.github.io/indus-cast/tv-receiver/` kholta hai.
2. `app.js` ek 6-digit random pairing code banata hai (example: `506190`) aur UI (`#pairing-code`) par dikhata hai.
3. `app.js`, Supabase client ke zariye Realtime channel `mirror-room-<code>` (`config: { broadcast: { self: false } }`) par subscribe karta hai.
4. Jab status `SUBSCRIBED` hota hai, receiver `"Ready. Enter code on your Android app."` dikhata hai aur phone ke `offer` + `ice` events ka wait karta hai.
5. `New Code` button dabane par purana channel remove karke naya 6-digit code aur naya channel start hota hai.

### B. WebRTC Signaling & Video Stream Flow (Phone <-> TV)
1. **Phone Joins Room:** Android sender app user se 6-digit code leti hai aur `mirror-room-<code>` channel join karti hai.
2. **Screen Capture:** Android app `MediaProjection` permission + `mediaProjection` Foreground Service ke through screen frames capture karti hai aur WebRTC `VideoTrack` banati hai.
3. **Offer -> Answer:**
   - Phone `RTCPeerConnection` banata hai, video track add karta hai, `createOffer()` -> `setLocalDescription()` karta hai, aur broadcast event `"signal"` bhejta hai:
     `{ from: "phone", type: "offer", sdp: ... }`
   - TV receiver `offer` receive karke `createPeerConnection()`, `setRemoteDescription(offer)`, `createAnswer()`, `setLocalDescription(answer)` karta hai aur bhejta hai:
     `{ from: "tv", type: "answer", sdp: ... }`
   - Phone `answer` receive karke `setRemoteDescription(answer)` set karta hai.
4. **ICE Candidates:** Dono side (`from: "phone"` aur `from: "tv"`) apne `onicecandidate` events ko `type: "ice", candidate: ...` ke through broadcast karke peer connection establish karte hain.
5. **Live Video & Controls:** TV par `pc.ontrack` se stream `remoteVideo` (`#remote-video`) mein play hoti hai (`#stream-screen` show hota hai). TV par `Unmute` aur `Disconnect` (`type: "bye"`) buttons hain.

---

## 4. Abhi Tak Kya Kaam Ho Chuka Hai (Completed)
1. **TV Receiver UI & HTML:** `tv-receiver/index.html` ready hai jisme pairing card (`#pairing-code`, `#status-text`, `#regen-btn`), stream screen (`#remote-video`, `#unmute-btn`, `#disconnect-btn`), aur `@supabase/supabase-js@2` CDN included hai.
2. **Supabase Project Active:** Purana paused project problem solve karke naya `Indus-cast` project (`nefkwzxddgeqscyspctk`) banaya aur publishable key li.
3. **Syntax & Cache Debugging:** Pehle `app.js` mein `Const` aur URL line-break ki wajah se `"Initializing..."` par atak raha tha; fix aur GitHub Pages refresh ke baad 6-digit code (`506190`) aur `"Ready. Enter code on your Android app."` screen par aa gaya.
4. **Realtime Channel Verified:** `mirror-room-<code>` channel successfully subscribe ho raha hai; alag se kisi database table ki zaroorat nahi hai kyunki Broadcast use ho raha hai.

---

## 5. Aage Kya Karna Hai (Remaining Tasks)
1. **Final WebRTC Receiver Code:** Test/diagnostic code ko final full WebRTC receiver `app.js` se replace karke commit karna (agar abhi test code laga hai).
2. **Android Sender Setup (AndroidIDE - Kotlin):**
   - `AndroidManifest.xml` mein `INTERNET`, `ACCESS_NETWORK_STATE`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PROJECTION` aur `mediaProjection` type ke saath `Service` declare karna.
   - WebRTC Android library + Realtime signaling client (`wss://nefkwzxddgeqscyspctk.supabase.co/realtime/v1/websocket...` via OkHttp/WebSocket) add karna.
3. **Sender Implementation:**
   - Code input UI + `MediaProjection` permission launcher + Foreground Service.
   - `ScreenCapturerAndroid` -> `RTCPeerConnection` -> `offer` / `answer` / `ice` / `bye` signaling.
4. **Testing & Next Improvements:**
   - Same Wi-Fi / network par end-to-end screen mirroring test karna.
   - Smart TV autoplay/mute behavior aur disconnect cleanup verify karna.
   - Alag networks (mobile data + TV Wi-Fi) ke liye TURN server add karna.
